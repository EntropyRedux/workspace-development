import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDir, readJsonSafe, toPosix, writeJson } from '../core/fs.mjs';
import { DEFAULT_CONFIG } from '../core/config.mjs';
import { detectAdapters, getAdapter } from '../adapters/registry.mjs';

const DEFAULT_START_MARKER = '<!-- relay:start -->';
const DEFAULT_END_MARKER = '<!-- relay:end -->';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, '../../templates');

const GITIGNORE_ENTRIES = [
  '.relay/state/',
  '.relay/handoffs/',
  '.relay/local.md',
];

const HANDOFF_STUBS = {
  prod: '# Prod Handoff\n\n_No active prod handoff yet._\n',
  audit: '# Blind Auditor Handoff\n\n_No active audit handoff yet._\n',
  tests: '# Tester Handoff\n\n_No active test handoff yet._\n',
  prototype: '# Prototype / Sandbox Handoff\n\n_No active prototype handoff yet._\n',
};

function detectEol(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function normalizeEol(text, eol) {
  return text.replace(/\r\n|\r|\n/g, eol);
}

export function patchDelimitedBlock(
  existingText,
  blockContent,
  startMarker = DEFAULT_START_MARKER,
  endMarker = DEFAULT_END_MARKER
) {
  const existing = typeof existingText === 'string' ? existingText : '';
  const eol = detectEol(existing);
  const body = normalizeEol(String(blockContent ?? '').replace(/(?:\r?\n)+$/, ''), eol);
  const wrapped = `${startMarker}${eol}${body}${eol}${endMarker}`;

  const startIdx = existing.indexOf(startMarker);
  const endIdx = startIdx !== -1 ? existing.indexOf(endMarker, startIdx + startMarker.length) : -1;

  if (startIdx !== -1 && endIdx !== -1) {
    const before = existing.slice(0, startIdx);
    const after = existing.slice(endIdx + endMarker.length);
    const combined = `${before}${wrapped}${after}`;
    return combined.endsWith(eol) ? combined : `${combined}${eol}`;
  }

  if (existing.trim().length === 0) {
    return `${wrapped}${eol}`;
  }

  const trimmedRight = existing.replace(/(?:\r?\n)+$/, '');
  return `${trimmedRight}${eol}${eol}${wrapped}${eol}`;
}

function resolvePacks(workflow, explicitPacks) {
  if (Array.isArray(explicitPacks) && explicitPacks.length > 0) {
    const cleaned = explicitPacks
      .filter((p) => typeof p === 'string' && p.trim().length > 0)
      .map((p) => p.trim());
    return Array.from(new Set(['core', ...cleaned]));
  }
  if (workflow === 'prototype') {
    return ['core', 'ui-presenter', 'web-prototype'];
  }
  return ['core'];
}

function readTemplate(relPath) {
  return fs.readFileSync(path.join(TEMPLATES_DIR, relPath), 'utf8');
}

function writeManagedFile(targetRoot, relPath, content, force, report) {
  const dest = path.join(targetRoot, relPath);
  const posixRel = toPosix(relPath);
  const existed = fs.existsSync(dest);

  if (existed && !force) {
    report.skipped.push(posixRel);
    return;
  }

  ensureDir(path.dirname(dest));
  fs.writeFileSync(dest, content, 'utf8');
  if (existed) {
    report.updated.push(posixRel);
  } else {
    report.created.push(posixRel);
  }
}

function updateGitignore(targetRoot, report) {
  const gitignorePath = path.join(targetRoot, '.gitignore');
  const existed = fs.existsSync(gitignorePath);
  const existing = existed ? fs.readFileSync(gitignorePath, 'utf8') : '';
  const eol = existed ? detectEol(existing) : '\n';

  const existingLines = new Set(
    existing
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
  );

  const missing = GITIGNORE_ENTRIES.filter((entry) => !existingLines.has(entry));
  if (existed && missing.length === 0) {
    report.skipped.push('.gitignore');
    return;
  }

  let next;
  if (!existed || existing.trim().length === 0) {
    next = `${missing.join(eol)}${eol}`;
  } else {
    const base = existing.replace(/(?:\r?\n)+$/, '');
    next = `${base}${eol}${missing.join(eol)}${eol}`;
  }

  fs.writeFileSync(gitignorePath, next, 'utf8');
  if (existed) {
    report.updated.push('.gitignore');
  } else {
    report.created.push('.gitignore');
  }
}

export function initRepo(targetDir, opts = {}) {
  const absTarget = path.resolve(targetDir);
  ensureDir(absTarget);

  const workflow = opts.workflow ?? 'greenfield';
  const packs = resolvePacks(workflow, opts.packs);
  const force = Boolean(opts.force);
  const projectName =
    typeof opts.name === 'string' && opts.name.trim().length > 0
      ? opts.name.trim()
      : path.basename(absTarget);

  const detected = detectAdapters(absTarget);
  const autoAdapter =
    detected.find((a) => a.id !== 'generic')?.id ?? detected[0]?.id ?? 'generic';
  const requestedAdapter = opts.adapter ?? autoAdapter;
  const adapter = getAdapter(requestedAdapter) ?? getAdapter('generic');
  const adapterId = adapter?.id ?? 'generic';

  const report = {
    targetDir: absTarget,
    created: [],
    updated: [],
    skipped: [],
  };

  // Ensure runtime and planning directories exist
  ensureDir(path.join(absTarget, '.relay', 'state'));
  ensureDir(path.join(absTarget, '.relay', 'handoffs'));
  ensureDir(path.join(absTarget, 'docs', 'plans'));

  // 1. .relay/config.json
  const configRel = '.relay/config.json';
  const configDest = path.join(absTarget, configRel);
  const configExisted = fs.existsSync(configDest);
  if (!configExisted || force) {
    const tplCfgRes = readJsonSafe(path.join(TEMPLATES_DIR, 'config.json'));
    const baseCfg = tplCfgRes.ok ? tplCfgRes.data : { ...DEFAULT_CONFIG };
    const nextCfg = {
      ...baseCfg,
      packs,
      adapter: adapterId,
    };
    writeJson(configDest, nextCfg);
    if (configExisted) {
      report.updated.push(configRel);
    } else {
      report.created.push(configRel);
    }
  } else {
    report.skipped.push(configRel);
  }

  // 2. .relay/roles.json
  writeManagedFile(absTarget, '.relay/roles.json', readTemplate('roles.json'), force, report);

  // 3. .relay/memory/*
  const contextContent = readTemplate('context.md').replaceAll('{{PROJECT_NAME}}', projectName);
  writeManagedFile(absTarget, '.relay/memory/context.md', contextContent, force, report);
  writeManagedFile(absTarget, '.relay/memory/learnings.md', readTemplate('learnings.md'), force, report);
  writeManagedFile(
    absTarget,
    '.relay/memory/contracts/data_shapes.ts',
    readTemplate('data_shapes.ts'),
    force,
    report
  );

  if (packs.includes('ui-presenter') || packs.includes('web-prototype')) {
    writeManagedFile(absTarget, '.relay/memory/design.md', readTemplate('design.md'), force, report);
  }

  // 3b. docs/backlog.md (active issues, improvements, and roadmap)
  const backlogContent = readTemplate('backlog.md').replaceAll('{{PROJECT_NAME}}', projectName);
  writeManagedFile(absTarget, 'docs/backlog.md', backlogContent, force, report);

  // 4. .relay/roles/* (skipped in --slim mode; relay brief falls back to central templates)
  if (!opts.slim) {
    for (const roleFile of ['prod.md', 'auditor.md', 'tester.md', 'sandbox.md']) {
      writeManagedFile(
        absTarget,
        `.relay/roles/${roleFile}`,
        readTemplate(path.join('roles', roleFile)),
        force,
        report
      );
    }
  }

  // 5. .relay/handoffs/* stubs
  for (const [role, stub] of Object.entries(HANDOFF_STUBS)) {
    writeManagedFile(absTarget, `.relay/handoffs/${role}.md`, stub, force, report);
  }

  // 6. AGENTS.md (delimited block patch, skipped in --slim mode when using global ~/.agents/AGENTS.md)
  if (!opts.slim) {
    const agentsPath = path.join(absTarget, 'AGENTS.md');
    const agentsTpl = readTemplate('AGENTS.md');
    const agentsExisted = fs.existsSync(agentsPath);
    const existingAgents = agentsExisted ? fs.readFileSync(agentsPath, 'utf8') : '';
    const patchedAgents = patchDelimitedBlock(existingAgents, agentsTpl);

    if (!agentsExisted) {
      fs.writeFileSync(agentsPath, patchedAgents, 'utf8');
      report.created.push('AGENTS.md');
    } else if (patchedAgents !== existingAgents) {
      fs.writeFileSync(agentsPath, patchedAgents, 'utf8');
      report.updated.push('AGENTS.md');
    } else {
      report.skipped.push('AGENTS.md');
    }
  }

  // 7. .gitignore
  updateGitignore(absTarget, report);

  // 8. Adapter install hook
  if (adapter && typeof adapter.install === 'function') {
    adapter.install(absTarget, { workflow, packs, name: projectName });
  }

  return report;
}
