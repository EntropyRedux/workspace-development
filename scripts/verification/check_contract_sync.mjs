#!/usr/bin/env node
/**
 * ==============================================================================
 * LocalActive v3.0 - Canonical Contract Integrity & Parity Scanner
 * File Path: scripts/verification/check_contract_sync.mjs
 * 
 * Invariants Enforced:
 * 1. Single Source of Truth: Canonical domain models must originate from
 *    contracts/data_shapes.ts.
 * 2. Mirror Parity: Multi-target and mirror contract copies must maintain
 *    byte-for-byte SHA-256 hash parity with the canonical contract.
 * 3. Zero Ad-Hoc Interfaces: Production code in /src/ must import canonical
 *    types rather than declaring local, inline interface duplicates.
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(__dirname, '../../');

// Potential canonical contract paths
const CANONICAL_CANDIDATES = [
  path.join(WORKSPACE_ROOT, 'contracts/data_shapes.ts'),
  path.join(WORKSPACE_ROOT, 'data_shapes.ts'),
  path.join(WORKSPACE_ROOT, 'generated-documents/context/contracts/data_shapes.ts'),
];

// Potential mirror target paths to verify byte parity
const MIRROR_CANDIDATE_PATHS = [
  path.join(WORKSPACE_ROOT, 'generated-documents/context/contracts/data_shapes.ts'),
  path.join(WORKSPACE_ROOT, '.localactive/contracts/data_shapes.ts'),
];

function computeSha256(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

function normalizePath(p) {
  return p.split(path.sep).join('/');
}

function getAllFiles(dir, exts = ['.ts', '.tsx', '.js', '.jsx'], ignoreDirs = ['node_modules', '.git', 'dist', 'build', 'mocks', '__fixtures__']) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!ignoreDirs.includes(entry.name)) {
        results.push(...getAllFiles(path.join(dir, entry.name), exts, ignoreDirs));
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (exts.includes(ext)) {
        results.push(path.join(dir, entry.name));
      }
    }
  }
  return results;
}

console.log('======================================================================');
console.log('LocalActive Canonical Contract & Parity Verification');
console.log('Workspace Root:', WORKSPACE_ROOT);
console.log('======================================================================\n');

let canonicalPath = null;
for (const cand of CANONICAL_CANDIDATES) {
  if (fs.existsSync(cand)) {
    canonicalPath = cand;
    break;
  }
}

if (!canonicalPath) {
  console.error('❌ CRITICAL ERROR: Canonical contract file not found.');
  console.error('Searched locations:');
  CANONICAL_CANDIDATES.forEach(c => console.error(` - ${normalizePath(path.relative(WORKSPACE_ROOT, c))}`));
  process.exit(1);
}

const relCanonical = normalizePath(path.relative(WORKSPACE_ROOT, canonicalPath));
console.log(`✓ Canonical Contract Located: ${relCanonical}`);

const canonicalHash = computeSha256(canonicalPath);
console.log(`  SHA-256 Checksum: ${canonicalHash}\n`);

// 1. Verify Exports in Canonical Contract
const canonicalContent = fs.readFileSync(canonicalPath, 'utf8');
const exportedSchemas = [...canonicalContent.matchAll(/export\s+const\s+([A-Za-z0-9_]+Schema)\b/g)].map(m => m[1]);
const exportedTypes = [...canonicalContent.matchAll(/export\s+type\s+([A-Za-z0-9_]+)\b/g)].map(m => m[1]);

console.log('--- Schema & Type Inventory ---');
console.log(`  Exported Schemas (${exportedSchemas.length}):`, exportedSchemas.join(', ') || 'None found');
console.log(`  Exported Types   (${exportedTypes.length}):`, exportedTypes.join(', ') || 'None found');
console.log('');

// 2. Check Mirror Parity
console.log('--- Mirror Parity Verification ---');
let parityIssues = 0;
let mirrorsChecked = 0;

// Also load custom mirrors from contracts/mirrors.json if present
const mirrorsConfigPath = path.join(WORKSPACE_ROOT, 'contracts/mirrors.json');
let customMirrors = [];
if (fs.existsSync(mirrorsConfigPath)) {
  try {
    const config = JSON.parse(fs.readFileSync(mirrorsConfigPath, 'utf8'));
    if (Array.isArray(config.mirrors)) {
      customMirrors = config.mirrors.map(m => path.resolve(WORKSPACE_ROOT, m));
    }
  } catch (err) {
    console.warn(`  ⚠️ Warning: Failed to parse ${mirrorsConfigPath}: ${err.message}`);
  }
}

const allMirrorsToCheck = Array.from(new Set([...MIRROR_CANDIDATE_PATHS, ...customMirrors]));

for (const mirrorPath of allMirrorsToCheck) {
  if (path.resolve(mirrorPath) === path.resolve(canonicalPath)) continue;
  if (!fs.existsSync(mirrorPath)) continue;

  mirrorsChecked++;
  const relMirror = normalizePath(path.relative(WORKSPACE_ROOT, mirrorPath));
  const mirrorHash = computeSha256(mirrorPath);

  if (mirrorHash === canonicalHash) {
    console.log(`  ✓ Parity Verified [MATCH]: ${relMirror}`);
  } else {
    parityIssues++;
    console.error(`  ❌ PARITY DRIFT DETECTED: ${relMirror}`);
    console.error(`     Canonical: ${canonicalHash}`);
    console.error(`     Mirror:    ${mirrorHash}`);
  }
}

if (mirrorsChecked === 0) {
  console.log('  ℹ No active mirror targets detected (Single-Stack configuration).');
}

// 3. Scan /src/ for Ad-Hoc Interface Duplications
console.log('\n--- Production Codebase Contract Conformance Scan ---');
const srcDir = path.join(WORKSPACE_ROOT, 'src');
let adHocViolations = 0;

if (fs.existsSync(srcDir)) {
  const srcFiles = getAllFiles(srcDir);
  console.log(`  Scanning ${srcFiles.length} files in /src/ for domain contract compliance...`);

  const coreTypeNames = [...new Set([...exportedTypes, ...exportedSchemas.map(s => s.replace(/Schema$/, ''))])];

  for (const file of srcFiles) {
    const relFile = normalizePath(path.relative(WORKSPACE_ROOT, file));
    const content = fs.readFileSync(file, 'utf8');

    for (const typeName of coreTypeNames) {
      if (!typeName) continue;
      // Match local redeclarations like "interface AppSettings" or "type AppSettings ="
      const redeclareRegex = new RegExp(`\\b(interface|type)\\s+${typeName}\\b\\s*[{=]`, 'g');
      let match;
      while ((match = redeclareRegex.exec(content)) !== null) {
        // Calculate line number
        const lineNo = content.slice(0, match.index).split('\n').length;
        console.error(`  ❌ Ad-Hoc Interface Violation: '${typeName}' redeclared locally in ${relFile}:${lineNo}`);
        console.error(`     Domain models must be imported from canonical contracts instead of redefined.`);
        adHocViolations++;
      }
    }
  }

  if (adHocViolations === 0) {
    console.log('  ✓ Zero ad-hoc domain interface duplications detected in /src/.');
  }
} else {
  console.log('  ℹ No /src/ directory found. Skipping local file interface checks.');
}

// Final Summary
console.log('\n======================================================================');
console.log('CONTRACT INTEGRITY VERDICT');
console.log(`  Mirrors Checked:       ${mirrorsChecked}`);
console.log(`  Parity Mismatches:     ${parityIssues}`);
console.log(`  Ad-Hoc Duplications:   ${adHocViolations}`);
console.log('======================================================================');

if (parityIssues > 0 || adHocViolations > 0) {
  console.error('\n❌ VERIFICATION FAILED: Contract integrity violations detected.');
  process.exit(1);
} else {
  console.log('\n✅ VERIFICATION PASSED: Canonical contracts are valid and synchronized.');
  process.exit(0);
}
