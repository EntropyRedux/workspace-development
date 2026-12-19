import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_IGNORE_DIRS = [
  '.git',
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.next',
  '.nuxt',
  '.cache',
  '.worktrees',
  '.superpowers',
];

export function toPosix(filePath) {
  return String(filePath).replace(/\\/g, '/');
}

export function sha256Text(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

export function sha256File(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex');
  } catch {
    return null;
  }
}

function globToRegExp(pattern) {
  const normalized = toPosix(pattern).replace(/^\.\//, '');
  let regexStr = '^';
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];

    if (ch === '*') {
      if (normalized[i + 1] === '*') {
        if (normalized[i + 2] === '/') {
          regexStr += '(?:.*/)?';
          i += 3;
          continue;
        }
        regexStr += '.*';
        i += 2;
        continue;
      }
      regexStr += '[^/]*';
      i += 1;
      continue;
    }

    if (ch === '?') {
      regexStr += '[^/]';
      i += 1;
      continue;
    }

    if (/[.+^${}()|[\]\\]/.test(ch)) {
      regexStr += '\\' + ch;
    } else {
      regexStr += ch;
    }
    i += 1;
  }

  regexStr += '$';
  return new RegExp(regexStr);
}

export function matchesGlob(relPath, pattern) {
  const normalizedPath = toPosix(relPath).replace(/^\.\//, '');
  return globToRegExp(pattern).test(normalizedPath);
}

export function matchesAnyGlob(relPath, patterns) {
  if (!Array.isArray(patterns) || patterns.length === 0) {
    return false;
  }
  const normalizedPath = toPosix(relPath).replace(/^\.\//, '');
  return patterns.some((pattern) => globToRegExp(pattern).test(normalizedPath));
}

export function walkFiles(rootDir, opts = {}) {
  const ignoreDirSet = new Set(opts.ignoreDirs ?? DEFAULT_IGNORE_DIRS);
  const ignoreGlobs = Array.isArray(opts.ignoreGlobs) ? opts.ignoreGlobs : [];
  const extSet =
    Array.isArray(opts.extensions) && opts.extensions.length > 0
      ? new Set(
          opts.extensions.map((ext) => {
            const lower = ext.toLowerCase();
            return lower.startsWith('.') ? lower : `.${lower}`;
          })
        )
      : null;

  const results = [];

  function visit(currentDir, relPrefix) {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const name = entry.name;
      const relPath = relPrefix ? `${relPrefix}/${name}` : name;

      if (entry.isDirectory()) {
        if (ignoreDirSet.has(name)) {
          continue;
        }
        if (matchesAnyGlob(relPath, ignoreGlobs) || matchesAnyGlob(`${relPath}/`, ignoreGlobs)) {
          continue;
        }
        visit(path.join(currentDir, name), relPath);
      } else if (entry.isFile()) {
        if (matchesAnyGlob(relPath, ignoreGlobs)) {
          continue;
        }
        if (extSet) {
          const ext = path.extname(name).toLowerCase();
          if (!extSet.has(ext)) {
            continue;
          }
        }
        results.push(relPath);
      }
    }
  }

  visit(rootDir, '');
  results.sort();
  return results;
}

export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function readJsonSafe(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);
    return { ok: true, data };
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return { ok: false, error: err.message, missing: true };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function writeJson(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}
