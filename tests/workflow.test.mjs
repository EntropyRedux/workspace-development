import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { initRepo } from '../src/memory/init.mjs';
import { buildSnapshot } from '../src/memory/snapshot.mjs';
import { runVerify } from '../src/checks/verify.mjs';
import { buildBrief } from '../src/briefs/build-brief.mjs';
import { registerCompanion, resetCompanions } from '../src/companions/registry.mjs';
import { registerAdapter } from '../src/adapters/registry.mjs';

function makeGitProject(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-wf-'));
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir });
  initRepo(dir, { workflow: opts.workflow ?? 'greenfield', name: opts.name ?? 'TestProj' });
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });
  return dir;
}

test('buildSnapshot runs fast (<200ms) and detects stale last-verify.json after file changes', () => {
  const dir = makeGitProject();
  runVerify(dir, { role: 'prod', skipTests: true });
  const snap1 = buildSnapshot(dir);
  assert.equal(snap1.durationMs < 200, true, `snapshot took ${snap1.durationMs}ms`);
  assert.equal(snap1.lastVerify.exists, true);
  assert.equal(snap1.lastVerify.stale, false);
  assert.equal(fs.existsSync(path.join(dir, '.relay/state/snapshot.json')), true);

  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/new.ts'), 'export const a = 1;\n');
  const snap2 = buildSnapshot(dir);
  assert.equal(snap2.lastVerify.stale, true);
});

test('buildSnapshot respects write: false and scans only changed files for diffScan', () => {
  const dir = makeGitProject();
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/old.ts'), 'export const bad = eval("1");\n');
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['commit', '-m', 'add old'], { cwd: dir, stdio: 'ignore' });

  const snapPath = path.join(dir, '.relay/state/snapshot.json');
  assert.equal(fs.existsSync(snapPath), false);

  const snapClean = buildSnapshot(dir, { write: false });
  assert.equal(fs.existsSync(snapPath), false);
  assert.equal(snapClean.diffScan.scannedFiles, 0);
  assert.equal(snapClean.diffScan.summary.total, 0);
  assert.equal(snapClean.lastVerify.exists, false);
  assert.equal(snapClean.lastVerify.stale, false);

  fs.writeFileSync(path.join(dir, 'src/dirty.ts'), 'export const x = eval("2");\n');
  const snapDirty = buildSnapshot(dir, { write: false });
  assert.equal(snapDirty.diffScan.scannedFiles, 1);
  assert.equal(snapDirty.diffScan.summary.bySeverity.CRITICAL >= 1, true);
});

test('brief auditor excludes handoffs/prod.md, records session baseline, and auditor verify does not fail on Prod bugs or overwrite last-verify', () => {
  const dir = makeGitProject();
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/bug.ts'), 'export const bad = eval("1");\n');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/prod.md'), 'SECRET_PROD_NARRATIVE_DO_NOT_LEAK\n');

  // Seed last-verify.json first
  runVerify(dir, { skipTests: true });
  const beforeLastVerify = fs.readFileSync(path.join(dir, '.relay/state/last-verify.json'), 'utf8');

  const brief = buildBrief(dir, 'auditor', { learningsLines: 20 });
  assert.doesNotMatch(brief.text, /SECRET_PROD_NARRATIVE_DO_NOT_LEAK/);
  assert.equal(fs.existsSync(path.join(dir, '.relay/state/session.json')), true);

  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# Critical eval finding\n');
  const verifyRes = runVerify(dir, { role: 'auditor', skipTests: true });
  assert.equal(verifyRes.ok, true);
  assert.equal(verifyRes.exitCode, 0);
  assert.equal(verifyRes.persistedLastVerify, false);
  const afterLastVerify = fs.readFileSync(path.join(dir, '.relay/state/last-verify.json'), 'utf8');
  assert.equal(afterLastVerify, beforeLastVerify);

  // Auditor editing a forbidden file MUST fail role-guard
  fs.writeFileSync(path.join(dir, 'src/bug.ts'), 'export const fixed = 1;\n');
  const violationRes = runVerify(dir, { role: 'auditor', skipTests: true });
  assert.equal(violationRes.ok, false);
  assert.equal(violationRes.exitCode, 1);
  assert.equal(violationRes.persistedLastVerify, false);
});

