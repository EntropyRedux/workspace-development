import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../core/config.mjs';

export const REQUIRED_CONTEXT_SECTIONS = Object.freeze([
  '## Goal',
  '## Stack',
  '## Entry-Point Map',
  '## Non-Goals',
  '## Current Focus',
]);

export function lintContext(rootDir, maxLines) {
  const limit =
    typeof maxLines === 'number' && Number.isFinite(maxLines) && maxLines > 0
      ? maxLines
      : loadConfig(rootDir).config.contextMaxLines ?? 150;

  const contextPath = path.join(rootDir, '.relay', 'memory', 'context.md');
  if (!fs.existsSync(contextPath)) {
    return {
      exists: false,
      lineCount: 0,
      maxLines: limit,
      overCap: false,
      missingSections: [...REQUIRED_CONTEXT_SECTIONS],
      ok: false,
    };
  }

  const raw = fs.readFileSync(contextPath, 'utf8');
  const trimmedEnding = raw.endsWith('\r\n')
    ? raw.slice(0, -2)
    : raw.endsWith('\n')
      ? raw.slice(0, -1)
      : raw;
  const lines = trimmedEnding.length === 0 ? [] : trimmedEnding.split(/\r?\n/);
  const lineCount = lines.length;
  const headingSet = new Set(lines.map((line) => line.trim()));

  const missingSections = REQUIRED_CONTEXT_SECTIONS.filter(
    (section) => !headingSet.has(section)
  );
  const overCap = lineCount > limit;
  const ok = !overCap && missingSections.length === 0;

  return {
    exists: true,
    lineCount,
    maxLines: limit,
    overCap,
    missingSections,
    ok,
  };
}
