#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDir } from '../src/core/fs.mjs';
import { copyToClipboard } from '../src/core/clipboard.mjs';
import { registerBuiltinPacks } from '../src/checks/packs/index.mjs';
import { listPacks } from '../src/checks/pack-registry.mjs';
import { listAdapters } from '../src/adapters/registry.mjs';
import { listCompanions } from '../src/companions/registry.mjs';
import { initRepo } from '../src/memory/init.mjs';
import { buildSnapshot } from '../src/memory/snapshot.mjs';
import { runVerify } from '../src/checks/verify.mjs';
import { buildBrief } from '../src/briefs/build-brief.mjs';
import { packSandbox } from '../src/sandbox/pack.mjs';
import { diffSandbox } from '../src/sandbox/diff.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_PATH = path.resolve(__dirname, '../package.json');

const BOOLEAN_FLAGS = new Set([
  'help',
  'version',
  'force',
  'slim',
  'json',
  'copy',
  'include-local',
  'diff',
  'strict',
  'skip-tests',
  'allow-red-tests',
]);

const VALUE_FLAGS = new Set([
  'target',
  'workflow',
  'packs',
  'name',
  'adapter',
  'path',
  'out',
  'learnings-lines',
  'role',
  'phase',
  'component',
]);

const SHORT_FLAGS = {
  h: 'help',
  v: 'version',
};

function getVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
    return pkg.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function getHelpText() {
  return [
    'relay — Zero-dependency multi-agent workspace engine',
    '',
    'Usage:',
    '  relay init [dir] [--target <dir>] [--workflow <greenfield|prototype|continue>]',
    '                   [--packs <csv>] [--name <name>] [--adapter <id>] [--slim] [--force]',
    '  relay snapshot [--json] [--path <dir>]',
    '  relay brief <role> [--workflow <name>] [--phase <pass1|pass2|plan|verify|reconcile|execute>]',
    '                     [--copy] [--out <file>] [--include-local] [--learnings-lines <n>]',
    '  relay verify [--role <role>] [--diff] [--strict] [--skip-tests]',
    '               [--allow-red-tests] [--json]',
    '  relay sandbox pack [--component <path>] [--copy] [--out <file>]',
    '  relay sandbox diff <exportDir> [--strict] [--json]',
    '  relay modules [--json]',
    '',
    'Global Options:',
    '  -h, --help       Show this help message',
    '  -v, --version    Show CLI version',
    '',
  ].join('\n');
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];

    if (token === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }

    if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx !== -1) {
        const key = token.slice(2, eqIdx);
        const val = token.slice(eqIdx + 1);
        if (!BOOLEAN_FLAGS.has(key) && !VALUE_FLAGS.has(key)) {
          throw new Error(`Unknown flag: --${key}`);
        }
        flags[key] = BOOLEAN_FLAGS.has(key) ? val !== 'false' && val !== '0' : val;
        continue;
      }

      const key = token.slice(2);
      if (BOOLEAN_FLAGS.has(key)) {
        flags[key] = true;
      } else if (VALUE_FLAGS.has(key)) {
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('-')) {
          throw new Error(`Missing value for flag --${key}`);
        }
        flags[key] = next;
        i += 1;
      } else {
        throw new Error(`Unknown flag: --${key}`);
      }
      continue;
    }

    if (token.startsWith('-') && token.length > 1) {
      const shortKey = token.slice(1);
      const mapped = SHORT_FLAGS[shortKey];
      if (!mapped) {
        throw new Error(`Unknown flag: -${shortKey}`);
      }
      flags[mapped] = true;
      continue;
    }

    positionals.push(token);
  }

  return { positionals, flags };
}

function deliverTextOutput(text, flags, rootDir) {
  if (flags.out) {
    const outPath = path.resolve(rootDir, flags.out);
    ensureDir(path.dirname(outPath));
    fs.writeFileSync(outPath, text, 'utf8');
    process.stdout.write(`Wrote output to ${outPath}\n`);
  }

  if (flags.copy) {
    const clip = copyToClipboard(text);
    if (clip.ok) {
      process.stderr.write(`Copied to clipboard via ${clip.tool}.\n`);
    } else {
      process.stderr.write(`Warning: clipboard copy failed (${clip.error}).\n`);
    }
  }

  if (!flags.out) {
    process.stdout.write(text);
  }
}

