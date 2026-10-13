#!/usr/bin/env node
/**
 * ==============================================================================
 * LocalActive v3.0 - Universal Device & Workspace Setup Engine
 * File Path: init_localactive.mjs
 * 
 * Capabilities:
 * Adapts LocalActive to any operating system (Windows, macOS, Linux) and target:
 *   1. Workspace Hub Mode (--mode workspace):
 *      Sets up the root workspace engine (AGENTS.md, .localactive/roles.yaml, workflow/).
 *   2. Project Mode (--mode project):
 *      Scaffolds a child app (contracts/, .agent-state.json, generated-documents/).
 *   3. Complete Mode (--mode all, default):
 *      Scaffolds both workspace orchestration and verification tooling.
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = __dirname;

const args = process.argv.slice(2);
let targetDir = process.cwd();
let mode = 'all'; // 'workspace', 'project', or 'all'
let forceOverwrite = false;
let projectName = '';

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if ((arg === '--target' || arg === '-t') && args[i + 1]) {
    targetDir = path.resolve(args[i + 1]);
    i++;
  } else if ((arg === '--mode' || arg === '-m') && args[i + 1]) {
    mode = args[i + 1].toLowerCase();
    i++;
  } else if (arg === '--force' || arg === '-f') {
    forceOverwrite = true;
  } else if ((arg === '--name' || arg === '-n') && args[i + 1]) {
    projectName = args[i + 1];
    i++;
  } else if (arg === '--help' || arg === '-h') {
    printHelp();
    process.exit(0);
  } else if (!arg.startsWith('-') && !targetDir) {
    targetDir = path.resolve(arg);
  }
}

if (!projectName) {
  projectName = path.basename(targetDir);
}

function printHelp() {
  console.log(`
LocalActive v3.0 Universal Device & Project Initializer

Usage:
  node init_localactive.mjs [options] [target_path]

Options:
  --target, -t <dir>     Target directory where LocalActive is deployed (default: current working directory)
  --mode, -m <mode>      Installation mode: 'workspace', 'project', or 'all' (default: all)
  --name, -n <name>      Project name for template interpolation (default: folder basename)
  --force, -f            Overwrite existing files if present
  --help, -h             Show this help screen
`);
}

function normalizePath(p) {
  return p.split(path.sep).join('/');
}

console.log('======================================================================');
console.log('LocalActive v3.0 - Universal Device & Workspace Setup Engine');
console.log('Platform:         ', `${process.platform} (${process.arch})`);
console.log('Target Directory: ', targetDir);
console.log('Target Name:      ', projectName);
console.log('Install Mode:     ', mode.toUpperCase());
console.log('Overwrite Mode:   ', forceOverwrite ? 'ENABLED (Force)' : 'SAFE (Preserve existing)');
console.log('======================================================================\n');

const isWorkspace = mode === 'workspace' || mode === 'all';
const isProject = mode === 'project' || mode === 'all';

// 1. Directory Tree Scaffolding
const targetDirs = [];

if (isWorkspace) {
  targetDirs.push(
    '.localactive',
    '.localactive/schemas',
    'workflow',
    'workflow/prompts',
    'workflow/templates',
    'scripts',
    'scripts/verification',
    'Repo',
    'Repo/Active'
  );
}

if (isProject) {
  targetDirs.push(
    'contracts',
    'scripts',
    'scripts/verification',
    'generated-documents',
    'generated-documents/context',
    'generated-documents/context/contracts',
    'generated-documents/context/ledgers',
    'generated-documents/plans',
    'generated-documents/issues',
    'generated-documents/handoffs',
    'generated-documents/audits',
    'generated-documents/test-reports',
    'generated-documents/gaps'
  );
}

console.log('>>> [1/4] Scaffolding directory tree...');
for (const relDir of [...new Set(targetDirs)]) {
  const fullPath = path.join(targetDir, relDir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
    console.log(`  + Created: ${relDir}/`);
  }
}
console.log('✓ Directories ready.\n');

// 2. Unpack Assets
console.log('>>> [2/4] Deploying LocalActive governance & workflow assets...');
let installedCount = 0;
let preservedCount = 0;

const today = new Date().toISOString().split('T')[0];
const timestamp = new Date().toISOString();

function copyFileSafe(srcRel, destRel, isExecutable = false, interpolate = false) {
  const src = path.join(REPO_ROOT, srcRel);
  const dest = path.join(targetDir, destRel);

  if (!fs.existsSync(src)) return;

  const parent = path.dirname(dest);
  if (!fs.existsSync(parent)) {
    fs.mkdirSync(parent, { recursive: true });
  }

  if (fs.existsSync(dest) && !forceOverwrite) {
    preservedCount++;
    return;
  }

  let content = fs.readFileSync(src, 'utf8');

  if (interpolate) {
    content = content
      .replaceAll('{{project_name}}', projectName)
      .replaceAll('{{current_date, e.g., 2026-10-13}}', today)
      .replaceAll('{{iso_timestamp, e.g., 2026-10-13T00:00:00Z}}', timestamp)
      .replaceAll('{{initial_commit_hash}}', '0000000')
      .replaceAll('{{initial_git_hash}}', '0000000');
  }

  fs.writeFileSync(dest, content, 'utf8');
  installedCount++;

  if (isExecutable && process.platform !== 'win32') {
    try {
      fs.chmodSync(dest, 0o755);
    } catch (err) {
      console.warn(`  Warning: Could not set permission on ${destRel}: ${err.message}`);
    }
  }

  console.log(`  ✓ Installed: ${destRel}`);
}

// Workspace Assets
if (isWorkspace) {
  copyFileSafe('AGENTS.md', 'AGENTS.md');
  copyFileSafe('.localactive/roles.yaml', '.localactive/roles.yaml');
  copyFileSafe('.localactive/schemas/agent-state.schema.json', '.localactive/schemas/agent-state.schema.json');
  copyFileSafe('workflow/00_master_prompt_index.md', 'workflow/00_master_prompt_index.md');

  // Copy all 18 prompts
  const promptsDir = path.join(REPO_ROOT, 'workflow/prompts');
  if (fs.existsSync(promptsDir)) {
    for (const p of fs.readdirSync(promptsDir)) {
      copyFileSafe(path.join('workflow/prompts', p), path.join('workflow/prompts', p));
    }
  }

  // Copy workflow templates
  const wfTemplatesDir = path.join(REPO_ROOT, 'workflow/templates');
  if (fs.existsSync(wfTemplatesDir)) {
    for (const t of fs.readdirSync(wfTemplatesDir)) {
      copyFileSafe(path.join('workflow/templates', t), path.join('workflow/templates', t));
    }
  }

  copyFileSafe('scripts/registry.json', 'scripts/registry.json');
  copyFileSafe('scripts/README.md', 'scripts/README.md');
  copyFileSafe('init_localactive.mjs', 'scripts/init_localactive.mjs', true);
}

// Project & Verification Assets
if (isProject || isWorkspace) {
  copyFileSafe('scripts/verification/run_all_tests.mjs', 'scripts/verification/run_all_tests.mjs', true);
  copyFileSafe('scripts/verification/run_all_tests.sh', 'scripts/verification/run_all_tests.sh', true);
  copyFileSafe('scripts/verification/run_all_tests.bat', 'scripts/verification/run_all_tests.bat');
  copyFileSafe('scripts/verification/check_contract_sync.mjs', 'scripts/verification/check_contract_sync.mjs', true);
  copyFileSafe('scripts/verification/localactive_scan.mjs', 'scripts/verification/localactive_scan.mjs', true);
}

if (isProject) {
  copyFileSafe('contracts/data_shapes.ts', 'contracts/data_shapes.ts');
  copyFileSafe('contracts/data_shapes.ts', 'generated-documents/context/contracts/data_shapes.ts');
  copyFileSafe('templates/agent-state.json', '.agent-state.json', false, true);
  copyFileSafe('templates/living-context.template.md', 'generated-documents/context/living_context.md', false, true);
  copyFileSafe('templates/living-context.template.md', 'generated-documents/context/living_context.template.md', false, true);
}

console.log(`Unpack complete: ${installedCount} installed, ${preservedCount} existing preserved.\n`);

// 3. Configure .gitignore
console.log('>>> [3/4] Wiring .gitignore boundaries...');
const gitignorePath = path.join(targetDir, '.gitignore');
const GITIGNORE_MARKER = '# --- LocalActive v3.0 Lifecycle Boundaries ---';
const GITIGNORE_BLOCK = `
${GITIGNORE_MARKER}
# Track permanent architectural memory and plans
!generated-documents/context/
!generated-documents/plans/
!generated-documents/issues/

# Ignore ephemeral session context, test telemetry, friction, and audits
generated-documents/handoffs/
generated-documents/audits/
generated-documents/test-reports/
generated-documents/gaps/
generated-documents/archives/
node_modules/
.idea/
`;

let currentGitignore = '';
if (fs.existsSync(gitignorePath)) {
  currentGitignore = fs.readFileSync(gitignorePath, 'utf8');
}

if (!currentGitignore.includes(GITIGNORE_MARKER)) {
  const updatedGitignore = currentGitignore
    ? `${currentGitignore.trimEnd()}\n\n${GITIGNORE_BLOCK.trim()}\n`
    : `${GITIGNORE_BLOCK.trim()}\n`;

  fs.writeFileSync(gitignorePath, updatedGitignore, 'utf8');
  console.log('  ✓ Updated .gitignore.');
} else {
  console.log('  ✓ .gitignore already configured.');
}

// 4. Script Permissions Verification
console.log('\n>>> [4/4] Setting verification script permissions...');
const scriptsToCheck = [
  'scripts/verification/run_all_tests.sh',
  'scripts/verification/run_all_tests.mjs',
  'scripts/verification/check_contract_sync.mjs',
  'scripts/verification/localactive_scan.mjs',
  'scripts/init_localactive.mjs',
];

for (const s of scriptsToCheck) {
  const full = path.join(targetDir, s);
  if (fs.existsSync(full) && process.platform !== 'win32') {
    try {
      fs.chmodSync(full, 0o755);
      console.log(`  ✓ 0755: ${s}`);
    } catch (err) {
      console.warn(`  Warning: Could not set permission on ${s}: ${err.message}`);
    }
  }
}

console.log('\n======================================================================');
console.log('🎉 LOCALACTIVE v3.0 SETUP COMPLETE');
console.log('======================================================================');
console.log(`Workspace Path: ${targetDir}`);
console.log(`Ready to adapt to any device and power AI agent pair programming.`);
console.log('======================================================================\n');
