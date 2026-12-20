import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  matchesAnyGlob,
  readJsonSafe,
  sha256File,
  toPosix,
  walkFiles,
  writeJson,
} from '../core/fs.mjs';
import { getGitState } from '../core/git.mjs';

export const DEFAULT_ROLES = Object.freeze({
  prod: Object.freeze({
    allow: ['**'],
    deny: ['.relay/handoffs/audit.md'],
  }),
  auditor: Object.freeze({
    allow: ['.relay/handoffs/audit.md'],
    deny: [],
  }),
  tester: Object.freeze({
    allow: [
      'tests/**',
      '**/__tests__/**',
      '**/*.test.*',
      '**/*.spec.*',
      '.relay/handoffs/tests.md',
      'scripts/verification/**',
    ],
    deny: [],
  }),
});

function isIgnoredStatePath(relPath) {
  const normalized = toPosix(relPath).replace(/^\.\//, '');
  return normalized === '.relay/state' || normalized.startsWith('.relay/state/');
}

function listHandoffFiles(rootDir) {
  const handoffsDir = path.join(rootDir, '.relay', 'handoffs');
  if (!fs.existsSync(handoffsDir)) {
    return [];
  }
  return walkFiles(handoffsDir, { ignoreDirs: [] }).map((rel) =>
    toPosix(path.posix.join('.relay/handoffs', toPosix(rel)))
  );
}

function collectCurrentFiles(rootDir, gitState) {
  const fileSet = new Set();

  if (gitState.isGitRepo) {
    for (const rel of gitState.changedFiles) {
      const posix = toPosix(rel);
      if (!isIgnoredStatePath(posix)) {
        fileSet.add(posix);
      }
    }
    for (const rel of listHandoffFiles(rootDir)) {
      if (!isIgnoredStatePath(rel)) {
        fileSet.add(rel);
      }
    }
  } else {
    const workspaceFiles = walkFiles(rootDir, {
      ignoreGlobs: ['.relay/state/**'],
    });
    for (const rel of workspaceFiles) {
      const posix = toPosix(rel);
      if (!isIgnoredStatePath(posix)) {
        fileSet.add(posix);
      }
    }
    for (const rel of listHandoffFiles(rootDir)) {
      if (!isIgnoredStatePath(rel)) {
        fileSet.add(rel);
      }
    }
  }

  return Array.from(fileSet).sort();
}

function snapshotFileMap(rootDir, relPaths) {
  const files = {};
  for (const rel of relPaths) {
    const hash = sha256File(path.join(rootDir, rel));
    files[rel] = hash ?? 'DELETED';
  }
  return files;
}

function listCommittedDiffFiles(rootDir, baseHead, currentHead) {
  if (!baseHead || !currentHead || baseHead === currentHead) {
    return [];
  }
  try {
    const out = execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'diff', '--name-only', `${baseHead}..${currentHead}`],
      {
        cwd: rootDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
      }
    );
    return out
      .split(/\r?\n/)
      .map((line) => toPosix(line.trim()))
      .filter((line) => line.length > 0 && !isIgnoredStatePath(line));
  } catch {
    return [];
  }
}

export function loadRoles(rootDir) {
  const roles = {};
  for (const [name, rule] of Object.entries(DEFAULT_ROLES)) {
    roles[name] = {
      allow: [...rule.allow],
      deny: [...rule.deny],
    };
  }

  const customPath = path.join(rootDir, '.relay', 'roles.json');
  const res = readJsonSafe(customPath);
  if (!res.ok || !res.data || typeof res.data !== 'object' || Array.isArray(res.data)) {
    return roles;
  }

  for (const [name, rule] of Object.entries(res.data)) {
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
      continue;
    }
    if (!Array.isArray(rule.allow)) {
      continue;
    }
    roles[name] = {
      allow: rule.allow.filter((p) => typeof p === 'string'),
      deny: Array.isArray(rule.deny) ? rule.deny.filter((p) => typeof p === 'string') : [],
    };
  }

  return roles;
}

const PHASE_ACL_OVERRIDES = {
  'prod:reconcile': {
    allow: ['.relay/handoffs/prod.md', '.relay/memory/learnings.md'],
    deny: [],
  },
  'prod:plan': {
    allow: ['.relay/handoffs/prod.md', 'docs/plans/**'],
    deny: [],
  },
};