function handleInit(args, flags) {
  const targetDir = args[0] ?? flags.target ?? process.cwd();
  const packs = flags.packs
    ? String(flags.packs)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const report = initRepo(targetDir, {
    workflow: flags.workflow,
    packs,
    name: flags.name,
    adapter: flags.adapter,
    slim: Boolean(flags.slim),
    force: Boolean(flags.force),
  });

  if (flags.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return 0;
  }

  process.stdout.write(`Initialized relay in ${report.targetDir}\n`);
  process.stdout.write(`  Created: ${report.created.length}\n`);
  process.stdout.write(`  Updated: ${report.updated.length}\n`);
  process.stdout.write(`  Skipped: ${report.skipped.length}\n`);
  return 0;
}

function findNearbyRelayRepos(rootDir, maxDepth = 2) {
  const found = [];
  const skip = new Set(['node_modules', '.git', 'dist', 'build', 'target', '.worktrees']);

  function scan(dir, relPrefix, depth) {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith('.') || skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (fs.existsSync(path.join(full, '.relay', 'config.json'))) {
        found.push(rel);
      } else if (depth < maxDepth) {
        scan(full, rel, depth + 1);
      }
    }
  }

  scan(rootDir, '', 1);
  return found.sort();
}

function requireInitializedRepo(rootDir) {
  const cfgPath = path.join(rootDir, '.relay', 'config.json');
  if (fs.existsSync(cfgPath)) return;

  const nearby = findNearbyRelayRepos(rootDir);
  const lines = [
    `Not a Relay-initialized repository (missing .relay/config.json in ${rootDir}).`,
  ];
  if (nearby.length > 0) {
    lines.push('Found Relay-initialized repositories below this directory — cd into one or pass --path:');
    for (const rel of nearby) {
      lines.push(`  - ${rel}`);
    }
  } else {
    lines.push('Run `relay init .` to initialize this directory, or pass `--path <repoDir>`.');
  }
  throw new Error(lines.join('\n'));
}

