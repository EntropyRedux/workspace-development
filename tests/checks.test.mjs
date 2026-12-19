import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  inspectContractSymbols,
  findAdHocRedeclares,
  checkContractSync,
} from '../src/checks/contract-sync.mjs';
import {
  loadRoles,
  captureSessionBaseline,
  computeDeltaSinceBaseline,
  checkRoleGuard,
} from '../src/checks/role-guard.mjs';
import { detectTestCommands, runTests } from '../src/checks/test-runner.mjs';
import { DEFAULT_CONFIG } from '../src/core/config.mjs';

test('checkContractSync skips cleanly when contract is absent and catches mirror drift + ad-hoc redeclares', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-contract-'));
  const skipped = checkContractSync(dir, DEFAULT_CONFIG);
  assert.equal(skipped.status, 'skipped');

  fs.mkdirSync(path.join(dir, '.relay/memory/contracts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  const contract = 'export const ItemSchema = {};\nexport type Item = { id: string };\n';
  fs.writeFileSync(path.join(dir, '.relay/memory/contracts/data_shapes.ts'), contract);
  fs.writeFileSync(path.join(dir, 'mirror.ts'), contract + '// drift\n');
  fs.writeFileSync(path.join(dir, 'src/dup.ts'), 'export interface Item { id: number }\n');

  const res = checkContractSync(dir, { ...DEFAULT_CONFIG, contractMirrors: ['mirror.ts'] });
  assert.equal(res.status, 'fail');
  assert.equal(res.mirrorMismatches.length, 1);
  assert.equal(res.adHocRedeclares.length, 1);
  assert.equal(res.adHocRedeclares[0].symbol, 'Item');
});

test('inspectContractSymbols, findAdHocRedeclares, and checkContractSync pass when synced', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-contract-ok-'));
  fs.mkdirSync(path.join(dir, '.relay/memory/contracts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'export'), { recursive: true });

  const contract = [
    'export const UserSchema = { type: "object" };',
    'export type User = { id: string };',
    'export interface Order { total: number }',
    '',
  ].join('\n');
  const contractFile = path.join(dir, '.relay/memory/contracts/data_shapes.ts');
  fs.writeFileSync(contractFile, contract);
  fs.writeFileSync(path.join(dir, 'src/mirror.ts'), contract);
  fs.writeFileSync(
    path.join(dir, 'src/consumer.ts'),
    'import type { User } from "./mirror.ts";\n// export type User = {};\nexport const ok = true;\n'
  );

  const info = inspectContractSymbols(contractFile);
  assert.equal(info.exists, true);
  assert.equal(typeof info.sha256, 'string');
  assert.deepEqual(info.schemas, ['UserSchema']);
  assert.deepEqual(info.types, ['User', 'Order']);

  const passRes = checkContractSync(dir, {
    ...DEFAULT_CONFIG,
    contractMirrors: ['src/mirror.ts'],
  });
  assert.equal(passRes.status, 'pass');
  assert.equal(passRes.mirrorMismatches.length, 0);
  assert.equal(passRes.adHocRedeclares.length, 0);

  // Direct findAdHocRedeclares call on an arbitrary exportDir (Controller Ruling 2)
  fs.writeFileSync(
    path.join(dir, 'export/leaked.ts'),
    'const x = 1;\nexport type User = { bad: boolean };\n'
  );
  const leaked = findAdHocRedeclares(path.join(dir, 'export'), ['User', 'Order'], {
    rootDir: dir,
  });
  assert.equal(leaked.length, 1);
  assert.deepEqual(leaked[0], { file: 'export/leaked.ts', line: 2, symbol: 'User' });

  // Root-relative ignoreGlobs (e.g. src/generated/**) are respected by checkContractSync
  fs.mkdirSync(path.join(dir, 'src/generated'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'src/generated/types.ts'),
    'export type User = { generated: true };\n'
  );
  const ignoredRes = checkContractSync(dir, {
    ...DEFAULT_CONFIG,
    contractMirrors: ['src/mirror.ts'],
    ignoreGlobs: ['src/generated/**'],
  });
  assert.equal(ignoredRes.status, 'pass');
  assert.equal(ignoredRes.adHocRedeclares.length, 0);
});

test('role-guard honors uncommitted handoff baseline: pre-existing dirty src does not fail auditor', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-rg-'));
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.relay/handoffs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const v = 1;\n');
  fs.writeFileSync(path.join(dir, '.gitignore'), '.relay/state/\n.relay/handoffs/\n');
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });

  // Prod leaves uncommitted edit in src/app.ts
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const v = 2;\n');

  // Auditor starts session (snapshots dirty files + handoffs) and writes only audit.md
  captureSessionBaseline(dir, 'auditor');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# Audit findings\n');
  const passRes = checkRoleGuard(dir, 'auditor');
  assert.equal(passRes.status, 'pass');
  assert.deepEqual(passRes.checkedFiles, ['.relay/handoffs/audit.md']);

  // If auditor then edits src/app.ts, role-guard catches it
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const v = 3;\n');
  const failRes = checkRoleGuard(dir, 'auditor');
  assert.equal(failRes.status, 'fail');
  assert.equal(failRes.violations[0].file, 'src/app.ts');
});

