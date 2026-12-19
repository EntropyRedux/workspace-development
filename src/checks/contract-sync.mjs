import fs from 'node:fs';
import path from 'node:path';
import { matchesAnyGlob, sha256File, toPosix, walkFiles } from '../core/fs.mjs';
import { DEFAULT_CONFIG } from '../core/config.mjs';

const CODE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

const EXPORT_SCHEMA_RE = /^\s*export\s+(?:declare\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*Schema)\b/;
const EXPORT_TYPE_RE = /^\s*export\s+(?:declare\s+)?(?:type|interface|enum|class)\s+([A-Za-z_$][\w$]*)\b/;

const DECL_TYPE_RE = /^\s*(?:export\s+)?(?:declare\s+)?(?:type|interface|enum|class)\s+([A-Za-z_$][\w$]*)\b/;
const DECL_VALUE_RE = /^\s*(?:export\s+)?(?:declare\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=/;

function isCommentLine(trimmed) {
  return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*');
}

export function inspectContractSymbols(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return { exists: false, sha256: null, schemas: [], types: [] };
  }

  let content;
  try {
    content = fs.readFileSync(filePath, 'utf8');
  } catch {
    return { exists: false, sha256: null, schemas: [], types: [] };
  }

  const sha256 = sha256File(filePath);
  const schemas = [];
  const types = [];
  const seenSchemas = new Set();
  const seenTypes = new Set();

  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || isCommentLine(trimmed)) {
      continue;
    }

    const schemaMatch = line.match(EXPORT_SCHEMA_RE);
    if (schemaMatch && !seenSchemas.has(schemaMatch[1])) {
      seenSchemas.add(schemaMatch[1]);
      schemas.push(schemaMatch[1]);
    }

    const typeMatch = line.match(EXPORT_TYPE_RE);
    if (typeMatch && !seenTypes.has(typeMatch[1])) {
      seenTypes.add(typeMatch[1]);
      types.push(typeMatch[1]);
    }
  }

  return { exists: true, sha256, schemas, types };
}

export function findAdHocRedeclares(targetDir, symbols, opts = {}) {
  if (!targetDir || !Array.isArray(symbols) || symbols.length === 0) {
    return [];
  }
  if (!fs.existsSync(targetDir)) {
    return [];
  }

  const symbolSet = new Set(symbols.filter((s) => typeof s === 'string' && s.length > 0));
  if (symbolSet.size === 0) {
    return [];
  }

  const rootDir = opts.rootDir ? path.resolve(opts.rootDir) : path.resolve(targetDir);
  const resolvedTarget = path.resolve(targetDir);
  const excludeSet = new Set(
    (Array.isArray(opts.excludePaths) ? opts.excludePaths : []).map((p) =>
      path.isAbsolute(p) ? path.resolve(p) : path.resolve(rootDir, p)
    )
  );

  const ignoreGlobs = Array.isArray(opts.ignoreGlobs) ? opts.ignoreGlobs : [];
  const relFiles = walkFiles(resolvedTarget, {
    extensions: CODE_EXTENSIONS,
    ignoreGlobs,
  });

  const findings = [];

  for (const relToTarget of relFiles) {
    const absPath = path.resolve(resolvedTarget, relToTarget);
    if (excludeSet.has(absPath)) {
      continue;
    }

    const displayPath = toPosix(path.relative(rootDir, absPath));
    if (ignoreGlobs.length > 0 && matchesAnyGlob(displayPath, ignoreGlobs)) {
      continue;
    }

    let content;
    try {
      content = fs.readFileSync(absPath, 'utf8');
    } catch {
      continue;
    }

    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed || isCommentLine(trimmed)) {
        continue;
      }

      const typeMatch = line.match(DECL_TYPE_RE);
      if (typeMatch && symbolSet.has(typeMatch[1])) {
        findings.push({ file: displayPath, line: i + 1, symbol: typeMatch[1] });
        continue;
      }

      const valueMatch = line.match(DECL_VALUE_RE);
      if (valueMatch && symbolSet.has(valueMatch[1])) {
        findings.push({ file: displayPath, line: i + 1, symbol: valueMatch[1] });
      }
    }
  }

  return findings;
}

export function checkContractSync(rootDir, config = DEFAULT_CONFIG) {
  const canonicalRel = toPosix(config?.contractPath || DEFAULT_CONFIG.contractPath);
  const canonicalAbs = path.resolve(rootDir, canonicalRel);
  const info = inspectContractSymbols(canonicalAbs);

  if (!info.exists) {
    return {
      status: 'skipped',
      reason: `Canonical contract not found at ${canonicalRel}`,
      canonicalPath: canonicalRel,
      schemas: [],
      types: [],
      mirrorMismatches: [],
      adHocRedeclares: [],
    };
  }

  const mirrors = Array.isArray(config?.contractMirrors) ? config.contractMirrors : [];
  const mirrorMismatches = [];

  for (const rawMirror of mirrors) {
    if (typeof rawMirror !== 'string' || !rawMirror.trim()) {
      continue;
    }
    const mirrorRel = toPosix(rawMirror);
    const mirrorAbs = path.resolve(rootDir, mirrorRel);
    const actual = sha256File(mirrorAbs);
    if (actual !== info.sha256) {
      mirrorMismatches.push({
        path: mirrorRel,
        expected: info.sha256,
        actual: actual ?? 'MISSING',
      });
    }
  }

  const srcDir = path.join(rootDir, 'src');
  const excludePaths = [
    canonicalAbs,
    ...mirrors
      .filter((m) => typeof m === 'string' && m.trim())
      .map((m) => path.resolve(rootDir, m)),
  ];
  const allSymbols = Array.from(new Set([...info.types, ...info.schemas]));
  const adHocRedeclares = findAdHocRedeclares(srcDir, allSymbols, {
    rootDir,
    excludePaths,
    ignoreGlobs: Array.isArray(config?.ignoreGlobs) ? config.ignoreGlobs : [],
  });

  const status =
    mirrorMismatches.length === 0 && adHocRedeclares.length === 0 ? 'pass' : 'fail';

  return {
    status,
    canonicalPath: canonicalRel,
    sha256: info.sha256,
    schemas: info.schemas,
    types: info.types,
    mirrorMismatches,
    adHocRedeclares,
  };
}
