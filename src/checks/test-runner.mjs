import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readJsonSafe } from '../core/fs.mjs';
import { DEFAULT_CONFIG } from '../core/config.mjs';

const MAX_OUTPUT_CHARS = 4000;
const DEFAULT_TIMEOUT_MS = 300_000;

function tailOutput(text) {
  const str = String(text ?? '');
  if (str.length <= MAX_OUTPUT_CHARS) {
    return str;
  }
  return str.slice(str.length - MAX_OUTPUT_CHARS);
}

function normalizeCustomCommand(entry) {
  if (Array.isArray(entry) && entry.length > 0 && typeof entry[0] === 'string' && entry[0].trim()) {
    const cmd = entry[0];
    const args = entry.slice(1).map((a) => String(a));
    const label = [cmd, ...args].join(' ').trim();
    return { label, cmd, args };
  }
  if (entry && typeof entry === 'object' && typeof entry.cmd === 'string' && entry.cmd.trim()) {
    const cmd = entry.cmd;
    const args = Array.isArray(entry.args) ? entry.args.map((a) => String(a)) : [];
    const label =
      typeof entry.label === 'string' && entry.label.trim()
        ? entry.label.trim()
        : [cmd, ...args].join(' ').trim();
    return { label, cmd, args };
  }
  return null;
}

export function detectTestCommands(rootDir, config = DEFAULT_CONFIG) {
  if (Array.isArray(config?.testCommands)) {
    return config.testCommands.map(normalizeCustomCommand).filter(Boolean);
  }

  const detected = [];

  // Node (package.json)
  const pkgPath = path.join(rootDir, 'package.json');
  const pkgRes = readJsonSafe(pkgPath);
  if (pkgRes.ok && pkgRes.data && typeof pkgRes.data.scripts?.test === 'string') {
    const testScript = pkgRes.data.scripts.test.trim();
    if (testScript.length > 0 && !/no test specified/i.test(testScript)) {
      detected.push({ label: 'npm test', cmd: 'npm', args: ['test'] });
    }
  }

  // Rust (Cargo.toml)
  if (fs.existsSync(path.join(rootDir, 'Cargo.toml'))) {
    detected.push({ label: 'cargo test', cmd: 'cargo', args: ['test'] });
  }

  // Python (pyproject.toml / pytest.ini / setup.py / setup.cfg)
  const pythonMarkers = ['pyproject.toml', 'pytest.ini', 'setup.py', 'setup.cfg'];
  if (pythonMarkers.some((marker) => fs.existsSync(path.join(rootDir, marker)))) {
    detected.push({ label: 'pytest', cmd: 'pytest', args: [] });
  }

  // Go (go.mod)
  if (fs.existsSync(path.join(rootDir, 'go.mod'))) {
    detected.push({ label: 'go test', cmd: 'go', args: ['test', './...'] });
  }

  return detected;
}

export function runTests(rootDir, config = DEFAULT_CONFIG) {
  const commands = detectTestCommands(rootDir, config);
  if (commands.length === 0) {
    return { status: 'skipped', runs: [] };
  }

  const runs = [];

  for (const { label, cmd, args } of commands) {
    const start = Date.now();
    try {
      const stdout = execFileSync(cmd, args, {
        cwd: rootDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: DEFAULT_TIMEOUT_MS,
      });
      runs.push({
        label,
        ok: true,
        exitCode: 0,
        durationMs: Date.now() - start,
        output: tailOutput(stdout),
      });
    } catch (err) {
      const stdout = typeof err?.stdout === 'string' ? err.stdout : err?.stdout?.toString('utf8') ?? '';
      const stderr = typeof err?.stderr === 'string' ? err.stderr : err?.stderr?.toString('utf8') ?? '';
      const combined = [stdout, stderr].filter(Boolean).join(stdout && stderr ? '\n' : '');
      const output = tailOutput(combined || (err instanceof Error ? err.message : String(err)));
      const exitCode = typeof err?.status === 'number' ? err.status : 1;

      runs.push({
        label,
        ok: false,
        exitCode,
        durationMs: Date.now() - start,
        output,
      });
    }
  }

  const status = runs.every((r) => r.ok) ? 'pass' : 'fail';
  return { status, runs };
}