test('prod ACL allows tests/** edits and blocks .relay/handoffs/audit.md', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-prod-acl-'));
  fs.mkdirSync(path.join(dir, '.relay/handoffs'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  captureSessionBaseline(dir, 'prod');
  fs.writeFileSync(path.join(dir, 'tests/foo.test.mjs'), '// ok\n');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# illegal\n');
  const res = checkRoleGuard(dir, 'prod');
  assert.equal(res.status, 'fail');
  assert.deepEqual(
    res.violations.map((v) => v.file),
    ['.relay/handoffs/audit.md']
  );
});

test('loadRoles loads overrides from .relay/roles.json and computeDeltaSinceBaseline falls back to git-status', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-roles-'));
  fs.mkdirSync(path.join(dir, '.relay'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, '.relay/roles.json'),
    JSON.stringify({ docs: { allow: ['docs/**'], deny: [] } })
  );

  const roles = loadRoles(dir);
  assert.ok(roles.prod);
  assert.ok(roles.auditor);
  assert.ok(roles.tester);
  assert.deepEqual(roles.docs, { allow: ['docs/**'], deny: [] });

  const delta = computeDeltaSinceBaseline(dir, null);
  assert.equal(delta.mode, 'git-status');
});

test('detectTestCommands detects Node, Rust, Python, Go, and respects custom testCommands', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-poly-'));
  fs.writeFileSync(path.join(dir, 'Cargo.toml'), '[package]\nname="x"\n');
  fs.writeFileSync(path.join(dir, 'go.mod'), 'module x\n');
  fs.writeFileSync(path.join(dir, 'pyproject.toml'), '[tool.pytest.ini_options]\n');
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ scripts: { test: 'echo "Error: no test specified" && exit 1' } })
  );

  const cmds = detectTestCommands(dir, DEFAULT_CONFIG);
  assert.equal(cmds.some((c) => c.cmd === 'cargo'), true);
  assert.equal(cmds.some((c) => c.cmd === 'go'), true);
  assert.equal(cmds.some((c) => c.cmd === 'pytest'), true);
  assert.equal(cmds.some((c) => c.cmd === 'npm'), false);

  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ scripts: { test: 'node --test' } })
  );
  const withNode = detectTestCommands(dir, DEFAULT_CONFIG);
  assert.equal(withNode.some((c) => c.cmd === 'npm'), true);

  const custom = detectTestCommands(dir, {
    ...DEFAULT_CONFIG,
    testCommands: [['node', '--version']],
  });
  assert.equal(custom.length, 1);
  assert.equal(custom[0].cmd, 'node');
});

test('runTests handles skipped, pass, and fail cleanly', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-runtests-'));
  const skipped = runTests(dir, DEFAULT_CONFIG);
  assert.equal(skipped.status, 'skipped');
  assert.deepEqual(skipped.runs, []);

  const passRes = runTests(dir, {
    ...DEFAULT_CONFIG,
    testCommands: [['node', '-e', 'console.log("all good")']],
  });
  assert.equal(passRes.status, 'pass');
  assert.equal(passRes.runs.length, 1);
  assert.equal(passRes.runs[0].ok, true);
  assert.equal(passRes.runs[0].exitCode, 0);
  assert.match(passRes.runs[0].output, /all good/);

  const failRes = runTests(dir, {
    ...DEFAULT_CONFIG,
    testCommands: [['node', '-e', 'console.error("boom"); process.exit(2)']],
  });
  assert.equal(failRes.status, 'fail');
  assert.equal(failRes.runs.length, 1);
  assert.equal(failRes.runs[0].ok, false);
  assert.equal(failRes.runs[0].exitCode, 2);
  assert.match(failRes.runs[0].output, /boom/);
});
