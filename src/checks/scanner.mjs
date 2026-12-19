import fs from 'node:fs';
import path from 'node:path';
import { matchesAnyGlob, matchesGlob, toPosix, walkFiles } from '../core/fs.mjs';
import { getPacks } from './pack-registry.mjs';
import { registerBuiltinPacks } from './packs/index.mjs';

const TEST_OR_FIXTURE_DIR_RE =
  /(?:^|\/)(?:__tests__|__mocks__|__fixtures__|tests?|fixtures?|mocks?)\//i;
const TEST_OR_FIXTURE_FILE_RE =
  /(?:^|\/)[^/]+\.(?:test|spec|mock|fixture|stories)\.[^/]+$/i;

const PRESENTER_DIR_RE = /(?:^|\/)(?:components|presenters|views|ui|widgets)\//i;
const PRESENTER_NAME_RE =
  /(?:^|\/)[^/]*(?:Presenter|View)\.(?:tsx|jsx|ts|js|mjs|cjs|vue|svelte)$/i;
const JS_UI_EXT_RE = /\.(?:tsx|jsx|vue|svelte)$/i;
const UI_EXT_RE = /\.(?:tsx|jsx|vue|svelte|css|scss|sass|less)$/i;

const INLINE_LINE_IGNORE_RE = /\/\/\s*relay-ignore\s+([A-Z0-9_-]+)\s*:\s*(\S.*)/g;
const INLINE_BLOCK_IGNORE_RE = /\/\*\s*relay-ignore\s+([A-Z0-9_-]+)\s*:\s*([\s\S]*?)\*\//g;

