import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  toPosix,
  sha256Text,
  sha256File,
  matchesGlob,
  matchesAnyGlob,
  walkFiles,
  ensureDir,
  readJsonSafe,
  writeJson,
} from '../src/core/fs.mjs';
import { getGitState } from '../src/core/git.mjs';
import { loadConfig, DEFAULT_CONFIG } from '../src/core/config.mjs';
import { copyToClipboard } from '../src/core/clipboard.mjs';

test('toPosix normalizes backslashes and matchesGlob handles *, **, and ?', () => {
  assert.equal(toPosix('src\\ui\\Button.tsx'), 'src/ui/Button.tsx');
  assert.equal(matchesGlob('tests/unit/a.test.mjs', 'tests/**'), true);
  assert.equal(matchesGlob('src/foo/bar.test.ts', '**/*.test.*'), true);
  assert.equal(matchesGlob('bar.test.ts', '**/*.test.*'), true);
  assert.equal(matchesGlob('src/app.ts', 'tests/**'), false);
  assert.equal(matchesGlob('.relay/handoffs/audit.md', '.relay/handoffs/audit.md'), true);
  assert.equal(matchesGlob('src/a1.ts', 'src/a?.ts'), true);
  assert.equal(matchesGlob('src/a12.ts', 'src/a?.ts'), false);
  assert.equal(matchesAnyGlob('src/app.ts', ['tests/**', 'src/*.ts']), true);
  assert.equal(matchesAnyGlob('src/app.ts', ['tests/**', 'docs/**']), false);
});

test('getGitState degrades cleanly in non-git dir and unborn HEAD git repo', () => {
  const nonGit = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-nongit-'));
  try {
    const nonGitState = getGitState(nonGit);
    assert.equal(nonGitState.isGitRepo, false);
    assert.equal(nonGitState.hasCommits, false);
    assert.equal(nonGitState.branch, null);
    assert.equal(nonGitState.head, null);
    assert.deepEqual(nonGitState.changedFiles, []);
  } finally {
    fs.rmSync(nonGit, { recursive: true, force: true });
  }

  const unborn = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-unborn-'));
  try {
    execFileSync('git', ['init'], { cwd: unborn, stdio: 'ignore' });
    fs.writeFileSync(path.join(unborn, 'index.js'), 'export const x = 1;\n');
    const unbornState = getGitState(unborn);
    assert.equal(unbornState.isGitRepo, true);
    assert.equal(unbornState.hasCommits, false);
    assert.equal(unbornState.head, null);
    assert.deepEqual(unbornState.untracked, ['index.js']);
    assert.deepEqual(unbornState.changedFiles, ['index.js']);
  } finally {
    fs.rmSync(unborn, { recursive: true, force: true });
  }
});

test('getGitState reports branch, head, staged, modified, untracked, and deleted files', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-git-'));
  try {
    execFileSync('git', ['init', '-b', 'main'], { cwd: repo, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repo, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: repo, stdio: 'ignore' });

    fs.writeFileSync(path.join(repo, 'keep.js'), 'export const a = 1;\n');
    fs.writeFileSync(path.join(repo, 'remove.js'), 'export const b = 2;\n');
    execFileSync('git', ['add', '.'], { cwd: repo, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: repo, stdio: 'ignore' });

    fs.writeFileSync(path.join(repo, 'staged.js'), 'export const c = 3;\n');
    execFileSync('git', ['add', 'staged.js'], { cwd: repo, stdio: 'ignore' });
    fs.writeFileSync(path.join(repo, 'keep.js'), 'export const a = 2;\n');
    fs.rmSync(path.join(repo, 'remove.js'));
    fs.writeFileSync(path.join(repo, 'untracked.js'), 'export const d = 4;\n');

    const state = getGitState(repo);
    assert.equal(state.isGitRepo, true);
    assert.equal(state.hasCommits, true);
    assert.equal(state.branch, 'main');
    assert.equal(typeof state.head, 'string');
    assert.equal(state.head.length >= 7, true);
    assert.deepEqual(state.staged, ['staged.js']);
    assert.deepEqual(state.modified, ['keep.js']);
    assert.deepEqual(state.deleted, ['remove.js']);
    assert.deepEqual(state.untracked, ['untracked.js']);
    assert.deepEqual(state.changedFiles, ['keep.js', 'remove.js', 'staged.js', 'untracked.js']);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});

