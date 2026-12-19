import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { packSandbox } from '../src/sandbox/pack.mjs';
import { diffSandbox } from '../src/sandbox/diff.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.resolve(__dirname, '../bin/relay.mjs');

function runCli(args, cwd) {
  return execFileSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

test('CLI end-to-end: init, snapshot, brief, verify, modules, sandbox pack & diff', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-e2e-'));
  runCli(['init', dir, '--workflow', 'prototype', '--name', 'StudioApp'], dir);
  assert.equal(fs.existsSync(path.join(dir, '.relay/memory/design.md')), true);

  const snapJson = JSON.parse(runCli(['snapshot', '--json'], dir));
  assert.equal(snapJson.project.name, 'StudioApp');

  const modsJson = JSON.parse(runCli(['modules', '--json'], dir));
  assert.equal(modsJson.packs.some((p) => p.id === 'core'), true);
  assert.equal(modsJson.packs.some((p) => p.id === 'ui-presenter'), true);
  assert.equal(modsJson.packs.some((p) => p.id === 'local-first-desktop'), true);
  assert.equal(modsJson.packs.some((p) => p.id === 'web-prototype'), true);
  assert.equal(modsJson.adapters.some((a) => a.id === 'generic'), true);
  assert.equal(Array.isArray(modsJson.companions), true);

  const packOut = runCli(['brief', 'sandbox'], dir);
  assert.match(packOut, /Anti-Slop/i);
  assert.match(packOut, /WorkspaceItemSchema/);

  // Create a synthetic AI Studio export with mock leak, fetch in UI, untinted color, and redeclared type
  const exportDir = path.join(dir, 'ai-export');
  fs.mkdirSync(exportDir, { recursive: true });
  fs.writeFileSync(
    path.join(exportDir, 'Dashboard.tsx'),
    [
      'export interface WorkspaceItem { id: number }',
      'const MOCK_ITEMS = [];',
      'export function Dashboard() { fetch("/x"); return <div style={{ color: "#000" }} />; }',
    ].join('\n')
  );

  let failed = false;
  let diffStdout = '';
  try {
    runCli(['sandbox', 'diff', exportDir, '--json'], dir);
  } catch (err) {
    failed = true;
    diffStdout = err.stdout;
  }
  assert.equal(failed, true);
  const diffJson = JSON.parse(diffStdout);
  assert.equal(diffJson.ok, false);
  assert.equal(diffJson.scannedFiles, 1);
  assert.equal(diffJson.scannerFindings.some((f) => f.ruleId === 'UI-PRESENTER-FETCH'), true);
  assert.equal(diffJson.scannerFindings.some((f) => f.ruleId === 'CORE-MOCK-DATA'), true);
  assert.equal(diffJson.scannerFindings.some((f) => f.ruleId === 'UI-UNTINTED-PURE-COLOR'), true);
  assert.equal(diffJson.contractMismatches.some((m) => m.symbol === 'WorkspaceItem'), true);

  // Clean export passes
  const cleanDir = path.join(dir, 'ai-export-clean');
  fs.mkdirSync(cleanDir, { recursive: true });
  fs.writeFileSync(
    path.join(cleanDir, 'Card.tsx'),
    'export function Card({ title }: { title: string }) { return <section>{title}</section>; }\n'
  );
  const cleanDiff = JSON.parse(runCli(['sandbox', 'diff', cleanDir, '--json'], dir));
  assert.equal(cleanDiff.ok, true);
  assert.equal(cleanDiff.scannedFiles, 1);
  assert.equal(cleanDiff.scannerFindings.length, 0);
  assert.equal(cleanDiff.contractMismatches.length, 0);
});

