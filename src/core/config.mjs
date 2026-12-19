import path from 'node:path';
import { readJsonSafe } from './fs.mjs';

export const DEFAULT_CONFIG = Object.freeze({
  packs: ['core'],
  adapter: 'generic',
  contextMaxLines: 150,
  learningsBriefLines: 80,
  contractPath: '.relay/memory/contracts/data_shapes.ts',
  contractMirrors: [],
  ignoreGlobs: [
    'node_modules/**',
    '.git/**',
    'dist/**',
    'build/**',
    'coverage/**',
    '.relay/state/**',
    '.relay/handoffs/**',
  ],
  allowlist: [],
  testCommands: null,
});

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepClone(value) {
  if (Array.isArray(value)) {
    return value.map(deepClone);
  }
  if (isPlainObject(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(k)) {
        continue;
      }
      out[k] = deepClone(v);
    }
    return out;
  }
  return value;
}

function deepMerge(target, source) {
  const result = deepClone(target);
  if (!isPlainObject(source)) {
    return result;
  }
  for (const [key, value] of Object.entries(source)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = deepMerge(result[key], value);
    } else if (value !== undefined) {
      result[key] = deepClone(value);
    }
  }
  return result;
}

export function loadConfig(rootDir) {
  const configPath = path.join(rootDir, '.relay', 'config.json');
  const warnings = [];
  const base = deepClone(DEFAULT_CONFIG);

  const res = readJsonSafe(configPath);
  if (!res.ok) {
    if (res.missing) {
      return { config: base, configPath, exists: false, warnings };
    }
    warnings.push(`Malformed .relay/config.json (using defaults): ${res.error}`);
    return { config: base, configPath, exists: true, warnings };
  }

  if (!isPlainObject(res.data)) {
    warnings.push('Invalid .relay/config.json: expected a JSON object (using defaults).');
    return { config: base, configPath, exists: true, warnings };
  }

  const merged = deepMerge(base, res.data);
  const rawPacks = Array.isArray(merged.packs) ? merged.packs : [];
  merged.packs = Array.from(
    new Set([
      'core',
      ...rawPacks.filter((p) => typeof p === 'string' && p.trim().length > 0),
    ])
  );

  return { config: merged, configPath, exists: true, warnings };
}
