import { execFileSync } from 'node:child_process';
import { toPosix } from './fs.mjs';

function runGit(rootDir, args) {
  return execFileSync('git', args, {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
}

function unquoteGitPath(rawPath) {
  let cleaned = rawPath;
  const renameIdx = cleaned.indexOf(' -> ');
  if (renameIdx !== -1) {
    cleaned = cleaned.slice(renameIdx + 4);
  }
  if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
    cleaned = cleaned.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return toPosix(cleaned);
}

export function getGitState(rootDir) {
  const empty = {
    isGitRepo: false,
    hasCommits: false,
    branch: null,
    head: null,
    staged: [],
    modified: [],
    untracked: [],
    deleted: [],
    changedFiles: [],
  };

  try {
    const inside = runGit(rootDir, ['rev-parse', '--is-inside-work-tree']).trim();
    if (inside !== 'true') {
      return empty;
    }
  } catch {
    return empty;
  }

  let hasCommits = false;
  let head = null;
  try {
    const shortHead = runGit(rootDir, ['rev-parse', '--short', 'HEAD']).trim();
    if (shortHead) {
      hasCommits = true;
      head = shortHead;
    }
  } catch {
    hasCommits = false;
    head = null;
  }

  let branch = null;
  try {
    const sym = runGit(rootDir, ['symbolic-ref', '--short', 'HEAD']).trim();
    if (sym) {
      branch = sym;
    }
  } catch {
    branch = null;
  }

  const stagedSet = new Set();
  const modifiedSet = new Set();
  const untrackedSet = new Set();
  const deletedSet = new Set();
  const changedSet = new Set();

  try {
    const rawStatus = runGit(rootDir, ['-c', 'core.quotepath=false', 'status', '--porcelain=v1', '-uall']);
    const lines = rawStatus.split(/\r?\n/);

    for (const line of lines) {
      if (!line || line.length < 4) {
        continue;
      }
      const x = line[0];
      const y = line[1];
      const filePath = unquoteGitPath(line.slice(3));

      if (x === '?' && y === '?') {
        untrackedSet.add(filePath);
        changedSet.add(filePath);
        continue;
      }

      if (x === '!' && y === '!') {
        continue;
      }

      if (x === 'D' || y === 'D') {
        deletedSet.add(filePath);
      }

      if (x !== ' ' && x !== '?') {
        stagedSet.add(filePath);
      }

      if (y !== ' ' && y !== '?' && y !== 'D') {
        modifiedSet.add(filePath);
      }

      changedSet.add(filePath);
    }
  } catch {
    // Degrade cleanly if status fails
  }

  return {
    isGitRepo: true,
    hasCommits,
    branch,
    head,
    staged: [...stagedSet].sort(),
    modified: [...modifiedSet].sort(),
    untracked: [...untrackedSet].sort(),
    deleted: [...deletedSet].sort(),
    changedFiles: [...changedSet].sort(),
  };
}
