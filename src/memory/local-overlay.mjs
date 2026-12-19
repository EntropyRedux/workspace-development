import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toPosix } from '../core/fs.mjs';

export function loadLocalOverlay(rootDir, homeDir = os.homedir()) {
  const candidates = [
    path.join(rootDir, '.relay', 'local.md'),
    path.join(homeDir, '.config', 'relay', 'local.md'),
  ];

  const sources = [];
  const chunks = [];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) {
      continue;
    }
    try {
      const text = fs.readFileSync(filePath, 'utf8').trim();
      if (text.length === 0) {
        continue;
      }
      const normalized = toPosix(filePath);
      sources.push(normalized);
      chunks.push(`<!-- overlay: ${normalized} -->\n${text}`);
    } catch {
      // Ignore unreadable optional overlay files
    }
  }

  return {
    sources,
    content: chunks.join('\n\n'),
  };
}
