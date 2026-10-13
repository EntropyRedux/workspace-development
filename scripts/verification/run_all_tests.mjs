#!/usr/bin/env node
/**
 * ==============================================================================
 * LocalActive v3.0 - Unified One-Click Verification Harness
 * File Path: scripts/verification/run_all_tests.mjs
 * 
 * Purpose:
 * Executes linter, typechecker, and test suites across polyglot project stacks.
 * Captures all execution telemetry into generated-documents/test-reports/test_run_latest.log.
 * Exits with 0 ONLY if all active verification gates pass with zero errors.
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(__dirname, '../../');

const REPORT_DIR = path.join(WORKSPACE_ROOT, 'generated-documents/test-reports');
const LATEST_LOG = path.join(REPORT_DIR, 'test_run_latest.log');
const now = new Date();
const timestampStr = now.toISOString().replace(/[:.]/g, '-');
const TIMESTAMP_LOG = path.join(REPORT_DIR, `test_run_${timestampStr}.log`);

if (!fs.existsSync(REPORT_DIR)) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
}

let logBuffer = '';

function log(message = '') {
  console.log(message);
  logBuffer += message + '\n';
}

function flushLog() {
  fs.writeFileSync(LATEST_LOG, logBuffer, 'utf8');
  try {
    fs.writeFileSync(TIMESTAMP_LOG, logBuffer, 'utf8');
  } catch {
    // Non-fatal
  }
}

log('======================================================================');
log('LocalActive Verification Harness - Execution Run');
log(`Timestamp: ${now.toISOString()}`);
log(`Working Directory: ${WORKSPACE_ROOT}`);
log('======================================================================\n');

let totalGates = 0;
let passedGates = 0;
let failedGates = 0;

function runGate(name, command, args = []) {
  totalGates++;
  log(`>>> [GATE ${totalGates}] Running: ${name} ('${command} ${args.join(' ')}'.trim())`);
  log('----------------------------------------------------------------------');

  const isWindows = process.platform === 'win32';
  const result = spawnSync(command, args, {
    cwd: WORKSPACE_ROOT,
    shell: isWindows,
    encoding: 'utf8',
  });

  if (result.stdout) {
    process.stdout.write(result.stdout);
    logBuffer += result.stdout;
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
    logBuffer += result.stderr;
  }

  const exitCode = result.status ?? 1;
  if (exitCode === 0) {
    log(`>>> [GATE ${totalGates} PASSED] ${name}\n`);
    passedGates++;
    return true;
  } else {
    log(`>>> [GATE ${totalGates} FAILED] ${name} (Exit Code: ${exitCode})\n`);
    failedGates++;
    return false;
  }
}

// 1. Node.js / TypeScript environment
const pkgJsonPath = path.join(WORKSPACE_ROOT, 'package.json');
if (fs.existsSync(pkgJsonPath)) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
    const scripts = pkg.scripts || {};
    log('Detected Node.js / TypeScript environment.');

    if (scripts.lint) {
      runGate('JavaScript/TypeScript Linter', 'npm', ['run', 'lint']);
    }

    if (scripts.typecheck) {
      runGate('TypeScript Static Typechecker', 'npm', ['run', 'typecheck']);
    } else if (fs.existsSync(path.join(WORKSPACE_ROOT, 'tsconfig.json'))) {
      runGate('TypeScript Compiler Typecheck', 'npx', ['tsc', '--noEmit']);
    }

    if (scripts.test) {
      runGate('Unit & Integration Test Suite', 'npm', ['test']);
    }
  } catch (err) {
    log(`Warning: Failed to parse package.json: ${err.message}`);
  }
}

// 2. Rust / Cargo environment
const cargoTomlPath = path.join(WORKSPACE_ROOT, 'Cargo.toml');
if (fs.existsSync(cargoTomlPath)) {
  log('Detected Rust / Cargo environment.');
  runGate('Cargo Clippy Linter', 'cargo', ['clippy', '--', '-D', 'warnings']);
  runGate('Cargo Static Check', 'cargo', ['check']);
  runGate('Cargo Test Suite', 'cargo', ['test']);
}

// 3. Contract Synchronization Gate
const contractScriptPath = path.join(WORKSPACE_ROOT, 'scripts/verification/check_contract_sync.mjs');
if (fs.existsSync(contractScriptPath)) {
  runGate('Canonical Contract Sync Gate', 'node', [contractScriptPath]);
}

// Summary
log('======================================================================');
log('VERIFICATION SUMMARY');
log(`Total Gates Run: ${totalGates}`);
log(`Gates Passed:    ${passedGates}`);
log(`Gates Failed:    ${failedGates}`);
log(`Telemetry File:  ${LATEST_LOG}`);
log('======================================================================');

flushLog();

if (failedGates > 0) {
  log('VERDICT: FAILED (Zero-failure invariant violated. Defect resolution required).');
  process.exit(1);
} else if (totalGates === 0) {
  log('WARNING: No verification gates discovered or configured in project.');
  process.exit(0);
} else {
  log('VERDICT: PASSED (All active verification gates succeeded).');
  process.exit(0);
}
