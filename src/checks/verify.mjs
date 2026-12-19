import fs from 'node:fs';
import path from 'node:path';
import { matchesAnyGlob, writeJson } from '../core/fs.mjs';
import { getGitState } from '../core/git.mjs';
import { loadConfig } from '../core/config.mjs';
import { computeDirtyHash } from '../memory/snapshot.mjs';
import { lintContext } from '../memory/context-lint.mjs';
import { checkRoleGuard } from './role-guard.mjs';
import { checkContractSync } from './contract-sync.mjs';
import { scanRepo } from './scanner.mjs';
import { runTests } from './test-runner.mjs';
import { detectCompanions } from '../companions/registry.mjs';

const ROLE_TO_HANDOFF = Object.freeze({
  prod: 'prod',
  auditor: 'audit',
  tester: 'tests',
  sandbox: 'prototype',
});

function resolveRoleHandoffPath(rootDir, role) {
  const handoffsDir = path.join(rootDir, '.relay', 'handoffs');
  const mapped = ROLE_TO_HANDOFF[role];
  const candidates = mapped && mapped !== role ? [`${mapped}.md`, `${role}.md`] : [`${role}.md`];

  for (const filename of candidates) {
    const absPath = path.join(handoffsDir, filename);
    if (fs.existsSync(absPath)) {
      return absPath;
    }
  }
  return null;
}

export function runVerify(rootDir, opts = {}) {
  const absRoot = path.resolve(rootDir);
  const { config } = loadConfig(absRoot);
  const gitState = getGitState(absRoot);
  const dirtyHash = computeDirtyHash(absRoot, gitState.changedFiles);
  const timestamp = new Date().toISOString();
  const role = opts.role ?? null;
  const strict = Boolean(opts.strict);
  const skipTests = Boolean(opts.skipTests);
  const allowRedTests = Boolean(opts.allowRedTests);

  const roleGuard = role
    ? checkRoleGuard(absRoot, role)
    : { status: 'skipped', role: null, mode: null, checkedFiles: [], violations: [] };

  const contractSync = checkContractSync(absRoot, config);

  let scanRes;
  if (opts.diff) {
    const diffFiles = gitState.changedFiles.filter(
      (rel) => !matchesAnyGlob(rel, config.ignoreGlobs)
    );
    scanRes = scanRepo(absRoot, {
      files: diffFiles,
      packIds: config.packs,
      allowlist: config.allowlist,
    });
  } else {
    scanRes = scanRepo(absRoot, {
      packIds: config.packs,
      ignoreGlobs: config.ignoreGlobs,
      allowlist: config.allowlist,
    });
  }

  const criticalCount = scanRes.summary.bySeverity.CRITICAL ?? 0;
  const scannerStatus =
    criticalCount > 0 || (strict && scanRes.summary.total > 0) ? 'fail' : 'pass';
  const scanner = {
    status: scannerStatus,
    ...scanRes,
  };

  const tests = skipTests
    ? { status: 'skipped', runs: [], skippedByOption: true }
    : runTests(absRoot, config);

  const contextLint = lintContext(absRoot, config.contextMaxLines);

  let ok;
  let persistedLastVerify;

  if (role === 'auditor') {
    ok = roleGuard.status === 'pass';
    persistedLastVerify = false;
  } else if (role === 'tester') {
    const roleOk = roleGuard.status === 'pass';
    const contractOk = contractSync.status !== 'fail';
    const testsOk = skipTests || allowRedTests || tests.status !== 'fail';
    ok = roleOk && contractOk && testsOk;
    persistedLastVerify = true;
  } else {
    const roleOk = role ? roleGuard.status === 'pass' : true;
    const contractOk = contractSync.status !== 'fail';
    const testsOk = skipTests ? true : tests.status !== 'fail';
    const scannerOk = strict ? scanRes.summary.total === 0 : criticalCount === 0;
    const contextOk = strict ? !contextLint.overCap : true;
    ok = roleOk && contractOk && testsOk && scannerOk && contextOk;
    persistedLastVerify = true;
  }

  const exitCode = ok ? 0 : 1;
  const gates = {
    roleGuard,
    contractSync,
    scanner,
    tests,
    contextLint,
  };

  if (persistedLastVerify) {
    writeJson(path.join(absRoot, '.relay', 'state', 'last-verify.json'), {
      timestamp,
      head: gitState.head,
      dirtyHash,
      role,
      ok,
      gates,
    });
  }

  const result = {
    ok,
    exitCode,
    role,
    timestamp,
    head: gitState.head,
    dirtyHash,
    gates,
    persistedLastVerify,
  };

  if (role) {
    const handoffPath = resolveRoleHandoffPath(absRoot, role);
    if (handoffPath) {
      let content = '';
      try {
        content = fs.readFileSync(handoffPath, 'utf8');
      } catch {
        content = '';
      }
      const companions = detectCompanions(absRoot);
      for (const companion of companions) {
        if (typeof companion.onHandoff === 'function') {
          try {
            companion.onHandoff(role, content, {
              rootDir: absRoot,
              handoffPath,
              verifyResult: result,
            });
          } catch {
            // Companion hook failures must not break verify
          }
        }
      }
    }
  }

  return result;
}