export function isTestOrFixturePath(relPath) {
  const normalized = toPosix(relPath).replace(/^\.\//, '');
  return TEST_OR_FIXTURE_DIR_RE.test(normalized) || TEST_OR_FIXTURE_FILE_RE.test(normalized);
}

export function isVisualPresenter(relPath) {
  const normalized = toPosix(relPath).replace(/^\.\//, '');
  if (isTestOrFixturePath(normalized)) {
    return false;
  }
  if (PRESENTER_NAME_RE.test(normalized)) {
    return true;
  }
  return PRESENTER_DIR_RE.test(normalized) && JS_UI_EXT_RE.test(normalized);
}

function isUiFilePath(relPath, isPresenter) {
  if (isPresenter) {
    return true;
  }
  const normalized = toPosix(relPath).replace(/^\.\//, '');
  return UI_EXT_RE.test(normalized);
}

function buildLineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function offsetToLineCol(lineStarts, offset) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  const lineIndex = Math.max(0, hi);
  return {
    line: lineIndex + 1,
    column: offset - lineStarts[lineIndex] + 1,
  };
}

function lineHasIgnoreForRule(lineText, ruleId) {
  if (!lineText) {
    return false;
  }

  INLINE_LINE_IGNORE_RE.lastIndex = 0;
  let m;
  while ((m = INLINE_LINE_IGNORE_RE.exec(lineText)) !== null) {
    if (m[1] === ruleId && m[2].trim().length > 0) {
      return true;
    }
  }

  INLINE_BLOCK_IGNORE_RE.lastIndex = 0;
  while ((m = INLINE_BLOCK_IGNORE_RE.exec(lineText)) !== null) {
    if (m[1] === ruleId && m[2].trim().length > 0) {
      return true;
    }
  }

  return false;
}

function isInlineSuppressed(lines, line, ruleId) {
  return (
    lineHasIgnoreForRule(lines[line - 1], ruleId) ||
    lineHasIgnoreForRule(lines[line - 2], ruleId)
  );
}

function isAllowlisted(relPath, ruleId, allowlist) {
  if (!Array.isArray(allowlist) || allowlist.length === 0) {
    return false;
  }
  for (const entry of allowlist) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const targetRule = entry.ruleId;
    const targetPath = entry.path ?? entry.glob;
    if (!targetRule || !targetPath) {
      continue;
    }
    if ((targetRule === '*' || targetRule === ruleId) && matchesGlob(relPath, targetPath)) {
      return true;
    }
  }
  return false;
}

function packAppliesToFile(pack, relPath) {
  if (!Array.isArray(pack.languages) || pack.languages.length === 0) {
    return true;
  }
  if (pack.languages.includes('*')) {
    return true;
  }
  const ext = path.extname(relPath).toLowerCase().replace(/^\./, '');
  if (!ext) {
    return true;
  }
  return pack.languages.some((lang) => lang.toLowerCase().replace(/^\./, '') === ext);
}

function runRuleRegex(normalized, regex) {
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const re = new RegExp(regex.source, flags);
  const hits = [];
  let m;
  while ((m = re.exec(normalized)) !== null) {
    hits.push({ index: m.index, text: m[0] });
    if (m[0].length === 0) {
      re.lastIndex += 1;
    }
  }
  return hits;
}

function buildSnippet(lines, line) {
  const raw = lines[line - 1] ?? '';
  const trimmed = raw.trim();
  return trimmed.length > 160 ? `${trimmed.slice(0, 157)}...` : trimmed;
}

export function scanContent(relPath, content, opts = {}) {
  const normalizedPath = toPosix(relPath).replace(/^\.\//, '');
  const normalized = String(content).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const lineStarts = buildLineStarts(normalized);

  const isTestOrFixture = isTestOrFixturePath(normalizedPath);
  const forcePresenter = Boolean(opts.forcePresenter);
  const isPresenter = forcePresenter || isVisualPresenter(normalizedPath);
  const isUiFile = isUiFilePath(normalizedPath, isPresenter);

  const ctx = {
    relPath: normalizedPath,
    isPresenter,
    isTestOrFixture,
    isUiFile,
    forcePresenter,
    lines,
  };

  const packs = Array.isArray(opts.packs) ? opts.packs : [];
  const allowlist = opts.allowlist ?? [];
  const findings = [];
  const seenKeys = new Set();

  for (const pack of packs) {
    if (!pack || !Array.isArray(pack.rules)) {
      continue;
    }
    if (!packAppliesToFile(pack, normalizedPath)) {
      continue;
    }

    for (const rule of pack.rules) {
      let rawHits = [];
      if (typeof rule.match === 'function') {
        rawHits = rule.match(normalized, ctx) ?? [];
      } else if (rule.regex instanceof RegExp) {
        rawHits = runRuleRegex(normalized, rule.regex);
      }

      for (const rawHit of rawHits) {
        let line;
        let column;
        if (typeof rawHit === 'number') {
          ({ line, column } = offsetToLineCol(lineStarts, rawHit));
        } else if (rawHit && typeof rawHit.line === 'number' && typeof rawHit.column === 'number') {
          line = rawHit.line;
          column = rawHit.column;
        } else if (rawHit && typeof rawHit.index === 'number') {
          ({ line, column } = offsetToLineCol(lineStarts, rawHit.index));
        } else {
          continue;
        }

        if (isInlineSuppressed(lines, line, rule.id)) {
          continue;
        }
        if (isAllowlisted(normalizedPath, rule.id, allowlist)) {
          continue;
        }

        const dedupeKey = `${rule.id}:${normalizedPath}:${line}:${column}`;
        if (seenKeys.has(dedupeKey)) {
          continue;
        }
        seenKeys.add(dedupeKey);

        findings.push({
          ruleId: rule.id,
          packId: pack.id,
          severity: rule.severity,
          description: rule.description,
          file: normalizedPath,
          line,
          column,
          snippet:
            rawHit && typeof rawHit.snippet === 'string'
              ? rawHit.snippet
              : buildSnippet(lines, line),
        });
      }
    }
  }

  return findings;
}

export function scanRepo(rootDir, opts = {}) {
  registerBuiltinPacks();

  const packIds = Array.isArray(opts.packIds) && opts.packIds.length > 0 ? opts.packIds : ['core'];
  const packs = getPacks(packIds);

  const extensions = new Set();
  let scanAllExts = false;
  for (const pack of packs) {
    if (!Array.isArray(pack.languages) || pack.languages.length === 0 || pack.languages.includes('*')) {
      scanAllExts = true;
      break;
    }
    for (const lang of pack.languages) {
      extensions.add(lang.toLowerCase().replace(/^\./, ''));
    }
  }

  let relFiles;
  if (Array.isArray(opts.files)) {
    const ignoreGlobs = Array.isArray(opts.ignoreGlobs) ? opts.ignoreGlobs : [];
    const seen = new Set();
    relFiles = [];
    for (const f of opts.files) {
      const abs = path.isAbsolute(f) ? f : path.join(rootDir, f);
      const rel = toPosix(path.relative(rootDir, abs)).replace(/^\.\//, '');
      if (seen.has(rel)) {
        continue;
      }
      seen.add(rel);
      if (ignoreGlobs.length > 0 && matchesAnyGlob(rel, ignoreGlobs)) {
        continue;
      }
      relFiles.push(rel);
    }
    relFiles.sort();
  } else {
    relFiles = walkFiles(rootDir, {
      ignoreGlobs: opts.ignoreGlobs,
      extensions: scanAllExts ? undefined : Array.from(extensions),
    });
  }

  const findings = [];
  let scannedFiles = 0;

  for (const relFile of relFiles) {
    const absPath = path.join(rootDir, relFile);
    let content;
    try {
      const stat = fs.statSync(absPath);
      if (!stat.isFile()) {
        continue;
      }
      content = fs.readFileSync(absPath, 'utf8');
    } catch {
      continue;
    }
    scannedFiles += 1;
    const fileFindings = scanContent(relFile, content, {
      packs,
      allowlist: opts.allowlist,
      forcePresenter: opts.forcePresenter,
    });
    findings.push(...fileFindings);
  }

  const bySeverity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  const byPack = {};
  for (const finding of findings) {
    if (Object.prototype.hasOwnProperty.call(bySeverity, finding.severity)) {
      bySeverity[finding.severity] += 1;
    } else {
      bySeverity[finding.severity] = (bySeverity[finding.severity] ?? 0) + 1;
    }
    byPack[finding.packId] = (byPack[finding.packId] ?? 0) + 1;
  }

  return {
    scannedFiles,
    findings,
    summary: {
      total: findings.length,
      bySeverity,
      byPack,
    },
  };
}
