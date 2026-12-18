#!/usr/bin/env node
/**
 * ==============================================================================
 * LocalActive v3.0 - Phase 3 Deterministic Multi-Pillar Scanner
 * File Path: scripts/verification/localactive_scan.mjs
 * 
 * Purpose:
 * Mechanically inspects codebases for anti-patterns across the 9 Audit Pillars:
 *   Pillar 1: Production Ship Readiness & Mock Quarantine (CRITICAL)
 *   Pillar 2: Universal Presenter Purity & Architectural Separation (CRITICAL)
 *   Pillar 3: Programming Best Practices & Strict Typing (HIGH)
 *   Pillar 4: Modularity & Open Plugin Extensibility (MEDIUM)
 *   Pillar 5: Tech Stack & Dependency Fit (MEDIUM)
 *   Pillar 6: Scope Creep & Non-Goals Enforcement (HIGH)
 *   Pillar 7: Background Processes & User-Facing Toggles (MANDATORY)
 *   Pillar 8: Deep Security, Sandboxing & Attack Surface (CRITICAL)
 *   Pillar 9: Validation, Resilient Error Handling & Notifications (CRITICAL)
 * 
 * Outputs:
 * - Telemetry JSON: generated-documents/audits/.telemetry.json
 * - Terminal report with file:line citations and verbatim snippets.
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(__dirname, '../../');

// CLI Arguments parsing
const args = process.argv.slice(2);
let targetDir = WORKSPACE_ROOT;
let customOutput = path.join(WORKSPACE_ROOT, 'generated-documents/audits/.telemetry.json');
let diffOnly = false;
let jsonStdout = false;
let strictMode = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--path' && args[i + 1]) {
    targetDir = path.resolve(WORKSPACE_ROOT, args[i + 1]);
    i++;
  } else if (args[i] === '--output' && args[i + 1]) {
    customOutput = path.resolve(WORKSPACE_ROOT, args[i + 1]);
    i++;
  } else if (args[i] === '--diff') {
    diffOnly = true;
  } else if (args[i] === '--json') {
    jsonStdout = true;
  } else if (args[i] === '--strict') {
    strictMode = true;
  }
}

function normalizePath(p) {
  return p.split(path.sep).join('/');
}

// Ignore directories
const IGNORE_DIRS = new Set([
  'node_modules',
  '.git',
  '.idea',
  '.vscode',
  'dist',
  'dist-android',
  'dist-installer',
  'dist-portable',
  'playwright-report',
  'test-results',
  'contextpad_replica_ai-studio',
  'build',
  'gen',
  'out',
  'target',
  'coverage',
  '.cache',
  'generated-documents/audits',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.kt', '.rs', '.xaml', '.cs', '.py', '.vue', '.svelte'
]);

function isIgnored(filePath) {
  const rel = normalizePath(path.relative(WORKSPACE_ROOT, filePath));
  if (rel === 'scripts/verification/localactive_scan.mjs') return true;

  // When running at workspace root, do not recursively traverse peer projects in Repo/
  if (targetDir === WORKSPACE_ROOT && (rel === 'Repo' || rel.startsWith('Repo/'))) {
    return true;
  }

  const parts = rel.split('/');
  if (parts.some(p => IGNORE_DIRS.has(p))) return true;
  return false;
}

function isToolingPath(filePath) {
  const norm = normalizePath(filePath).toLowerCase();
  return norm.includes('/scripts/') || norm.startsWith('scripts/');
}

function isMockFixturePath(filePath) {
  const norm = normalizePath(filePath).toLowerCase();
  return (
    norm.includes('/mocks/') ||
    norm.includes('/__fixtures__/') ||
    norm.includes('/tests/') ||
    norm.includes('/test/') ||
    norm.endsWith('.test.ts') ||
    norm.endsWith('.test.tsx') ||
    norm.endsWith('.spec.ts') ||
    norm.endsWith('.spec.tsx') ||
    norm.endsWith('.test.js') ||
    norm.endsWith('.spec.js')
  );
}

function isVisualPresenter(filePath) {
  const basename = path.basename(filePath);
  return (
    basename.endsWith('View.tsx') ||
    basename.endsWith('View.jsx') ||
    basename.endsWith('Screen.tsx') ||
    basename.endsWith('Screen.jsx') ||
    basename.endsWith('Screen.kt') ||
    basename.endsWith('Presenter.tsx') ||
    basename.endsWith('.xaml')
  );
}

function getAllFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (isIgnored(fullPath)) continue;

    if (entry.isDirectory()) {
      results.push(...getAllFiles(fullPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_EXTENSIONS.has(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

function getDiffFiles() {
  try {
    const output = execSync('git diff --name-only HEAD', { cwd: WORKSPACE_ROOT, encoding: 'utf8' });
    return output
      .split('\n')
      .map(line => line.trim())
      .filter(line => Boolean(line) && fs.existsSync(path.join(WORKSPACE_ROOT, line)))
      .map(line => path.join(WORKSPACE_ROOT, line))
      .filter(file => !isIgnored(file) && ALLOWED_EXTENSIONS.has(path.extname(file).toLowerCase()));
  } catch {
    return getAllFiles(targetDir);
  }
}

// Rules definitions across the 9 pillars
const RULES = [
  // PILLAR 1: Mock Quarantine
  {
    id: 'P1-MOCK-CONSTANT',
    pillar: 1,
    pillarName: 'Production Ship Readiness & Mock Quarantine',
    severity: 'CRITICAL',
    description: 'Inline mock constant or fallback array detected outside designated test/mock fixtures.',
    regex: /\b(MOCK_[A-Z0-9_]+|INITIAL_[A-Z0-9_]+|DEFAULT_[A-Z0-9_]+)\b/g,
    appliesTo: (file) => !isMockFixturePath(file) && !isToolingPath(file) && !file.endsWith('data_shapes.ts'),
  },
  {
    id: 'P1-FAKE-ARRAY',
    pillar: 1,
    pillarName: 'Production Ship Readiness & Mock Quarantine',
    severity: 'CRITICAL',
    description: 'Synthetic mock array declaration in production source code.',
    regex: /(const|let|var)\s+([A-Za-z0-9_]+Mock|[A-Za-z0-9_]+Dummy|fake[A-Z][A-Za-z0-9_]*)\s*[:=]/g,
    appliesTo: (file) => !isMockFixturePath(file) && !isToolingPath(file),
  },

  // PILLAR 2: Presenter Purity
  {
    id: 'P2-PRESENTER-IPC',
    pillar: 2,
    pillarName: 'Universal Presenter Purity',
    severity: 'CRITICAL',
    description: 'Direct native IPC call detected inside visual UI Presenter.',
    regex: /\b(invoke\s*\(|invokeTauri\b|tauri\.[a-zA-Z0-9_]+)/g,
    appliesTo: isVisualPresenter,
  },
  {
    id: 'P2-PRESENTER-FETCH',
    pillar: 2,
    pillarName: 'Universal Presenter Purity',
    severity: 'CRITICAL',
    description: 'Direct network fetch or axios call detected inside visual UI Presenter.',
    regex: /\b(fetch\s*\(|axios\.[a-z]+\(|axios\s*\()/g,
    appliesTo: isVisualPresenter,
  },
  {
    id: 'P2-PRESENTER-STORAGE',
    pillar: 2,
    pillarName: 'Universal Presenter Purity',
    severity: 'HIGH',
    description: 'Direct window/localStorage access inside visual UI Presenter.',
    regex: /\b(localStorage\.|sessionStorage\.|window\.localStorage|window\.sessionStorage)/g,
    appliesTo: isVisualPresenter,
  },

  // PILLAR 3: Best Practices & Strict Typing
  {
    id: 'P3-UNTYPED-ANY',
    pillar: 3,
    pillarName: 'Programming Best Practices & Quality',
    severity: 'HIGH',
    description: 'Untyped escape hatch (`: any` or `as any`) detected.',
    regex: /(:\s*any\b|\bas\s+any\b|<any>)/g,
    appliesTo: (file) => !isMockFixturePath(file) && (file.endsWith('.ts') || file.endsWith('.tsx')),
  },

  // PILLAR 4: Modularity
  {
    id: 'P4-PRIVATE-IMPORT',
    pillar: 4,
    pillarName: 'Modularity & Maintainability',
    severity: 'MEDIUM',
    description: 'Private internal import from peer module (/internal/) detected.',
    regex: /from\s+['"][^'"]+\/internal\/[^'"]+['"]/g,
    appliesTo: (file) => !isMockFixturePath(file),
  },

  // PILLAR 6: Scope Creep & Dead Code
  {
    id: 'P6-UNRESOLVED-TODO',
    pillar: 6,
    pillarName: 'Scope Creep & Non-Goals Enforcement',
    severity: 'LOW',
    description: 'Unresolved TODO / FIXME / HACK marker left in production code.',
    regex: /\b(TODO|FIXME|HACK):/g,
    appliesTo: (file) => !isMockFixturePath(file),
  },

  // PILLAR 7: Background Processes & Toggles
  {
    id: 'P7-UNGATED-BACKGROUND-INTERVAL',
    pillar: 7,
    pillarName: 'Background Processes & Experimental Gating',
    severity: 'HIGH',
    description: 'Background setInterval routine without experimental settings gating reference.',
    regex: /\bsetInterval\s*\(/g,
    appliesTo: (file) => {
      if (isMockFixturePath(file)) return false;
      try {
        const text = fs.readFileSync(file, 'utf8');
        return !text.includes('experimental') && !text.includes('Experimental');
      } catch {
        return false;
      }
    },
  },

  // PILLAR 8: Deep Security & Attack Surface
  {
    id: 'P8-DANGEROUS-EVAL',
    pillar: 8,
    pillarName: 'Deep Security, Sandboxing & Attack Surface',
    severity: 'CRITICAL',
    description: 'Dangerous dynamic evaluation (`eval()` or `new Function()`) detected.',
    regex: /(\beval\s*\(|new\s+Function\s*\()/g,
    appliesTo: (file) => !isMockFixturePath(file),
  },
  {
    id: 'P8-UNSANITIZED-HTML',
    pillar: 8,
    pillarName: 'Deep Security, Sandboxing & Attack Surface',
    severity: 'HIGH',
    description: 'Unsanitized raw HTML injection (dangerouslySetInnerHTML) detected.',
    regex: /dangerouslySetInnerHTML/g,
    appliesTo: (file) => !isMockFixturePath(file),
  },

  // PILLAR 9: Error Resilience & User Notifications
  {
    id: 'P9-EMPTY-CATCH',
    pillar: 9,
    pillarName: 'Validation, Resilient Error Handling & Notifications',
    severity: 'CRITICAL',
    description: 'Empty catch block swallowing error silently.',
    regex: /catch\s*(\([^\)]*\))?\s*\{\s*(\/\/[^\n]*)?\s*\}/g,
    appliesTo: () => true,
  },
  {
    id: 'P9-SILENT-NULL-RETURN',
    pillar: 9,
    pillarName: 'Validation, Resilient Error Handling & Notifications',
    severity: 'HIGH',
    description: 'Silent null fallback in catch block masquerading error as success.',
    regex: /catch\s*(\([^\)]*\))?\s*\{[^}]*return\s+null;?\s*\}/g,
    appliesTo: () => true,
  },
  {
    id: 'P9-CONSOLE-ONLY-CATCH',
    pillar: 9,
    pillarName: 'Validation, Resilient Error Handling & Notifications',
    severity: 'HIGH',
    description: 'Catch block only logs to console without updating state, throwing, or dispatching user notification.',
    regex: /catch\s*(\([^\)]*\))?\s*\{\s*console\.(error|warn|log)\([^)]*\);\s*\}/g,
    appliesTo: () => true,
  },
  // PILLAR 10: Efficiency, Performance & Resource Utilization
  {
    id: 'P10-MISSING-DEBOUNCE',
    pillar: 10,
    pillarName: 'Efficiency, Performance & Resource Utilization',
    severity: 'MEDIUM',
    description: 'High-frequency user input onChange/onInput directly executing IPC/fetch without debounce or throttle.',
    regex: /(on(Change|Input)\s*=\s*\{?\s*\(\s*[a-zA-Z0-9_]*\s*\)\s*=>\s*(invoke|fetch|axios))/g,
    appliesTo: (file) => !isMockFixturePath(file) && !isToolingPath(file),
  },
  {
    id: 'P10-NESTED-ARRAY-SCAN',
    pillar: 10,
    pillarName: 'Efficiency, Performance & Resource Utilization',
    severity: 'MEDIUM',
    description: 'Nested linear collection scan (.find/.filter inside .map/.forEach) creating O(N^2) complexity hot-path.',
    regex: /\.(map|forEach|filter)\s*\([^)]*=>[^)]*\.(find|filter|indexOf|includes)\s*\(/g,
    appliesTo: (file) => !isMockFixturePath(file) && !isToolingPath(file),
  },
  {
    id: 'P10-UNBOUNDED-EVENT-STREAM',
    pillar: 10,
    pillarName: 'Efficiency, Performance & Resource Utilization',
    severity: 'HIGH',
    description: 'Unbounded reactive subscribe without unsubscription teardown hook or lifecycle binding.',
    regex: /\.subscribe\s*\((?!.*unsubscribe)/g,
    appliesTo: (file) => {
      if (isMockFixturePath(file) || isToolingPath(file)) return false;
      try {
        const text = fs.readFileSync(file, 'utf8');
        return !text.includes('unsubscribe') && !text.includes('takeUntil');
      } catch {
        return false;
      }
    },
  },
];

// Execute scan
const filesToScan = diffOnly ? getDiffFiles() : getAllFiles(targetDir);
const findings = [];
const stats = {
  totalFiles: filesToScan.length,
  totalViolations: 0,
  bySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
  byPillar: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 },
};

for (const file of filesToScan) {
  let content = '';
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  const lines = content.split('\n');

  for (const rule of RULES) {
    if (!rule.appliesTo(file)) continue;

    // Reset regex state
    rule.regex.lastIndex = 0;

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const lineText = lines[lineIndex];
      rule.regex.lastIndex = 0;

      let match;
      while ((match = rule.regex.exec(lineText)) !== null) {
        const lineNo = lineIndex + 1;
        const colNo = match.index + 1;
        const relPath = normalizePath(path.relative(WORKSPACE_ROOT, file));

        const finding = {
          id: rule.id,
          pillar: rule.pillar,
          pillarName: rule.pillarName,
          severity: rule.severity,
          description: rule.description,
          file: relPath,
          line: lineNo,
          column: colNo,
          matchedText: match[0],
          snippet: lineText.trim(),
        };

        findings.push(finding);
        stats.totalViolations++;
        stats.bySeverity[rule.severity] = (stats.bySeverity[rule.severity] || 0) + 1;
        stats.byPillar[rule.pillar] = (stats.byPillar[rule.pillar] || 0) + 1;
      }
    }
  }
}

// Ensure output directory exists and save telemetry
const outputDir = path.dirname(customOutput);
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const telemetry = {
  timestamp: new Date().toISOString(),
  targetDirectory: normalizePath(path.relative(WORKSPACE_ROOT, targetDir) || '.'),
  diffOnly,
  summary: stats,
  findings,
};

fs.writeFileSync(customOutput, JSON.stringify(telemetry, null, 2), 'utf8');

// Console rendering
if (jsonStdout) {
  console.log(JSON.stringify(telemetry, null, 2));
} else {
  console.log('======================================================================');
  console.log('LocalActive v3.0 - Phase 3 Deterministic Mechanical Scanner');
  console.log('Telemetry File:', normalizePath(path.relative(WORKSPACE_ROOT, customOutput)));
  console.log(`Files Scanned:  ${stats.totalFiles}`);
  console.log('======================================================================\n');

  if (findings.length === 0) {
    console.log('✅ ZERO VIOLATIONS DETECTED: Codebase satisfies all mechanical scanner checks.\n');
  } else {
    console.log(`⚠️  FOUND ${findings.length} POTENTIAL VIOLATION(S):\n`);
    findings.forEach((f, idx) => {
      const tag = `[${f.severity}]`.padEnd(10);
      console.log(`${(idx + 1).toString().padStart(3)}. ${tag} Pillar ${f.pillar} (${f.pillarName})`);
      console.log(`     Location: ${f.file}:${f.line}:${f.column}`);
      console.log(`     Issue:    ${f.description}`);
      console.log(`     Snippet:  ${f.snippet}`);
      console.log('');
    });

    console.log('----------------------------------------------------------------------');
    console.log('FINDINGS BY SEVERITY:');
    console.log(`  CRITICAL: ${stats.bySeverity.CRITICAL}`);
    console.log(`  HIGH:     ${stats.bySeverity.HIGH}`);
    console.log(`  MEDIUM:   ${stats.bySeverity.MEDIUM}`);
    console.log(`  LOW:      ${stats.bySeverity.LOW}`);
    console.log('----------------------------------------------------------------------\n');
  }
}

// Exit code logic
if (strictMode && stats.totalViolations > 0) {
  process.exit(1);
} else if (stats.bySeverity.CRITICAL > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