test('loadConfig merges defaults and surfaces malformed JSON warning without crashing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-cfg-'));
  try {
    const def = loadConfig(dir);
    assert.equal(def.exists, false);
    assert.equal(def.config.contextMaxLines, DEFAULT_CONFIG.contextMaxLines);
    assert.deepEqual(def.config.packs, ['core']);

    fs.mkdirSync(path.join(dir, '.relay'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.relay/config.json'), '{ bad json');
    const bad = loadConfig(dir);
    assert.equal(bad.exists, true);
    assert.equal(bad.warnings.length > 0, true);
    assert.equal(bad.config.contextMaxLines, 150);

    writeJson(path.join(dir, '.relay/config.json'), {
      packs: ['react', 'core', 'react'],
      contextMaxLines: 200,
    });
    const custom = loadConfig(dir);
    assert.equal(custom.exists, true);
    assert.deepEqual(custom.warnings, []);
    assert.equal(custom.config.contextMaxLines, 200);
    assert.equal(custom.config.learningsBriefLines, DEFAULT_CONFIG.learningsBriefLines);
    assert.deepEqual(custom.config.packs, ['core', 'react']);

    // Prototype-key guard prevents __proto__ / constructor / prototype pollution
    fs.writeFileSync(
      path.join(dir, '.relay/config.json'),
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"contextMaxLines":120}'
    );
    const safeCfg = loadConfig(dir);
    assert.equal(safeCfg.config.contextMaxLines, 120);
    assert.equal(({}).polluted, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(safeCfg.config, '__proto__'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(safeCfg.config, 'constructor'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('walkFiles respects ignoreDirs, ignoreGlobs, extensions, and hashing/json helpers work', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-walk-'));
  try {
    ensureDir(path.join(dir, 'src'));
    ensureDir(path.join(dir, 'node_modules/pkg'));
    fs.writeFileSync(path.join(dir, 'src/a.ts'), 'export const a = 1;');
    fs.writeFileSync(path.join(dir, 'src/a.txt'), 'skip');
    fs.writeFileSync(path.join(dir, 'src/skip.test.ts'), 'skip');
    fs.writeFileSync(path.join(dir, 'node_modules/pkg/b.ts'), 'skip');

    const files = walkFiles(dir, { extensions: ['.ts'], ignoreGlobs: ['**/*.test.ts'] });
    assert.deepEqual(files, ['src/a.ts']);
    assert.equal(sha256File(path.join(dir, 'src/a.ts')).length, 64);
    assert.equal(sha256File(path.join(dir, 'src/a.ts')), sha256Text('export const a = 1;'));
    assert.equal(sha256File(path.join(dir, 'src/missing.ts')), null);

    const missingJson = readJsonSafe(path.join(dir, 'missing.json'));
    assert.equal(missingJson.ok, false);
    assert.equal(missingJson.missing, true);

    const jsonPath = path.join(dir, 'nested/data.json');
    writeJson(jsonPath, { hello: 'world' });
    const loaded = readJsonSafe(jsonPath);
    assert.deepEqual(loaded, { ok: true, data: { hello: 'world' } });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('copyToClipboard probes tools and returns structured results without touching host clipboard', () => {
  const calls = [];
  const okRes = copyToClipboard('relay clipboard test', {
    exec(cmd, args, opts) {
      calls.push({ cmd, args, input: opts.input });
      if (cmd === 'wl-copy') {
        const err = new Error('not found');
        err.code = 'ENOENT';
        throw err;
      }
    },
  });
  assert.deepEqual(okRes, { ok: true, tool: 'xclip' });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].cmd, 'xclip');
  assert.deepEqual(calls[1].args, ['-selection', 'clipboard']);
  assert.equal(calls[1].input, 'relay clipboard test');

  const failRes = copyToClipboard('relay clipboard test', {
    exec() {
      const err = new Error('missing');
      err.code = 'ENOENT';
      throw err;
    },
  });
  assert.equal(failRes.ok, false);
  assert.equal(typeof failRes.error, 'string');
  assert.match(failRes.error, /No clipboard utility available/);
});