test('packSandbox bundles role card, design, contracts, rule summaries, and optional component with Sync-Back instructions', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-pack-'));
  runCli(['init', dir, '--workflow', 'prototype', '--name', 'PackApp'], dir);

  fs.mkdirSync(path.join(dir, 'src/components'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'src/components/Panel.tsx'),
    'export function Panel() { return <div className="panel">Hello</div>; }\n'
  );

  const basic = packSandbox(dir);
  assert.match(basic.text, /Sandbox/i);
  assert.match(basic.text, /Anti-Slop/i);
  assert.match(basic.text, /WorkspaceItemSchema/);
  assert.match(basic.text, /UI-PRESENTER-FETCH/);
  assert.equal(basic.includedFiles.includes('.relay/memory/design.md'), true);
  assert.equal(basic.includedFiles.includes('.relay/memory/contracts/data_shapes.ts'), true);

  const withComp = packSandbox(dir, { component: 'src/components/Panel.tsx' });
  assert.match(withComp.text, /export function Panel/);
  assert.match(withComp.text, /Sync-Back/i);
  assert.equal(withComp.includedFiles.includes('src/components/Panel.tsx'), true);
});

test('diffSandbox strict mode fails on non-CRITICAL findings while non-strict passes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-diff-strict-'));
  runCli(['init', dir, '--workflow', 'prototype', '--name', 'StrictApp'], dir);

  const exportDir = path.join(dir, 'warn-export');
  fs.mkdirSync(exportDir, { recursive: true });
  fs.writeFileSync(
    path.join(exportDir, 'Widget.tsx'),
    'export function Widget() { return <div style={{ color: "#000" }} />; }\n'
  );

  const nonStrict = diffSandbox(dir, exportDir, { strict: false });
  assert.equal(nonStrict.ok, true);
  assert.equal(nonStrict.scannerFindings.some((f) => f.ruleId === 'UI-UNTINTED-PURE-COLOR'), true);
  assert.equal(nonStrict.contractMismatches.length, 0);

  const strictRes = diffSandbox(dir, exportDir, { strict: true });
  assert.equal(strictRes.ok, false);
});

test('CLI supports --version, --help, brief --out, sandbox pack --out, verify --json, and exits 1 on unknown command', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-cli-flags-'));
  runCli(['init', dir, '--workflow=greenfield', '--name=FlagApp'], dir);

  const versionOut = runCli(['--version'], dir).trim();
  assert.match(versionOut, /^\d+\.\d+\.\d+/);

  const helpOut = runCli(['--help'], dir);
  assert.match(helpOut, /relay init/);
  assert.match(helpOut, /relay snapshot/);
  assert.match(helpOut, /relay brief/);
  assert.match(helpOut, /relay verify/);
  assert.match(helpOut, /relay sandbox pack/);
  assert.match(helpOut, /relay sandbox diff/);
  assert.match(helpOut, /relay modules/);

  const briefFile = path.join(dir, 'out-brief.md');
  runCli(['brief', 'prod', '--out', briefFile], dir);
  assert.equal(fs.existsSync(briefFile), true);
  assert.match(fs.readFileSync(briefFile, 'utf8'), /FlagApp/);

  const packFile = path.join(dir, 'out-pack.md');
  runCli(['sandbox', 'pack', '--out', packFile], dir);
  assert.equal(fs.existsSync(packFile), true);
  assert.match(fs.readFileSync(packFile, 'utf8'), /WorkspaceItemSchema/);

  const verifyJson = JSON.parse(runCli(['verify', '--role', 'prod', '--skip-tests', '--json'], dir));
  assert.equal(verifyJson.ok, true);
  assert.equal(verifyJson.role, 'prod');

  let unknownFailed = false;
  try {
    runCli(['nonexistent-cmd'], dir);
  } catch (err) {
    unknownFailed = true;
    assert.equal(err.status, 1);
  }
  assert.equal(unknownFailed, true);
});

