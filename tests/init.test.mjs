import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initRepo, patchDelimitedBlock } from '../src/memory/init.mjs';
import { lintContext } from '../src/memory/context-lint.mjs';
import { loadLocalOverlay } from '../src/memory/local-overlay.mjs';
import { walkFiles } from '../src/core/fs.mjs';
import { DEFAULT_ROLES } from '../src/checks/role-guard.mjs';

test('patchDelimitedBlock appends, replaces idempotently, and preserves CRLF', () => {
  const crlfDoc = '# Existing Header\r\nLine two.\r\n';
  const patched1 = patchDelimitedBlock(crlfDoc, 'Relay line A\nRelay line B');
  assert.match(patched1, /\r\n<!-- relay:start -->\r\nRelay line A\r\nRelay line B\r\n<!-- relay:end -->\r\n$/);
  assert.match(patched1, /# Existing Header\r\nLine two\./);

  const patched2 = patchDelimitedBlock(patched1, 'Relay line C');
  assert.equal(patched2.match(/<!-- relay:start -->/g).length, 1);
  assert.equal(patched2.match(/<!-- relay:end -->/g).length, 1);
  assert.match(patched2, /Relay line C/);
  assert.doesNotMatch(patched2, /Relay line A/);

  const fresh = patchDelimitedBlock('', 'Fresh content\n');
  assert.equal(fresh, '<!-- relay:start -->\nFresh content\n<!-- relay:end -->\n');
});

test('initRepo preserves existing AGENTS.md, .gitignore, and legacy .localactive/ and is idempotent on CRLF', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-init-'));
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# My Custom Rules\r\nKeep this intact.\r\n');
  fs.writeFileSync(path.join(dir, '.gitignore'), 'dist/\r\n');
  fs.mkdirSync(path.join(dir, '.localactive'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.localactive/roles.yaml'), 'legacy: true\n');

  const res1 = initRepo(dir, { workflow: 'prototype', packs: ['core', 'ui-presenter'], name: 'DemoApp' });
  assert.equal(res1.targetDir, path.resolve(dir));
  assert.ok(Array.isArray(res1.created) && res1.created.length > 0);
  assert.ok(Array.isArray(res1.updated) && res1.updated.includes('AGENTS.md'));

  const agents1 = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
  assert.match(agents1, /# My Custom Rules/);
  assert.match(agents1, /<!-- relay:start -->/);
  assert.match(agents1, /<!-- relay:end -->/);
  assert.equal(fs.existsSync(path.join(dir, '.relay/memory/design.md')), true);
  assert.equal(fs.existsSync(path.join(dir, '.localactive/roles.yaml')), true);
  assert.equal(fs.existsSync(path.join(dir, '.relay/handoffs/prod.md')), true);
  assert.equal(fs.existsSync(path.join(dir, '.relay/handoffs/audit.md')), true);
  assert.equal(fs.existsSync(path.join(dir, '.relay/handoffs/tests.md')), true);
  assert.equal(fs.existsSync(path.join(dir, '.relay/handoffs/prototype.md')), true);

  // Re-run init idempotently
  const res2 = initRepo(dir, { workflow: 'prototype', packs: ['core', 'ui-presenter'], name: 'DemoApp' });
  assert.ok(res2.skipped.includes('.relay/memory/context.md'));
  const agents2 = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
  assert.equal(agents2.match(/<!-- relay:start -->/g).length, 1);
  const gitignore = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8');
  assert.equal(gitignore.match(/\.relay\/state\//g).length, 1);
  assert.equal(gitignore.match(/\.relay\/handoffs\//g).length, 1);
  assert.equal(gitignore.match(/\.relay\/local\.md/g).length, 1);
  assert.match(gitignore, /^dist\/\r\n/);
});

test('initRepo auto-selects packs by workflow and skips design.md for greenfield core', () => {
  const protoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-proto-'));
  initRepo(protoDir, { workflow: 'prototype', name: 'ProtoApp' });
  const protoCfg = JSON.parse(fs.readFileSync(path.join(protoDir, '.relay/config.json'), 'utf8'));
  assert.deepEqual(protoCfg.packs, ['core', 'ui-presenter', 'web-prototype']);
  assert.equal(fs.existsSync(path.join(protoDir, '.relay/memory/design.md')), true);

  const greenDir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-green-'));
  initRepo(greenDir, { workflow: 'greenfield', name: 'GreenApp' });
  const greenCfg = JSON.parse(fs.readFileSync(path.join(greenDir, '.relay/config.json'), 'utf8'));
  assert.deepEqual(greenCfg.packs, ['core']);
  assert.equal(fs.existsSync(path.join(greenDir, '.relay/memory/design.md')), false);
});

test('lintContext enforces existence, required sections, and 150-line cap', () => {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-lint-empty-'));
  const missing = lintContext(emptyDir, 150);
  assert.equal(missing.exists, false);
  assert.equal(missing.ok, false);
  assert.equal(missing.missingSections.length, 5);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-lint-'));
  initRepo(dir, { workflow: 'greenfield' });
  const initial = lintContext(dir, 150);
  assert.equal(initial.exists, true);
  assert.equal(initial.overCap, false);
  assert.deepEqual(initial.missingSections, []);
  assert.equal(initial.ok, true);

  fs.appendFileSync(path.join(dir, '.relay/memory/context.md'), '\n'.repeat(160));
  const over = lintContext(dir, 150);
  assert.equal(over.overCap, true);
  assert.equal(over.ok, false);

  fs.writeFileSync(path.join(dir, '.relay/memory/context.md'), '## Goal\nOnly goal.\n');
  const partial = lintContext(dir, 150);
  assert.equal(partial.overCap, false);
  assert.equal(partial.ok, false);
  assert.ok(partial.missingSections.includes('## Stack'));
  assert.ok(partial.missingSections.includes('## Current Focus'));
});

test('loadLocalOverlay merges project and user gitignored overlays', () => {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-ov-empty-'));
  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-home-empty-'));
  const none = loadLocalOverlay(emptyDir, emptyHome);
  assert.deepEqual(none.sources, []);
  assert.equal(none.content, '');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-ov-'));
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-home-'));
  fs.mkdirSync(path.join(dir, '.relay'), { recursive: true });
  fs.mkdirSync(path.join(fakeHome, '.config/relay'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.relay/local.md'), 'Project local note\n');
  fs.writeFileSync(path.join(fakeHome, '.config/relay/local.md'), 'User global note\n');
  const overlay = loadLocalOverlay(dir, fakeHome);
  assert.equal(overlay.sources.length, 2);
  assert.match(overlay.content, /Project local note/);
  assert.match(overlay.content, /User global note/);
});

test('templates contain zero personal paths or [cite:] artifacts and meet spec contracts', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const tplRoot = path.resolve(__dirname, '../templates');
  const files = walkFiles(tplRoot);
  assert.equal(files.length >= 11, true);
  for (const rel of files) {
    const text = fs.readFileSync(path.join(tplRoot, rel), 'utf8');
    assert.doesNotMatch(text, /\[cite:|Project Odin|Mercor|C:\\Users\\mbula/i, `Hygiene fail in ${rel}`);
  }

  const agentsLines = fs.readFileSync(path.join(tplRoot, 'AGENTS.md'), 'utf8').trimEnd().split(/\r?\n/).length;
  assert.ok(agentsLines >= 25 && agentsLines <= 40, `Expected AGENTS.md ~30-35 lines, got ${agentsLines}`);

  const design = fs.readFileSync(path.join(tplRoot, 'design.md'), 'utf8');
  assert.match(design, /Anti-Slop/);
  assert.match(design, /AI-impeccable/);

  const shapes = fs.readFileSync(path.join(tplRoot, 'data_shapes.ts'), 'utf8');
  assert.match(shapes, /export const WorkspaceItemSchema/);
  assert.match(shapes, /export type WorkspaceItem/);
  assert.match(shapes, /export const AppNotificationSchema/);
  assert.match(shapes, /export const ApiErrorPayloadSchema/);
  assert.match(shapes, /export const MutationResponseSchema/);

  const rolesTpl = JSON.parse(fs.readFileSync(path.join(tplRoot, 'roles.json'), 'utf8'));
  assert.deepEqual(rolesTpl, DEFAULT_ROLES);
});

test('initRepo scaffolds docs/backlog.md and docs/plans/, and --slim skips AGENTS.md and .relay/roles/', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-slim-'));
  try {
    initRepo(dir, { workflow: 'greenfield', name: 'SlimApp', slim: true });
    assert.equal(fs.existsSync(path.join(dir, 'docs/backlog.md')), true);
    assert.equal(fs.existsSync(path.join(dir, 'docs/plans')), true);
    assert.match(fs.readFileSync(path.join(dir, 'docs/backlog.md'), 'utf8'), /# SlimApp — Backlog/);
    assert.equal(fs.existsSync(path.join(dir, 'AGENTS.md')), false);
    assert.equal(fs.existsSync(path.join(dir, '.relay/roles')), false);
    assert.equal(fs.existsSync(path.join(dir, '.relay/memory/context.md')), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