export function captureSessionBaseline(rootDir, role, opts = {}) {
  const gitState = getGitState(rootDir);
  const currentPaths = collectCurrentFiles(rootDir, gitState);
  const files = snapshotFileMap(rootDir, currentPaths);

  const baseline = {
    role,
    phase: opts.phase ?? null,
    capturedAt: new Date().toISOString(),
    head: gitState.head,
    files,
  };

  const sessionPath = path.join(rootDir, '.relay', 'state', 'session.json');
  writeJson(sessionPath, baseline);
  return baseline;
}

export function computeDeltaSinceBaseline(rootDir, baseline) {
  const gitState = getGitState(rootDir);
  const currentPaths = collectCurrentFiles(rootDir, gitState);

  if (!baseline || typeof baseline !== 'object' || !baseline.files || typeof baseline.files !== 'object') {
    return {
      mode: 'git-status',
      changedFiles: currentPaths.filter((p) => !isIgnoredStatePath(p)).sort(),
    };
  }

  const currentMap = snapshotFileMap(rootDir, currentPaths);
  const deltaSet = new Set();

  for (const [rel, currentHash] of Object.entries(currentMap)) {
    if (isIgnoredStatePath(rel)) {
      continue;
    }
    if (!(rel in baseline.files) || baseline.files[rel] !== currentHash) {
      deltaSet.add(rel);
    }
  }

  for (const [rel, baseHash] of Object.entries(baseline.files)) {
    const posix = toPosix(rel);
    if (isIgnoredStatePath(posix)) {
      continue;
    }
    if (!(posix in currentMap)) {
      const diskHash = sha256File(path.join(rootDir, posix)) ?? 'DELETED';
      if (diskHash !== baseHash) {
        deltaSet.add(posix);
      }
    }
  }

  if (gitState.isGitRepo && baseline.head && gitState.head && baseline.head !== gitState.head) {
    for (const rel of listCommittedDiffFiles(rootDir, baseline.head, gitState.head)) {
      deltaSet.add(rel);
    }
  }

  return {
    mode: 'session-baseline',
    changedFiles: Array.from(deltaSet).sort(),
  };
}

export function checkRoleGuard(rootDir, role) {
  const roles = loadRoles(rootDir);
  const acl = roles[role];

  const sessionPath = path.join(rootDir, '.relay', 'state', 'session.json');
  const sessionRes = readJsonSafe(sessionPath);
  const rawSession =
    sessionRes.ok && sessionRes.data && typeof sessionRes.data === 'object' ? sessionRes.data : null;
  const baseline =
    rawSession && (!rawSession.role || rawSession.role === role) ? rawSession : null;
  const baselineWarning =
    baseline !== null
      ? null
      : rawSession?.role
        ? `No active session baseline for "${role}" (last session was "${rawSession.role}") — run "relay brief ${role}" before editing to enable uncommitted-handoff tracking.`
        : `No active session baseline for "${role}" — run "relay brief ${role}" before editing to enable uncommitted-handoff tracking.`;

  const { mode, changedFiles } = computeDeltaSinceBaseline(rootDir, baseline);
  const activePhase = baseline?.phase ?? null;
  const phaseKey = activePhase ? `${role}:${activePhase}` : null;
  const effectiveAcl = (phaseKey && PHASE_ACL_OVERRIDES[phaseKey]) || acl;

  if (!effectiveAcl) {
    return {
      status: 'fail',
      role,
      phase: activePhase,
      mode,
      baselineWarning,
      checkedFiles: changedFiles,
      violations: [{ file: '.', reason: `Unknown role "${role}"` }],
    };
  }

  const violations = [];
  for (const file of changedFiles) {
    if (
      Array.isArray(effectiveAcl.deny) &&
      effectiveAcl.deny.length > 0 &&
      matchesAnyGlob(file, effectiveAcl.deny)
    ) {
      violations.push({ file, reason: `Matched deny rule for role "${role}"` });
      continue;
    }
    if (!matchesAnyGlob(file, effectiveAcl.allow)) {
      const reason =
        phaseKey && PHASE_ACL_OVERRIDES[phaseKey]
          ? `Not allowed during "${role}" phase "${activePhase}" (only ${effectiveAcl.allow.join(', ')} permitted)`
          : `Not allowed by ACL for role "${role}"`;
      violations.push({ file, reason });
    }
  }

  return {
    status: violations.length === 0 ? 'pass' : 'fail',
    role,
    phase: activePhase,
    mode,
    baselineWarning,
    checkedFiles: changedFiles,
    violations,
  };
}