test('tester verify supports --allow-red-tests when authoring failing regression tests', () => {
  const dir = makeGitProject();
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
    name: 't',
    scripts: { test: 'node -e "process.exit(1)"' },
  }));
  buildBrief(dir, 'tester');
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'tests/repro.test.mjs'), '// red test\n');

  const redFail = runVerify(dir, { role: 'tester' });
  assert.equal(redFail.ok, false);
  assert.equal(redFail.exitCode, 1);
  assert.equal(redFail.persistedLastVerify, true);

  const redAllowed = runVerify(dir, { role: 'tester', allowRedTests: true });
  assert.equal(redAllowed.ok, true);
  assert.equal(redAllowed.exitCode, 0);
  assert.equal(redAllowed.persistedLastVerify, true);
});

test('prod verify gates on CRITICAL scanner hits and strict mode gates on non-critical hits and context over-cap', () => {
  const dir = makeGitProject();
  buildBrief(dir, 'prod');

  // Clean repo passes
  const cleanRes = runVerify(dir, { role: 'prod', skipTests: true });
  assert.equal(cleanRes.ok, true);

  // Add a CRITICAL finding
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/eval.ts'), 'export const v = eval("1");\n');
  const critRes = runVerify(dir, { role: 'prod', skipTests: true });
  assert.equal(critRes.ok, false);
  assert.equal(critRes.gates.scanner.summary.bySeverity.CRITICAL >= 1, true);

  // Replace with clean code, but blow past context.md line cap
  fs.writeFileSync(path.join(dir, 'src/eval.ts'), 'export const v = 1;\n');
  const ctxPath = path.join(dir, '.relay/memory/context.md');
  const existingCtx = fs.readFileSync(ctxPath, 'utf8');
  fs.writeFileSync(ctxPath, existingCtx + '\n' + Array.from({ length: 170 }, (_, i) => `line ${i}`).join('\n'));

  const nonStrict = runVerify(dir, { role: 'prod', skipTests: true });
  assert.equal(nonStrict.ok, true);
  assert.equal(nonStrict.gates.contextLint.overCap, true);

  const strictRes = runVerify(dir, { role: 'prod', skipTests: true, strict: true });
  assert.equal(strictRes.ok, false);
});

