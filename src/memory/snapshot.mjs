import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  matchesAnyGlob,
  readJsonSafe,
  sha256File,
  sha256Text,
  toPosix,
  writeJson,
} from '../core/fs.mjs';
import { getGitState } from '../core/git.mjs';
import { loadConfig } from '../core/config.mjs';
import { inspectContractSymbols } from '../checks/contract-sync.mjs';
import { scanRepo } from '../checks/scanner.mjs';
import { lintContext } from './context-lint.mjs';

const HANDOFF_NAMES = ['prod', 'audit', 'tests', 'prototype'];

function isStatePath(relPath) {
  const normalized = toPosix(relPath).replace(/^\.\//, '');
  return normalized === '.relay/state' || normalized.startsWith('.relay/state/');
}

export function computeDirtyHash(rootDir, changedFiles) {
  if (!Array.isArray(changedFiles) || changedFiles.length === 0) {
    return sha256Text('');
  }

  const normalized = Array.from(
    new Set(
      changedFiles
        .map((rel) => toPosix(rel).replace(/^\.\//, ''))
        .filter((rel) => rel.length > 0 && !isStatePath(rel))
    )
  ).sort();

  if (normalized.length === 0) {
    return sha256Text('');
  }

  const lines = normalized.map((rel) => {
    const abs = path.join(rootDir, rel);
    const hash = sha256File(abs) ?? 'DELETED';
    return `${rel}:${hash}`;
  });

  return sha256Text(lines.join('\n'));
}

function resolveProjectName(rootDir) {
  const pkgRes = readJsonSafe(path.join(rootDir, 'package.json'));
  if (pkgRes.ok && pkgRes.data && typeof pkgRes.data.name === 'string' && pkgRes.data.name.trim()) {
    return pkgRes.data.name.trim();
  }

  const contextPath = path.join(rootDir, '.relay', 'memory', 'context.md');
  if (fs.existsSync(contextPath)) {
    try {
      const firstLine = fs.readFileSync(contextPath, 'utf8').split(/\r?\n/, 1)[0]?.trim() ?? '';
      const headingMatch = firstLine.match(/^#\s+(.+)$/);
      if (headingMatch && headingMatch[1].trim()) {
        const cleaned = headingMatch[1].trim().replace(/\s*[—–-]\s*Project Context$/i, '').trim();
        if (cleaned) {
          return cleaned;
        }
      }
    } catch {
      // Fall through to directory basename
    }
  }

  return path.basename(path.resolve(rootDir));
}

function inspectHandoffs(rootDir) {
  const handoffs = {};
  for (const name of HANDOFF_NAMES) {
    const relPath = `.relay/handoffs/${name}.md`;
    const absPath = path.join(rootDir, relPath);
    try {
      const stat = fs.statSync(absPath);
      if (stat.isFile()) {
        const content = fs.readFileSync(absPath, 'utf8');
        handoffs[name] = {
          path: relPath,
          exists: true,
          bytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          nonEmpty: content.trim().length > 0,
        };
        continue;
      }
    } catch {
      // Missing or unreadable
    }
    handoffs[name] = {
      path: relPath,
      exists: false,
      bytes: 0,
      updatedAt: null,
      nonEmpty: false,
    };
  }
  return handoffs;
}

export function buildSnapshot(rootDir, opts = { write: true }) {
  const start = performance.now();
  const absRoot = path.resolve(rootDir);
  const { config } = loadConfig(absRoot);

  const gitState = getGitState(absRoot);
  const dirtyHash = computeDirtyHash(absRoot, gitState.changedFiles);
  const git = {
    ...gitState,
    dirtyHash,
  };

  const contractRel = toPosix(config.contractPath);
  const contractInfo = inspectContractSymbols(path.resolve(absRoot, contractRel));
  const contracts = {
    path: contractRel,
    exists: contractInfo.exists,
    sha256: contractInfo.sha256,
    schemas: contractInfo.schemas,
    types: contractInfo.types,
    mirrors: Array.isArray(config.contractMirrors) ? [...config.contractMirrors] : [],
  };

  const changedToScan = gitState.changedFiles.filter(
    (rel) => !matchesAnyGlob(rel, config.ignoreGlobs)
  );
  const diffScan = scanRepo(absRoot, {
    files: changedToScan,
    packIds: config.packs,
    allowlist: config.allowlist,
  });

  const lastVerifyPath = path.join(absRoot, '.relay', 'state', 'last-verify.json');
  const lastVerifyRes = readJsonSafe(lastVerifyPath);
  let lastVerify;
  if (lastVerifyRes.ok && lastVerifyRes.data && typeof lastVerifyRes.data === 'object') {
    const data = lastVerifyRes.data;
    const stale = data.head !== gitState.head || data.dirtyHash !== dirtyHash;
    lastVerify = { exists: true, stale, data };
  } else {
    lastVerify = { exists: false, stale: false, data: null };
  }

  const handoffs = inspectHandoffs(absRoot);
  const contextHealth = lintContext(absRoot, config.contextMaxLines);

  const snapshot = {
    generatedAt: new Date().toISOString(),
    durationMs: Math.max(0, Math.round(performance.now() - start)),
    project: {
      name: resolveProjectName(absRoot),
      rootDir: toPosix(absRoot),
      adapter: config.adapter,
    },
    git,
    contracts,
    diffScan,
    lastVerify,
    handoffs,
    contextHealth,
    activePacks: [...config.packs],
  };

  if (opts?.write !== false) {
    writeJson(path.join(absRoot, '.relay', 'state', 'snapshot.json'), snapshot);
  }

  return snapshot;
}
