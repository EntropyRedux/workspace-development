import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../core/config.mjs';
import { buildSnapshot } from '../memory/snapshot.mjs';
import { loadLocalOverlay } from '../memory/local-overlay.mjs';
import { captureSessionBaseline } from '../checks/role-guard.mjs';
import { getAdapter } from '../adapters/registry.mjs';
import { detectCompanions } from '../companions/registry.mjs';
import { packSandbox as defaultPackSandbox } from '../sandbox/pack.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, '../../templates');

function readTextIfExists(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      return null;
    }
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function readRoleCard(rootDir, role) {
  const projectRolePath = path.join(rootDir, '.relay', 'roles', `${role}.md`);
  const projectCard = readTextIfExists(projectRolePath);
  if (projectCard !== null && projectCard.trim().length > 0) {
    return projectCard.trim();
  }

  const templateRolePath = path.join(TEMPLATES_DIR, 'roles', `${role}.md`);
  const templateCard = readTextIfExists(templateRolePath);
  if (templateCard !== null && templateCard.trim().length > 0) {
    return templateCard.trim();
  }

  return `# Role: ${role}`;
}

function formatLearnings(rawText, maxLines) {
  const trimmedEnding = rawText.replace(/(?:\r?\n)+$/, '');
  if (!trimmedEnding) {
    return '';
  }
  const lines = trimmedEnding.split(/\r?\n/);
  if (lines.length <= maxLines) {
    return lines.join('\n');
  }
  const tail = lines.slice(lines.length - maxLines);
  const pointer = `_Showing last ${maxLines} of ${lines.length} lines. Full file: .relay/memory/learnings.md_`;
  return `${pointer}\n\n${tail.join('\n')}`;
}

function buildCompactSnapshotSummary(snapshot) {
  return {
    generatedAt: snapshot.generatedAt,
    durationMs: snapshot.durationMs,
    project: snapshot.project,
    git: {
      isGitRepo: snapshot.git.isGitRepo,
      branch: snapshot.git.branch,
      head: snapshot.git.head,
      changedFiles: snapshot.git.changedFiles,
      dirtyHash: snapshot.git.dirtyHash,
    },
    contracts: {
      path: snapshot.contracts.path,
      exists: snapshot.contracts.exists,
      schemas: snapshot.contracts.schemas,
      types: snapshot.contracts.types,
    },
    diffScan: snapshot.diffScan.summary,
    lastVerify: {
      exists: snapshot.lastVerify.exists,
      stale: snapshot.lastVerify.stale,
      ok: snapshot.lastVerify.data?.ok ?? null,
      role: snapshot.lastVerify.data?.role ?? null,
    },
    contextHealth: snapshot.contextHealth,
    activePacks: snapshot.activePacks,
  };
}