test('buildBrief inlines prod handoffs, truncates learnings with pointer, gates local overlay, and runs adapter/companion hooks', () => {
  resetCompanions();
  const dir = makeGitProject({ workflow: 'prototype' });
  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# Audit Verdict\nFix issue A\n');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/tests.md'), '# Test Report\nAdded 2 tests\n');
  fs.writeFileSync(path.join(dir, '.relay/local.md'), 'LOCAL_PRIVATE_PREF_XYZ\n');

  const learningsPath = path.join(dir, '.relay/memory/learnings.md');
  const manyLines = Array.from({ length: 40 }, (_, i) => `- Learning item ${i + 1}`).join('\n');
  fs.writeFileSync(learningsPath, `# Learnings\n\n${manyLines}\n`);

  const hookCalls = { onBrief: 0, onHandoff: 0, handoffRole: null, handoffContent: null };
  registerCompanion({
    id: 'test-companion',
    description: 'Test companion for workflow tests',
    detect: () => true,
    readUserInbox: () => 'USER_INBOX_NOTE_123',
    onBrief: () => {
      hookCalls.onBrief += 1;
    },
    onHandoff: (role, content) => {
      hookCalls.onHandoff += 1;
      hookCalls.handoffRole = role;
      hookCalls.handoffContent = content;
    },
  });

  registerAdapter({
    id: 'test-adapter',
    description: 'Test adapter',
    detect: () => false,
    install: () => ({}),
    formatBrief: (role, text) => `[ADAPTER:${role}]\n${text}`,
  });
  const cfgPath = path.join(dir, '.relay/config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.adapter = 'test-adapter';
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

  try {
    const briefNoLocal = buildBrief(dir, 'prod', { learningsLines: 10 });
    assert.match(briefNoLocal.text, /^\[ADAPTER:prod\]/);
    assert.match(briefNoLocal.text, /Fix issue A/);
    assert.match(briefNoLocal.text, /Added 2 tests/);
    assert.match(briefNoLocal.text, /USER_INBOX_NOTE_123/);
    assert.match(briefNoLocal.text, /\.relay\/memory\/learnings\.md/);
    assert.match(briefNoLocal.text, /Learning item 40/);
    assert.doesNotMatch(briefNoLocal.text, /Learning item 1\b/);
    assert.doesNotMatch(briefNoLocal.text, /LOCAL_PRIVATE_PREF_XYZ/);
    assert.equal(hookCalls.onBrief, 1);

    const briefWithLocal = buildBrief(dir, 'prod', { learningsLines: 10, includeLocal: true });
    assert.match(briefWithLocal.text, /LOCAL_PRIVATE_PREF_XYZ/);

    fs.writeFileSync(path.join(dir, '.relay/handoffs/prod.md'), '# Prod Done\nImplemented feature\n');
    runVerify(dir, { role: 'prod', skipTests: true });
    assert.equal(hookCalls.onHandoff, 1);
    assert.equal(hookCalls.handoffRole, 'prod');
    assert.match(hookCalls.handoffContent, /Implemented feature/);
  } finally {
    resetCompanions();
  }
});

test('buildBrief handles sandbox role via default packSandbox and supports custom override', () => {
  const dir = makeGitProject({ workflow: 'prototype' });
  const defaultBrief = buildBrief(dir, 'sandbox');
  assert.equal(defaultBrief.role, 'sandbox');
  assert.match(defaultBrief.text, /Anti-Slop/i);
  assert.match(defaultBrief.text, /WorkspaceItemSchema/);

  assert.throws(
    () => buildBrief(dir, 'sandbox', { packSandbox: null }),
    /Sandbox packer is not configured/
  );

  const custom = buildBrief(dir, 'sandbox', {
    packSandbox: (root, opts) => ({
      role: 'sandbox',
      text: `SANDBOX_PACKED:${path.basename(root)}:${opts.workflow ?? 'default'}`,
      snapshot: null,
      sessionBaseline: null,
    }),
    workflow: 'prototype',
  });
  assert.equal(custom.role, 'sandbox');
  assert.match(custom.text, /SANDBOX_PACKED:.*:prototype/);
});

test('auditor brief --phase pass2/plan/verify includes audit.md and prod.md while pass1 stays blind', () => {
  const dir = makeGitProject();
  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# Pass 1 Finding: F-01\n');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/prod.md'), '# Prod Reconciliation: Accepted F-01\n');

  const pass1 = buildBrief(dir, 'auditor');
  assert.doesNotMatch(pass1.text, /Prod Reconciliation: Accepted F-01/);

  const pass2 = buildBrief(dir, 'auditor', { phase: 'pass2' });
  assert.match(pass2.text, /Audit Pass 2 — Reconciliation Verification/);
  assert.match(pass2.text, /Pass 1 Finding: F-01/);
  assert.match(pass2.text, /Prod Reconciliation: Accepted F-01/);
});

test('prod --phase reconcile and --phase plan mechanically block source edits in role-guard', () => {
  const dir = makeGitProject();
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const x = 1;\n');

  // Reconcile phase: prod.md + learnings.md allowed, src/app.ts blocked
  const recBrief = buildBrief(dir, 'prod', { phase: 'reconcile' });
  assert.match(recBrief.text, /Active Phase Lock \(`--phase reconcile`\)/);
  fs.writeFileSync(path.join(dir, '.relay/handoffs/prod.md'), '# Reconciled\n');
  assert.equal(runVerify(dir, { role: 'prod', skipTests: true }).ok, true);

  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const x = 2;\n');
  const recFail = runVerify(dir, { role: 'prod', skipTests: true });
  assert.equal(recFail.ok, false);
  assert.equal(recFail.gates.roleGuard.phase, 'reconcile');
  assert.match(recFail.gates.roleGuard.violations[0].reason, /phase "reconcile"/);

  // Plan phase: docs/plans/** allowed, src/app.ts blocked
  buildBrief(dir, 'prod', { phase: 'plan' });
  fs.writeFileSync(path.join(dir, 'docs/plans/fix.md'), '# Plan\n');
  assert.equal(runVerify(dir, { role: 'prod', skipTests: true }).ok, true);

  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const x = 3;\n');
  assert.equal(runVerify(dir, { role: 'prod', skipTests: true }).ok, false);

  // Execute phase: src/app.ts unlocked
  buildBrief(dir, 'prod', { phase: 'execute' });
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const x = 4;\n');
  assert.equal(runVerify(dir, { role: 'prod', skipTests: true }).ok, true);
});