test('non-JSON snapshot and verify show real lineCount, failing gate details, and reject --unknown=value', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-cli-human-'));
  try {
    runCli(['init', dir, '--workflow=greenfield', '--name=HumanApp'], dir);

    // Non-JSON snapshot reports actual N/150 lines (never undefined)
    const snapText = runCli(['snapshot'], dir);
    assert.match(snapText, /Context Health:\s+\d+\/150 lines/);
    assert.doesNotMatch(snapText, /undefined\/150/);

    // Non-JSON verify on clean repo reports actual N/150 lines
    const okVerifyText = runCli(['verify', '--skip-tests'], dir);
    assert.match(okVerifyText, /Relay Verify \(general\): PASS/);
    assert.match(okVerifyText, /Context Lint:\s+ok \(\d+\/150 lines\)/);
    assert.doesNotMatch(okVerifyText, /undefined\/150/);

    // Introduce scanner CRITICAL, contract redeclare, missing context sections, and failing test
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'src', 'bad.ts'),
      'export interface WorkspaceItem { id: number }\nconst x = eval("1");\n'
    );
    fs.writeFileSync(path.join(dir, '.relay', 'memory', 'context.md'), '## Goal\nShort.\n');
    const cfgPath = path.join(dir, '.relay', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.testCommands = [['node', '-e', 'console.error("failing-suite"); process.exit(1)']];
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

    // Capture prod baseline and violate deny ACL (.relay/handoffs/audit.md)
    runCli(['brief', 'prod'], dir);
    fs.writeFileSync(path.join(dir, '.relay', 'handoffs', 'audit.md'), '# illegal prod edit\n');

    let verifyFailed = false;
    let verifyOut = '';
    try {
      runCli(['verify', '--role', 'prod'], dir);
    } catch (err) {
      verifyFailed = true;
      verifyOut = err.stdout;
    }
    assert.equal(verifyFailed, true);
    assert.match(verifyOut, /Relay Verify \(prod\): FAIL/);
    assert.match(verifyOut, /\.relay\/handoffs\/audit\.md/);
    assert.match(verifyOut, /\[REDECLARE\] WorkspaceItem at src\/bad\.ts:1/);
    assert.match(verifyOut, /\[CRITICAL\] CORE-DANGEROUS-EVAL src\/bad\.ts:2/);
    assert.match(verifyOut, /exit 1.*failing-suite/);
    assert.match(verifyOut, /Context Lint:\s+missing sections \(\d+\/150 lines\)/);
    assert.doesNotMatch(verifyOut, /undefined\/150/);

    // Unknown --key=value flag must be rejected
    let unknownEqFailed = false;
    let unknownEqStderr = '';
    try {
      runCli(['snapshot', '--unknown=value'], dir);
    } catch (err) {
      unknownEqFailed = true;
      unknownEqStderr = err.stderr;
      assert.equal(err.status, 1);
    }
    assert.equal(unknownEqFailed, true);
    assert.match(unknownEqStderr, /Unknown flag: --unknown/);

    // Missing/mismatched role baseline surfaces an explicit warning in relay verify
    let mismatchOut = '';
    try {
      runCli(['verify', '--role', 'auditor', '--skip-tests'], dir);
    } catch (err) {
      mismatchOut = err.stdout;
    }
    assert.match(mismatchOut, /No active session baseline for "auditor" \(last session was "prod"\)/);

    // relay brief auditor --phase pass2 works and invalid --phase fails loudly
    fs.writeFileSync(path.join(dir, '.relay', 'handoffs', 'prod.md'), 'RECONCILE_NOTE_42\n');
    const pass2Out = runCli(['brief', 'auditor', '--phase', 'pass2'], dir);
    assert.match(pass2Out, /RECONCILE_NOTE_42/);
    assert.throws(
      () => runCli(['brief', 'auditor', '--phase', 'bogus'], dir),
      /Invalid --phase value/
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI refuses to pollute uninitialized parent directory and lists child Relay repos', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-parent-'));
  try {
    const child = path.join(parent, 'Projects', 'demo-app');
    fs.mkdirSync(child, { recursive: true });
    runCli(['init', child, '--workflow=greenfield', '--name=DemoApp'], child);

    let failed = false;
    let stderr = '';
    try {
      runCli(['brief', 'auditor'], parent);
    } catch (err) {
      failed = true;
      stderr = err.stderr;
      assert.equal(err.status, 1);
    }
    assert.equal(failed, true);
    assert.match(stderr, /Not a Relay-initialized repository/);
    assert.match(stderr, /Projects\/demo-app/);
    assert.equal(fs.existsSync(path.join(parent, '.relay')), false);
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
});