export function buildBrief(rootDir, role, opts = {}) {
  const absRoot = path.resolve(rootDir);

  if (typeof role !== 'string' || role.trim().length === 0) {
    throw new TypeError('buildBrief requires a non-empty role string');
  }

  if (role === 'sandbox') {
    const packer =
      opts.packSandbox !== undefined ? opts.packSandbox : defaultPackSandbox;
    if (typeof packer !== 'function') {
      throw new Error('Sandbox packer is not configured');
    }
    const packed = packer(absRoot, opts);
    if (typeof packed === 'string') {
      return {
        role: 'sandbox',
        text: packed,
        snapshot: null,
        sessionBaseline: null,
      };
    }
    return {
      role: 'sandbox',
      snapshot: null,
      sessionBaseline: null,
      ...packed,
    };
  }

  const { config } = loadConfig(absRoot);
  const snapshot = buildSnapshot(absRoot, { write: true });
  const sessionBaseline = captureSessionBaseline(absRoot, role, { phase: opts.phase ?? null });

  const sections = [];

  // 1. Role card
  sections.push(readRoleCard(absRoot, role));

  if (role === 'prod' && (opts.phase === 'reconcile' || opts.phase === 'plan')) {
    const allowedText =
      opts.phase === 'reconcile'
        ? '`.relay/handoffs/prod.md` and `.relay/memory/learnings.md`'
        : '`.relay/handoffs/prod.md` and `docs/plans/**`';
    sections.push(
      `## Active Phase Lock (\`--phase ${opts.phase}\`)\n\n**MECHANICALLY ENFORCED:** Role Guard restricts writes to ${allowedText} only. Editing application source code or tests will FAIL \`relay verify --role prod\`. Do NOT bypass this workflow phase unless the user explicitly instructs you to.`
    );
  }

  // 2. Context
  const contextText = readTextIfExists(path.join(absRoot, '.relay', 'memory', 'context.md'));
  if (contextText !== null && contextText.trim().length > 0) {
    sections.push(`## Project Context\n\n${contextText.trim()}`);
  }

  // 3. Compact snapshot summary
  const compactSnapshot = buildCompactSnapshotSummary(snapshot);
  sections.push(
    `## Snapshot Summary\n\n\`\`\`json\n${JSON.stringify(compactSnapshot, null, 2)}\n\`\`\``
  );

  // 4. Learnings (tail-truncated with pointer)
  const learningsLimit =
    typeof opts.learningsLines === 'number' && Number.isFinite(opts.learningsLines) && opts.learningsLines > 0
      ? Math.floor(opts.learningsLines)
      : config.learningsBriefLines ?? 80;
  const learningsText = readTextIfExists(path.join(absRoot, '.relay', 'memory', 'learnings.md'));
  if (learningsText !== null && learningsText.trim().length > 0) {
    const formatted = formatLearnings(learningsText, learningsLimit);
    if (formatted) {
      sections.push(`## Recent Learnings\n\n${formatted}`);
    }
  }

  // 5. Design guidelines (if present)
  const designText = readTextIfExists(path.join(absRoot, '.relay', 'memory', 'design.md'));
  if (designText !== null && designText.trim().length > 0) {
    sections.push(`## Design Guidelines\n\n${designText.trim()}`);
  }

  // 6. Role-isolated handoffs
  // Explicitly NEVER include .relay/handoffs/prod.md during Blind Audit Pass 1 (default).
  // Follow-up audit phases (pass2, plan, verify) explicitly opt in via opts.phase to verify
  // Prod's reconciliations, remediation plan, or completed fixes against the codebase.
  const auditPhase = role === 'auditor' ? (opts.phase ?? 'pass1') : null;
  if (role === 'auditor' && auditPhase !== 'pass1') {
    const phaseLabels = {
      pass2: 'Audit Pass 2 — Reconciliation Verification',
      plan: 'Audit Plan Review — Remediation Plan Approval',
      verify: 'Post-Execution Verification Audit',
    };
    const label = phaseLabels[auditPhase] ?? `Audit Phase: ${auditPhase}`;
    sections.push(
      `## Active Audit Phase\n\n**${label}** (\`--phase ${auditPhase}\`). Verify every claim in Prod's handoff directly against the actual codebase before updating \`.relay/handoffs/audit.md\`.`
    );
    const auditText = readTextIfExists(path.join(absRoot, '.relay', 'handoffs', 'audit.md'));
    if (auditText !== null && auditText.trim().length > 0) {
      sections.push(`## Prior Auditor Handoff\n\n${auditText.trim()}`);
    }
    const prodText = readTextIfExists(path.join(absRoot, '.relay', 'handoffs', 'prod.md'));
    if (prodText !== null && prodText.trim().length > 0) {
      sections.push(`## Prod Reconciliation / Plan Handoff (Verify Against Code)\n\n${prodText.trim()}`);
    }
  } else if (role === 'prod') {
    const auditText = readTextIfExists(path.join(absRoot, '.relay', 'handoffs', 'audit.md'));
    if (auditText !== null && auditText.trim().length > 0) {
      sections.push(`## Auditor Handoff\n\n${auditText.trim()}`);
    }
    const testsText = readTextIfExists(path.join(absRoot, '.relay', 'handoffs', 'tests.md'));
    if (testsText !== null && testsText.trim().length > 0) {
      sections.push(`## Tester Handoff\n\n${testsText.trim()}`);
    }
  }

  // 7. Companion user inbox
  const companions = detectCompanions(absRoot);
  const inboxItems = [];
  for (const companion of companions) {
    if (typeof companion.readUserInbox === 'function') {
      try {
        const inbox = companion.readUserInbox(absRoot, {
          rootDir: absRoot,
          role,
          workflow: opts.workflow ?? null,
        });
        if (typeof inbox === 'string' && inbox.trim().length > 0) {
          inboxItems.push(inbox.trim());
        } else if (Array.isArray(inbox)) {
          const joined = inbox
            .filter((item) => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim())
            .join('\n\n');
          if (joined) {
            inboxItems.push(joined);
          }
        }
      } catch {
        // Companion inbox failures must not break brief building
      }
    }
  }
  if (inboxItems.length > 0) {
    sections.push(`## User Inbox\n\n${inboxItems.join('\n\n')}`);
  }

  // 8. Local overlay (opt-in only)
  if (opts.includeLocal === true) {
    const overlay = loadLocalOverlay(absRoot);
    if (overlay.content && overlay.content.trim().length > 0) {
      sections.push(`## Local Overlay\n\n${overlay.content.trim()}`);
    }
  }

  let text = `${sections.join('\n\n---\n\n')}\n`;

  // 9. Adapter formatting
  const adapter = getAdapter(config.adapter) ?? getAdapter('generic');
  if (adapter && typeof adapter.formatBrief === 'function') {
    const formatted = adapter.formatBrief(role, text);
    if (typeof formatted === 'string') {
      text = formatted;
    }
  }

  // 10. Companion onBrief hooks
  for (const companion of companions) {
    if (typeof companion.onBrief === 'function') {
      try {
        companion.onBrief(role, text, {
          rootDir: absRoot,
          workflow: opts.workflow ?? null,
          snapshot,
          sessionBaseline,
        });
      } catch {
        // Companion hook failures must not break brief building
      }
    }
  }

  return {
    role,
    text,
    snapshot,
    sessionBaseline,
  };
}
