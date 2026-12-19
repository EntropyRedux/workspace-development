import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toPosix } from '../core/fs.mjs';
import { loadConfig } from '../core/config.mjs';
import { getPacks } from '../checks/pack-registry.mjs';
import { registerBuiltinPacks } from '../checks/packs/index.mjs';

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

function inferFenceLang(filePath) {
  const ext = path.extname(filePath).toLowerCase().replace(/^\./, '');
  const map = {
    ts: 'ts',
    tsx: 'tsx',
    js: 'js',
    jsx: 'jsx',
    mjs: 'js',
    cjs: 'js',
    vue: 'vue',
    svelte: 'svelte',
    css: 'css',
    scss: 'scss',
    json: 'json',
    md: 'markdown',
  };
  return map[ext] ?? '';
}

function buildRuleSummaries() {
  registerBuiltinPacks();
  const packs = getPacks(['ui-presenter', 'web-prototype']);
  const seen = new Set();
  const lines = [];

  for (const pack of packs) {
    for (const rule of pack.rules) {
      if (seen.has(rule.id)) {
        continue;
      }
      seen.add(rule.id);
      lines.push(`- \`${rule.id}\` (${rule.severity}): ${rule.description}`);
    }
  }

  return lines.join('\n');
}

export function packSandbox(rootDir, opts = {}) {
  const absRoot = path.resolve(rootDir);
  const { config } = loadConfig(absRoot);
  const includedFiles = [];
  const sections = [];

  // 1. Sandbox role card
  const projectRolePath = path.join(absRoot, '.relay', 'roles', 'sandbox.md');
  const templateRolePath = path.join(TEMPLATES_DIR, 'roles', 'sandbox.md');
  const projectRoleText = readTextIfExists(projectRolePath);
  if (projectRoleText !== null && projectRoleText.trim().length > 0) {
    sections.push(projectRoleText.trim());
    includedFiles.push('.relay/roles/sandbox.md');
  } else {
    const templateRoleText = readTextIfExists(templateRolePath);
    sections.push(
      templateRoleText && templateRoleText.trim().length > 0
        ? templateRoleText.trim()
        : '# Role: Sandbox (Prototype & Spike)'
    );
    includedFiles.push('templates/roles/sandbox.md');
  }

  // 2. Design guidelines (.relay/memory/design.md)
  const designRel = '.relay/memory/design.md';
  const designText = readTextIfExists(path.join(absRoot, designRel));
  if (designText !== null && designText.trim().length > 0) {
    sections.push(`## Design Guidelines (${designRel})\n\n${designText.trim()}`);
    includedFiles.push(designRel);
  }

  // 3. Canonical data contracts
  const contractRel = toPosix(config.contractPath);
  const contractAbs = path.resolve(absRoot, contractRel);
  const contractText = readTextIfExists(contractAbs);
  if (contractText !== null && contractText.trim().length > 0) {
    sections.push(
      `## Canonical Data Contracts (${contractRel})\n\nImport these canonical types and schemas rather than redeclaring them.\n\n\`\`\`ts\n${contractText.trim()}\n\`\`\``
    );
    includedFiles.push(contractRel);
  }

  // 4. Active ui-presenter & web-prototype rule summaries
  const ruleSummary = buildRuleSummaries();
  if (ruleSummary) {
    sections.push(
      `## Active Prototype & UI Guardrails (ui-presenter + web-prototype)\n\n${ruleSummary}`
    );
  }

  // 5. Optional target component + UI Sync-Back instructions
  if (typeof opts.component === 'string' && opts.component.trim().length > 0) {
    const compAbs = path.resolve(absRoot, opts.component.trim());
    if (!fs.existsSync(compAbs) || !fs.statSync(compAbs).isFile()) {
      throw new Error(`Component file not found: ${opts.component}`);
    }
    const compRel = toPosix(path.relative(absRoot, compAbs));
    const compContent = fs.readFileSync(compAbs, 'utf8');
    const lang = inferFenceLang(compAbs);

    sections.push(
      `## Target Component (${compRel})\n\n\`\`\`${lang}\n${compContent.replace(/\r\n/g, '\n').trimEnd()}\n\`\`\``
    );
    includedFiles.push(compRel);

    sections.push(
      [
        '## UI Sync-Back Instructions',
        '',
        `- Preserve the component's public prop signatures and import domain types from \`${contractRel}\` without redeclaring them.`,
        '- Keep the presenter pure: zero direct `fetch()`, `axios`, IPC calls (`invoke()`), or `localStorage`/`sessionStorage` access.',
        '- Never leave inline `MOCK_*` / `fake*` data, untinted `#000`/`#808080`, or purple/cyan slop gradients in exported files.',
        '- Before promoting exported files back into the repository, run `relay sandbox diff <exportDir>` to audit for leaks and contract drift.',
      ].join('\n')
    );
  }

  return {
    text: `${sections.join('\n\n---\n\n')}\n`,
    includedFiles,
  };
}