function handleSnapshot(flags) {
  const rootDir = flags.path ? path.resolve(flags.path) : process.cwd();
  requireInitializedRepo(rootDir);
  const snapshot = buildSnapshot(rootDir, { write: true });

  if (flags.json) {
    process.stdout.write(`${JSON.stringify(snapshot, null, 2)}\n`);
    return 0;
  }

  const lines = [
    `Project: ${snapshot.project.name} (${snapshot.project.adapter})`,
    `Git: ${snapshot.git.isGitRepo ? `${snapshot.git.branch ?? 'detached'} @ ${snapshot.git.head ?? 'unborn'} (${snapshot.git.changedFiles.length} changed)` : 'not a git repo'}`,
    `Contracts: ${snapshot.contracts.exists ? `${snapshot.contracts.path} (${snapshot.contracts.schemas.length} schemas, ${snapshot.contracts.types.length} types)` : 'none'}`,
    `Diff Scan: ${snapshot.diffScan.summary.total} findings (${snapshot.diffScan.summary.bySeverity.CRITICAL} CRITICAL)`,
    `Last Verify: ${snapshot.lastVerify.exists ? `${snapshot.lastVerify.data?.ok ? 'PASS' : 'FAIL'}${snapshot.lastVerify.stale ? ' (STALE)' : ''}` : 'none'}`,
    `Context Health: ${snapshot.contextHealth.lineCount}/${snapshot.contextHealth.maxLines} lines${!snapshot.contextHealth.exists ? ' (MISSING)' : snapshot.contextHealth.overCap ? ' (OVER CAP)' : snapshot.contextHealth.missingSections?.length ? ` (missing ${snapshot.contextHealth.missingSections.length} sections)` : ''}`,
    `Active Packs: ${snapshot.activePacks.join(', ')}`,
    `Duration: ${snapshot.durationMs}ms`,
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
  return 0;
}

function handleBrief(args, flags) {
  const role = args[0];
  if (!role) {
    process.stderr.write('Usage: relay brief <role> [--workflow <name>] [--copy] [--out <file>] [--include-local] [--learnings-lines <n>]\n');
    return 1;
  }

  const rootDir = flags.path ? path.resolve(flags.path) : process.cwd();
  requireInitializedRepo(rootDir);
  let learningsLines;
  if (flags['learnings-lines'] !== undefined) {
    const parsed = Number.parseInt(flags['learnings-lines'], 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      throw new Error(`Invalid --learnings-lines value: ${flags['learnings-lines']}`);
    }
    learningsLines = parsed;
  }

  const validPhasesByRole = {
    auditor: new Set(['pass1', 'pass2', 'plan', 'verify']),
    prod: new Set(['reconcile', 'plan', 'execute']),
  };
  if (flags.phase !== undefined) {
    const allowed = validPhasesByRole[role];
    if (!allowed || !allowed.has(flags.phase)) {
      const expected = allowed ? Array.from(allowed).join(', ') : 'none for this role';
      throw new Error(`Invalid --phase value: ${flags.phase} (expected ${expected})`);
    }
  }

  const result = buildBrief(rootDir, role, {
    workflow: flags.workflow,
    phase: flags.phase,
    includeLocal: Boolean(flags['include-local']),
    learningsLines,
  });

  deliverTextOutput(result.text, flags, rootDir);
  return 0;
}

function handleVerify(flags) {
  const rootDir = flags.path ? path.resolve(flags.path) : process.cwd();
  requireInitializedRepo(rootDir);
  const result = runVerify(rootDir, {
    role: flags.role,
    diff: Boolean(flags.diff),
    strict: Boolean(flags.strict),
    skipTests: Boolean(flags['skip-tests']),
    allowRedTests: Boolean(flags['allow-red-tests']),
  });

  if (flags.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return result.exitCode;
  }

  const { gates } = result;
  const contextStatus = !gates.contextLint.exists
    ? 'missing'
    : gates.contextLint.overCap
      ? 'over cap'
      : gates.contextLint.missingSections?.length > 0
        ? 'missing sections'
        : 'ok';

  const roleGuardPhase = gates.roleGuard.phase ? ` (phase: ${gates.roleGuard.phase})` : '';
  const lines = [
    `Relay Verify (${result.role ?? 'general'}): ${result.ok ? 'PASS' : 'FAIL'}`,
    `  Role Guard:    ${gates.roleGuard.status}${roleGuardPhase}`,
  ];
  if (gates.roleGuard.baselineWarning) {
    lines.push(`    ! ${gates.roleGuard.baselineWarning}`);
  }
  if (gates.roleGuard.status === 'fail' && Array.isArray(gates.roleGuard.violations)) {
    for (const v of gates.roleGuard.violations) {
      lines.push(`    - ${v.file}: ${v.reason}`);
    }
  }

  lines.push(`  Contract Sync: ${gates.contractSync.status}`);
  if (gates.contractSync.status === 'fail') {
    for (const m of gates.contractSync.mirrorMismatches ?? []) {
      const expectedShort = typeof m.expected === 'string' ? m.expected.slice(0, 8) : String(m.expected);
      const actualShort =
        m.actual === 'MISSING'
          ? 'MISSING'
          : typeof m.actual === 'string'
            ? m.actual.slice(0, 8)
            : String(m.actual);
      lines.push(`    - [MIRROR] ${m.path} (expected ${expectedShort}, got ${actualShort})`);
    }
    for (const r of gates.contractSync.adHocRedeclares ?? []) {
      lines.push(`    - [REDECLARE] ${r.symbol} at ${r.file}:${r.line}`);
    }
  }

  lines.push(
    `  Scanner:       ${gates.scanner.status} (${gates.scanner.summary.total} findings, ${gates.scanner.summary.bySeverity.CRITICAL} CRITICAL)`
  );
  if (gates.scanner.status === 'fail' && Array.isArray(gates.scanner.findings)) {
    for (const f of gates.scanner.findings) {
      lines.push(`    - [${f.severity}] ${f.ruleId} ${f.file}:${f.line} — ${f.description}`);
    }
  }

  lines.push(`  Tests:         ${gates.tests.status}`);
  if (gates.tests.status === 'fail' && Array.isArray(gates.tests.runs)) {
    for (const run of gates.tests.runs) {
      if (run.ok) continue;
      const trimmed = String(run.output ?? '')
        .trim()
        .replace(/\s+/g, ' ');
      const snippet = trimmed.length > 200 ? `${trimmed.slice(0, 197)}...` : trimmed;
      lines.push(
        `    - ${run.label} (exit ${run.exitCode})${snippet ? `: ${snippet}` : ''}`
      );
    }
  }

  lines.push(
    `  Context Lint:  ${contextStatus} (${gates.contextLint.lineCount}/${gates.contextLint.maxLines} lines)`
  );
  if (gates.contextLint.exists && gates.contextLint.missingSections?.length > 0) {
    lines.push(`    - Missing sections: ${gates.contextLint.missingSections.join(', ')}`);
  }

  process.stdout.write(`${lines.join('\n')}\n`);
  return result.exitCode;
}

function handleSandbox(args, flags) {
  const subcommand = args[0];
  const rootDir = flags.path ? path.resolve(flags.path) : process.cwd();

  if (subcommand === 'pack') {
    requireInitializedRepo(rootDir);
    const packed = packSandbox(rootDir, {
      component: flags.component,
    });
    deliverTextOutput(packed.text, flags, rootDir);
    return 0;
  }

  if (subcommand === 'diff') {
    const exportDir = args[1];
    if (!exportDir) {
      process.stderr.write('Usage: relay sandbox diff <exportDir> [--strict] [--json]\n');
      return 1;
    }

    const result = diffSandbox(rootDir, exportDir, {
      strict: Boolean(flags.strict),
    });

    if (flags.json) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      return result.ok ? 0 : 1;
    }

    const lines = [
      `Sandbox Diff (${result.exportDir}): ${result.ok ? 'PASS' : 'FAIL'}`,
      `  Scanned files:       ${result.scannedFiles}`,
      `  Scanner findings:    ${result.scannerFindings.length}`,
      `  Contract mismatches: ${result.contractMismatches.length}`,
    ];
    for (const f of result.scannerFindings) {
      lines.push(`  [${f.severity}] ${f.ruleId} ${f.file}:${f.line} — ${f.description}`);
    }
    for (const m of result.contractMismatches) {
      lines.push(`  [CONTRACT] Redeclared ${m.symbol} at ${m.file}:${m.line}`);
    }
    process.stdout.write(`${lines.join('\n')}\n`);
    return result.ok ? 0 : 1;
  }

  process.stderr.write('Usage: relay sandbox <pack|diff> [options]\n');
  return 1;
}

