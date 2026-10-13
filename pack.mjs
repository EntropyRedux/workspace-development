#!/usr/bin/env node
/**
 * ==============================================================================
 * LocalActive v3.0 - Bundle Packaging Tool
 * File Path: pack.mjs
 * 
 * Purpose:
 * Packages the complete LocalActive v3.0 core files, workflow prompts,
 * contracts, and verification scripts into a clean `localactive-v3.0.zip`
 * for distribution and instant 1-click installation on any device.
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = __dirname;
const OUTPUT_ZIP = path.join(REPO_ROOT, 'localactive-v3.0.zip');
const STAGING_DIR = path.join(REPO_ROOT, '.bundle_staging');

console.log('======================================================================');
console.log('LocalActive v3.0 — Bundle Packaging Engine');
console.log('Output Archive:', OUTPUT_ZIP);
console.log('======================================================================\n');

// Clean staging area and existing zip
if (fs.existsSync(STAGING_DIR)) {
  fs.rmSync(STAGING_DIR, { recursive: true, force: true });
}
fs.mkdirSync(STAGING_DIR, { recursive: true });

if (fs.existsSync(OUTPUT_ZIP)) {
  fs.unlinkSync(OUTPUT_ZIP);
}

// Items to include in the distribution bundle
const ASSETS_TO_BUNDLE = [
  'AGENTS.md',
  '.localactive',
  'workflow',
  'contracts',
  'scripts',
  'templates',
  '.gitignore',
];

console.log('>>> [1/3] Assembling distribution assets into staging area...');

function copyRecursive(srcRel, destBase) {
  const src = path.join(REPO_ROOT, srcRel);
  const dest = path.join(destBase, srcRel);

  if (!fs.existsSync(src)) {
    console.warn(`  ⚠️ Skipping missing item: ${srcRel}`);
    return;
  }

  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      if (child === '.git' || child === 'node_modules' || child === '.bundle_staging' || child.endsWith('.log')) continue;
      copyRecursive(path.join(srcRel, child), destBase);
    }
  } else {
    const parent = path.dirname(dest);
    if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
    fs.copyFileSync(src, dest);
    console.log(`  + Bundled: ${srcRel}`);
  }
}

for (const asset of ASSETS_TO_BUNDLE) {
  copyRecursive(asset, STAGING_DIR);
}

// Ensure init_localactive.mjs is also present in scripts/ inside bundle
const initSrc = path.join(REPO_ROOT, 'init_localactive.mjs');
const initDest = path.join(STAGING_DIR, 'scripts/init_localactive.mjs');
if (fs.existsSync(initSrc)) {
  fs.copyFileSync(initSrc, initDest);
}

console.log('\n>>> [2/3] Compressing into localactive-v3.0.zip...');

const isWindows = process.platform === 'win32';

if (isWindows) {
  // Use PowerShell's Compress-Archive
  const psCmd = `powershell -NoProfile -Command "Compress-Archive -Path '${STAGING_DIR}\\*' -DestinationPath '${OUTPUT_ZIP}' -Force"`;
  execSync(psCmd, { stdio: 'inherit', cwd: REPO_ROOT });
} else {
  // Use native zip on Unix
  const unixCmd = `cd "${STAGING_DIR}" && zip -r "${OUTPUT_ZIP}" .`;
  execSync(unixCmd, { stdio: 'inherit', cwd: REPO_ROOT });
}

console.log('\n>>> [3/3] Cleaning staging area...');
fs.rmSync(STAGING_DIR, { recursive: true, force: true });

const zipSize = (fs.statSync(OUTPUT_ZIP).size / 1024).toFixed(1);
console.log('======================================================================');
console.log(`🎉 SUCCESS: localactive-v3.0.zip created successfully (${zipSize} KB)`);
console.log('======================================================================\n');