function handleModules(flags) {
  const rootDir = flags.path ? path.resolve(flags.path) : process.cwd();
  registerBuiltinPacks();

  const packs = listPacks().map((p) => ({
    id: p.id,
    description: p.description,
    languages: p.languages,
    ruleCount: p.rules.length,
  }));

  const adapters = listAdapters().map((a) => ({
    id: a.id,
    description: a.description,
    detected: Boolean(a.detect(rootDir)),
  }));

  const companions = listCompanions().map((c) => ({
    id: c.id,
    description: c.description,
    detected: Boolean(c.detect(rootDir)),
  }));

  const payload = { packs, adapters, companions };

  if (flags.json) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return 0;
  }

  const lines = ['Rule Packs:'];
  for (const p of packs) {
    lines.push(`  - ${p.id} (${p.ruleCount} rules): ${p.description}`);
  }
  lines.push('Harness Adapters:');
  for (const a of adapters) {
    lines.push(`  - ${a.id}${a.detected ? ' [detected]' : ''}: ${a.description}`);
  }
  lines.push('Companions:');
  if (companions.length === 0) {
    lines.push('  (none registered)');
  } else {
    for (const c of companions) {
      lines.push(`  - ${c.id}${c.detected ? ' [detected]' : ''}: ${c.description}`);
    }
  }
  process.stdout.write(`${lines.join('\n')}\n`);
  return 0;
}

function main() {
  try {
    const { positionals, flags } = parseArgs(process.argv.slice(2));

    if (flags.version) {
      process.stdout.write(`${getVersion()}\n`);
      process.exit(0);
    }

    if (flags.help || positionals.length === 0) {
      process.stdout.write(getHelpText());
      process.exit(0);
    }

    const [cmd, ...rest] = positionals;
    let code = 0;

    switch (cmd) {
      case 'init':
        code = handleInit(rest, flags);
        break;
      case 'snapshot':
        code = handleSnapshot(flags);
        break;
      case 'brief':
        code = handleBrief(rest, flags);
        break;
      case 'verify':
        code = handleVerify(flags);
        break;
      case 'sandbox':
        code = handleSandbox(rest, flags);
        break;
      case 'modules':
        code = handleModules(flags);
        break;
      default:
        process.stderr.write(`Unknown command: ${cmd}\n\n${getHelpText()}`);
        code = 1;
        break;
    }

    process.exit(code);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${msg}\n`);
    process.exit(1);
  }
}

main();
