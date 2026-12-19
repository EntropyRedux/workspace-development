# Relay Core Engine (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-engineer `workspace-development` into `relay`, a zero-dependency Node >= 20 multi-agent workspace engine with a plain-file `.relay/` bus, modular RulePack/HarnessAdapter/Companion registries, session-baseline role guards, fast `<200ms` snapshots, role-isolated briefs, and an AI Studio prototype bridge.

**Architecture:** All runtime logic lives under `src/` in small, focused ESM modules (`.mjs`) with a single `templates/` source of truth and a thin CLI entrypoint at `bin/relay.mjs`. Three runtime-validated extension seams (`RulePack`, `HarnessAdapter`, `Companion`) keep Core decoupled from external harnesses (Antigravity, OpenCode, Kilo, Cline, Omarchy) and companion tools (CNTXT). Every subsystem is verified by Node's built-in `node --test` runner with zero external runtime dependencies.

**Tech Stack:** Node.js >= 20 (ESM `.mjs`, `node:fs`, `node:path`, `node:crypto`, `node:child_process`, `node:test`, `node:assert/strict`), zero runtime npm dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-modular-multi-agent-relay-design.md`

## Global Constraints

- **Runtime & dependencies:** Node.js >= 20 ESM, zero runtime npm dependencies, zero `node_modules` required to run `relay` or `node --test`.
- **Naming:** CLI command `relay` (`bin/relay.mjs`), target repo directory `.relay/`, inline suppression tag `// relay-ignore <RULE-ID>: <reason>`, AGENTS.md markers `<!-- relay:start -->` and `<!-- relay:end -->`.
- **Public/private hygiene:** Zero hardcoded host paths, usernames, personal client protocols (Project Odin, Mercor, local CNTXT paths), or `[cite:]` artifacts in any tracked file. Personal rules load strictly from gitignored overlays (`.relay/local.md` or `~/.config/relay/local.md`).
- **Single source of truth:** All scaffold templates live exclusively under `templates/` (no duplicate copies).
- **Performance:** `relay snapshot` completes in `<200ms` on a typical repo by combining fast git/contract queries, a diff-scoped live scanner run, and cached `last-verify.json` telemetry.
- **Safety:** Never use shell string interpolation (`execSync` with unescaped args); always use `execFileSync` with argument arrays. Never clobber pre-existing `AGENTS.md`, `.gitignore`, `.localactive/`, or `generated-documents/` on `relay init`.

## Review Focus

1. **Unborn `HEAD` / non-git directories:** Running `relay snapshot`, `relay brief`, or `relay verify` inside a non-git folder or a fresh `git init` repo with zero commits must degrade cleanly instead of crashing on `git diff HEAD`. *(Pinned in Task 1 & Task 6)*
2. **Uncommitted handoffs across roles:** When `Prod` leaves dirty files in `src/` without committing and `Auditor` starts via `relay brief auditor` and writes `.relay/handoffs/audit.md`, `relay verify --role auditor` must check only the post-baseline delta and pass. *(Pinned in Task 4 & Task 6)*
3. **Inline suppression strictness & placement:** `// relay-ignore <RULE-ID>` without `: <reason>` must NOT suppress a violation; `// relay-ignore <RULE-ID>: <reason>` on the same line or the immediately preceding line must suppress both single-line and multi-line matches. *(Pinned in Task 3)*
4. **CRLF line endings & POSIX path normalization:** Multi-line scanner `line:col` offsets and idempotent `AGENTS.md` marker updates must remain exact on `\r\n` files and cross-platform separators. *(Pinned in Task 3 & Task 5)*
5. **Idempotent adoption of existing repos:** Running `relay init` twice on a repo with existing `AGENTS.md`, `.gitignore`, and legacy `.localactive/` must keep user content intact, avoid duplicate blocks or `.gitignore` lines, and leave `.localactive/` untouched. *(Pinned in Task 5)*

---

### Task 1: Repo Cleanup, Package Manifest & Core Utilities

**Files:**
- Delete: legacy v3.0 files (`init_localactive.mjs`, `install.bat`, `install.sh`, `localactive-v3.0.zip`, `pack.bat`, `pack.mjs`, `pack.sh`, `setup.bat`, `setup.sh`, `AGENTS.md`, `contracts/`, `.localactive/`, `scripts/`, `templates/`, `workflow/`) — already preserved on git tag `v3.0-archive`.
- Modify: `package.json`, `.gitignore`
- Create: `src/core/fs.mjs`, `src/core/git.mjs`, `src/core/config.mjs`, `src/core/clipboard.mjs`
- Test: `tests/core.test.mjs`

**Interfaces:**
- Consumes: Node built-ins only.
- Produces:
  - `src/core/fs.mjs`:
    - `toPosix(filePath: string) -> string`
    - `sha256Text(text: string) -> string`
    - `sha256File(filePath: string) -> string | null`
    - `matchesGlob(relPath: string, pattern: string) -> boolean`
    - `matchesAnyGlob(relPath: string, patterns: string[]) -> boolean`
    - `walkFiles(rootDir: string, opts?: { ignoreDirs?: string[], ignoreGlobs?: string[], extensions?: string[] }) -> string[]` (returns sorted repo-relative POSIX paths)
    - `ensureDir(dirPath: string) -> void`
    - `readJsonSafe(filePath: string) -> { ok: true, data: any } | { ok: false, error: string, missing?: boolean }`
    - `writeJson(filePath: string, value: any) -> void`
  - `src/core/git.mjs`:
    - `getGitState(rootDir: string) -> { isGitRepo: boolean, hasCommits: boolean, branch: string | null, head: string | null, staged: string[], modified: string[], untracked: string[], deleted: string[], changedFiles: string[] }`
  - `src/core/config.mjs`:
    - `DEFAULT_CONFIG` (constant with `packs: ['core']`, `adapter: 'generic'`, `contextMaxLines: 150`, `learningsBriefLines: 80`, `contractPath: '.relay/memory/contracts/data_shapes.ts'`, `contractMirrors: []`, `ignoreGlobs: [...]`, `allowlist: []`, `testCommands: null`)
    - `loadConfig(rootDir: string) -> { config: RelayConfig, configPath: string, exists: boolean, warnings: string[] }`
  - `src/core/clipboard.mjs`:
    - `copyToClipboard(text: string) -> { ok: boolean, tool?: string, error?: string }`

- [ ] **Step 1: Remove legacy v3.0 files and update `package.json` and `.gitignore`**

Replace `package.json` with zero-dependency ESM manifest:
- `"name": "relay-workspace"`, `"version": "1.0.0"`, `"type": "module"`, `"engines": { "node": ">=20.0.0" }`, `"bin": { "relay": "./bin/relay.mjs" }`, `"scripts": { "test": "node --test" }`, zero `dependencies` / `devDependencies`.
Update `.gitignore` to ignore `.relay/state/`, `.relay/handoffs/`, `.relay/local.md`, `HANDOFF.md`, `node_modules/`.
Remove all tracked v3.0 legacy files listed above (keeping `docs/superpowers/` intact).

- [ ] **Step 2: Write failing tests in `tests/core.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { toPosix, matchesGlob, walkFiles, sha256File } from '../src/core/fs.mjs';
import { getGitState } from '../src/core/git.mjs';
import { loadConfig, DEFAULT_CONFIG } from '../src/core/config.mjs';

test('toPosix normalizes backslashes and matchesGlob handles *, **, and ?', () => {
  assert.equal(toPosix('src\\ui\\Button.tsx'), 'src/ui/Button.tsx');
  assert.equal(matchesGlob('tests/unit/a.test.mjs', 'tests/**'), true);
  assert.equal(matchesGlob('src/foo/bar.test.ts', '**/*.test.*'), true);
  assert.equal(matchesGlob('src/app.ts', 'tests/**'), false);
  assert.equal(matchesGlob('.relay/handoffs/audit.md', '.relay/handoffs/audit.md'), true);
});

test('getGitState degrades cleanly in non-git dir and unborn HEAD git repo', () => {
  const nonGit = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-nongit-'));
  const nonGitState = getGitState(nonGit);
  assert.equal(nonGitState.isGitRepo, false);
  assert.deepEqual(nonGitState.changedFiles, []);

  const unborn = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-unborn-'));
  execFileSync('git', ['init'], { cwd: unborn, stdio: 'ignore' });
  fs.writeFileSync(path.join(unborn, 'index.js'), 'export const x = 1;\n');
  const unbornState = getGitState(unborn);
  assert.equal(unbornState.isGitRepo, true);
  assert.equal(unbornState.hasCommits, false);
  assert.equal(unbornState.head, null);
  assert.deepEqual(unbornState.untracked, ['index.js']);
  assert.deepEqual(unbornState.changedFiles, ['index.js']);
});

test('loadConfig merges defaults and surfaces malformed JSON warning without crashing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-cfg-'));
  const def = loadConfig(dir);
  assert.equal(def.exists, false);
  assert.equal(def.config.contextMaxLines, DEFAULT_CONFIG.contextMaxLines);

  fs.mkdirSync(path.join(dir, '.relay'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.relay/config.json'), '{ bad json');
  const bad = loadConfig(dir);
  assert.equal(bad.warnings.length > 0, true);
  assert.equal(bad.config.contextMaxLines, 150);
});

test('walkFiles respects ignoreDirs, ignoreGlobs, and extensions', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-walk-'));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'node_modules/pkg'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/a.ts'), 'export const a = 1;');
  fs.writeFileSync(path.join(dir, 'src/a.txt'), 'skip');
  fs.writeFileSync(path.join(dir, 'node_modules/pkg/b.ts'), 'skip');
  const files = walkFiles(dir, { extensions: ['.ts'] });
  assert.deepEqual(files, ['src/a.ts']);
  assert.equal(sha256File(path.join(dir, 'src/a.ts')).length, 64);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `node --test tests/core.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/core/fs.mjs`.

- [ ] **Step 4: Implement `src/core/fs.mjs`, `src/core/git.mjs`, `src/core/config.mjs`, `src/core/clipboard.mjs`**

- `src/core/fs.mjs`: implement glob-to-RegExp conversion handling `**/` (zero or more directory segments), `**`, `*` (non-slash), `?`, and escaping regex metacharacters. Normalize all paths with `/`.
- `src/core/git.mjs`: use `execFileSync('git', ...)` with `cwd: rootDir` and `stdio: ['ignore', 'pipe', 'pipe']`. Detect repo with `rev-parse --is-inside-work-tree`, HEAD with `rev-parse --short HEAD` (catching unborn HEAD -> `hasCommits: false, head: null`), branch with `symbolic-ref --short HEAD` fallback, and dirty/untracked/deleted files via `git status --porcelain=v1 -uall`.
- `src/core/config.mjs`: deep-merge user `.relay/config.json` onto `DEFAULT_CONFIG`, ensuring `packs` always includes `'core'` (deduplicated).
- `src/core/clipboard.mjs`: probe candidate binaries (`wl-copy`, `xclip -selection clipboard`, `xsel --clipboard --input`, `pbcopy`, `clip.exe`) using `execFileSync` with `input: text`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test tests/core.test.mjs`
Expected: PASS (all 4 tests passing).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(core): replace v3.0 files and add zero-dep fs, git, config, and clipboard utilities"
```

---

### Task 2: Plug-In Extension Seams (`RulePack`, `HarnessAdapter`, `Companion`)

**Files:**
- Create: `src/checks/pack-registry.mjs`, `src/adapters/interface.mjs`, `src/adapters/registry.mjs`, `src/adapters/generic.mjs`, `src/companions/interface.mjs`, `src/companions/registry.mjs`
- Test: `tests/registries.test.mjs`

**Interfaces:**
- Consumes: `src/core/fs.mjs`
- Produces:
  - `src/checks/pack-registry.mjs`:
    - `validatePack(pack: RulePack) -> RulePack` (throws TypeError if `id`, `description`, `languages[]`, or `rules[]` with `{ id, severity, description, match|regex }` invalid)
    - `registerPack(pack: RulePack) -> void`
    - `getPack(id: string) -> RulePack | undefined`
    - `getPacks(ids: string[]) -> RulePack[]`
    - `listPacks() -> RulePack[]`
    - `resetPacks() -> void`
  - `src/adapters/interface.mjs`:
    - `validateAdapter(adapter: HarnessAdapter) -> HarnessAdapter` (requires `{ id, description, detect(dir), install(dir, ctx) }`, optional `formatBrief?(role, text)`, `launchCommand?(role, opts)`)
  - `src/adapters/registry.mjs`:
    - `registerAdapter(adapter)`, `getAdapter(id)`, `listAdapters()`, `detectAdapters(dir)`
  - `src/adapters/generic.mjs`:
    - `genericAdapter`: `{ id: 'generic', description: 'Cross-tool AGENTS.md + plain-file .relay/ bus', detect: () => true, install(dir, ctx), formatBrief(role, text) }` (auto-registered on import of `registry.mjs`)
  - `src/companions/interface.mjs`:
    - `validateCompanion(companion: Companion) -> Companion` (requires `{ id, description, detect(dir) }`, optional `onHandoff?(role, content, ctx)`, `onBrief?(role, content, ctx)`, `readUserInbox?(dir, ctx)`)
  - `src/companions/registry.mjs`:
    - `registerCompanion(companion)`, `getCompanion(id)`, `listCompanions()`, `detectCompanions(dir)`, `resetCompanions()`

- [ ] **Step 1: Write failing tests in `tests/registries.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerPack, getPacks, listPacks, resetPacks } from '../src/checks/pack-registry.mjs';
import { registerAdapter, getAdapter, listAdapters } from '../src/adapters/registry.mjs';
import { registerCompanion, detectCompanions, resetCompanions } from '../src/companions/registry.mjs';

test('pack registry validates and retrieves registered packs', () => {
  resetPacks();
  assert.throws(() => registerPack({ id: '' }), /id/i);
  registerPack({
    id: 'custom-rust',
    description: 'Rust checks',
    languages: ['rs'],
    rules: [{ id: 'RS-UNWRAP', severity: 'HIGH', description: 'Avoid unwrap', regex: /\.unwrap\(\)/g }],
  });
  assert.equal(getPacks(['custom-rust']).length, 1);
  assert.equal(listPacks().some(p => p.id === 'custom-rust'), true);
});

test('adapter registry ships generic adapter and validates custom adapters', () => {
  const gen = getAdapter('generic');
  assert.equal(gen.id, 'generic');
  assert.equal(gen.detect(process.cwd()), true);
  assert.throws(() => registerAdapter({ id: 'broken' }), /detect|install/i);
  assert.equal(listAdapters().some(a => a.id === 'generic'), true);
});

test('companion registry validates hooks and filters detected companions', () => {
  resetCompanions();
  assert.throws(() => registerCompanion({ id: 'bad' }), /detect/i);
  registerCompanion({
    id: 'mock-cntxt',
    description: 'Mock CNTXT companion',
    detect: (dir) => dir.endsWith('has-cntxt'),
    readUserInbox: () => 'Check dark mode spacing',
  });
  assert.equal(detectCompanions('/tmp/other').length, 0);
  const found = detectCompanions('/tmp/has-cntxt');
  assert.equal(found.length, 1);
  assert.equal(found[0].readUserInbox('/tmp/has-cntxt'), 'Check dark mode spacing');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/registries.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement the 6 registry/interface files**

Keep each registry backed by an in-memory `Map`, validating required fields and function types explicitly with `TypeError`. Auto-register `genericAdapter` in `src/adapters/registry.mjs`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/registries.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/checks/pack-registry.mjs src/adapters/ src/companions/ tests/registries.test.mjs
git commit -m "feat(plugins): add RulePack, HarnessAdapter, and Companion registries"
```

---

### Task 3: Built-In JS/TS Rule Packs & Multi-Line Static Scanner

**Files:**
- Create: `src/checks/packs/core.mjs`, `src/checks/packs/ui-presenter.mjs`, `src/checks/packs/local-first-desktop.mjs`, `src/checks/packs/web-prototype.mjs`, `src/checks/packs/index.mjs`, `src/checks/scanner.mjs`
- Test: `tests/scanner.test.mjs`

**Interfaces:**
- Consumes: `src/core/fs.mjs`, `src/checks/pack-registry.mjs`
- Produces:
  - `src/checks/packs/index.mjs`:
    - `registerBuiltinPacks() -> void` (idempotently registers `core`, `ui-presenter`, `local-first-desktop`, `web-prototype`)
  - `src/checks/scanner.mjs`:
    - `isVisualPresenter(relPath: string) -> boolean`
    - `isTestOrFixturePath(relPath: string) -> boolean`
    - `scanContent(relPath: string, content: string, opts: { packs: RulePack[], allowlist?: AllowlistEntry[], forcePresenter?: boolean }) -> Finding[]`
    - `scanRepo(rootDir: string, opts?: { packIds?: string[], files?: string[], ignoreGlobs?: string[], allowlist?: AllowlistEntry[], forcePresenter?: boolean }) -> { scannedFiles: number, findings: Finding[], summary: { total: number, bySeverity: { CRITICAL: number, HIGH: number, MEDIUM: number, LOW: number }, byPack: Record<string, number> } }`
    - `Finding`: `{ ruleId, packId, severity, description, file, line, column, snippet }`

**Built-In Pack Rules (Pinned from Spec Section 4):**
- `core`:
  - `CORE-MOCK-DATA` (`CRITICAL`): `MOCK_[A-Z0-9_]+` or `const|let|var <name>(Mock|Dummy|Fake) =` or `fake[A-Z]\w* =` outside test/mock fixtures (must NOT flag `DEFAULT_TIMEOUT_MS` or `INITIAL_RETRY_COUNT`!).
  - `CORE-DANGEROUS-EVAL` (`CRITICAL`): `eval(` or `new Function(`.
  - `CORE-UNSANITIZED-HTML` (`HIGH`): `dangerouslySetInnerHTML`.
  - `CORE-EMPTY-CATCH` (`CRITICAL`, **multi-line**): `catch (...) { /* optional whitespace/comments only */ }`.
  - `CORE-SILENT-CATCH` (`HIGH`, **multi-line**): `catch (...) { return null; }` or `catch (...) { console.(log|warn|error)(...); }`.
  - `CORE-NESTED-SCAN` (`MEDIUM`, **multi-line**): `.map/.forEach/.filter` callback directly invoking `.find/.filter/.includes/.indexOf` on another collection.
  - `CORE-UNBOUNDED-SUBSCRIBE` (`HIGH`): `.subscribe(` in a file lacking `unsubscribe` / `takeUntil` / `AbortController`.
- `ui-presenter`:
  - `UI-PRESENTER-IPC` (`CRITICAL`): `invoke(`, `invokeTauri`, `tauri.` inside presenters.
  - `UI-PRESENTER-FETCH` (`CRITICAL`): `fetch(`, `axios.` inside presenters.
  - `UI-PRESENTER-STORAGE` (`HIGH`): `localStorage.` / `sessionStorage.` inside presenters.
  - `UI-UNTINTED-PURE-COLOR` (`MEDIUM`): pure `#000000` / `#000` / `#808080` in UI files (Anti-Slop Ban List).
  - `UI-SLOP-GRADIENT` (`MEDIUM`): default purple/cyan AI-slop gradients (`from-purple-`, `to-cyan-`, `#8b5cf6`, `#a855f7` paired with `#06b6d4`/`#22d3ee`).
  - `UI-HARDCODED-HEX-SPRAWL` (`LOW`): >= 4 distinct raw hex colors in one UI component file (token discipline).
- `local-first-desktop`:
  - `DESKTOP-UNGATED-INTERVAL` (`HIGH`): `setInterval(` in non-test file lacking `experimental` / `Experimental` gating reference.
  - `DESKTOP-RAW-BRIDGE-LEAK` (`CRITICAL`): `__TAURI__` or `ipcRenderer` referenced directly outside `bridge`/`ipc`/`services` paths.
- `web-prototype`:
  - `PROTO-MOCK-IMPORT` (`HIGH`): importing from `mock`/`fixture`/`dummy` data inside non-mock UI files.
  - `PROTO-INLINE-TODO` (`LOW`): `TODO:` / `FIXME:` / `HACK:` in prototype export.
  - Plus presenter purity & anti-slop rules when scanning exported components.

- [ ] **Step 1: Write failing tests in `tests/scanner.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerBuiltinPacks } from '../src/checks/packs/index.mjs';
import { getPacks } from '../src/checks/pack-registry.mjs';
import { scanContent } from '../src/checks/scanner.mjs';

registerBuiltinPacks();

test('core pack catches multi-line empty catch with accurate CRLF line:col and ignores DEFAULT_TIMEOUT_MS', () => {
  const code = [
    'export const DEFAULT_TIMEOUT_MS = 5000;',
    'export function load() {',
    '  try {',
    '    return run();',
    '  } catch (err) {',
    '    // swallowed',
    '  }',
    '}',
  ].join('\r\n');
  const findings = scanContent('src/service.ts', code, { packs: getPacks(['core']) });
  assert.equal(findings.some(f => f.ruleId === 'CORE-MOCK-DATA'), false);
  const emptyCatch = findings.find(f => f.ruleId === 'CORE-EMPTY-CATCH');
  assert.ok(emptyCatch);
  assert.equal(emptyCatch.line, 5);
  assert.equal(emptyCatch.column, 5);
});

test('inline relay-ignore requires non-empty reason and works on preceding or same line', () => {
  const withoutReason = 'const x = eval("1+1"); // relay-ignore CORE-DANGEROUS-EVAL\n';
  const f1 = scanContent('src/a.ts', withoutReason, { packs: getPacks(['core']) });
  assert.equal(f1.length, 1);

  const withReasonAbove = [
    '// relay-ignore CORE-EMPTY-CATCH: intentional optional cleanup',
    'try { cleanup(); } catch (e) {',
    '}',
  ].join('\n');
  const f2 = scanContent('src/a.ts', withReasonAbove, { packs: getPacks(['core']) });
  assert.equal(f2.length, 0);
});

test('ui-presenter pack checks presenters and forcePresenter mode covers plain .tsx files', () => {
  const code = 'export function Card() { fetch("/api"); return <div style={{ color: "#000000" }} />; }\n';
  const normal = scanContent('src/Card.tsx', code, { packs: getPacks(['ui-presenter']) });
  assert.equal(normal.some(f => f.ruleId === 'UI-PRESENTER-FETCH'), false);

  const forced = scanContent('src/Card.tsx', code, { packs: getPacks(['ui-presenter']), forcePresenter: true });
  assert.equal(forced.some(f => f.ruleId === 'UI-PRESENTER-FETCH'), true);
  assert.equal(forced.some(f => f.ruleId === 'UI-UNTINTED-PURE-COLOR'), true);
});

test('allowlist suppresses matching rule+glob pairs', () => {
  const code = 'const x = eval("1");\n';
  const findings = scanContent('src/legacy/calc.js', code, {
    packs: getPacks(['core']),
    allowlist: [{ ruleId: 'CORE-DANGEROUS-EVAL', path: 'src/legacy/**' }],
  });
  assert.equal(findings.length, 0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/scanner.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement `src/checks/packs/*` and `src/checks/scanner.mjs`**

In `scanner.mjs`:
- Normalize `\r\n` -> `\n` before computing line-start offset tables so `offsetToLineCol(index)` works identically on LF and CRLF files.
- Run each rule's global regex (or custom `match(content, ctx)` function) against full normalized file text so multi-line constructs match naturally.
- Check inline suppression by matching `/\/\/\s*relay-ignore\s+([A-Z0-9_-]+)\s*:\s*(\S.*)/` on `lines[line - 1]` or `lines[line - 2]` (also support `/* relay-ignore RULE-ID: reason */` for JSX).
- Skip suppressed or config-allowlisted hits before pushing to `findings`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/scanner.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/checks/packs/ src/checks/scanner.mjs tests/scanner.test.mjs
git commit -m "feat(scanner): add built-in JS/TS rule packs and multi-line scanner with relay-ignore"
```

---

### Task 4: Contract Sync, Session-Baseline Role Guard & Polyglot Test Runner

**Files:**
- Create: `src/checks/contract-sync.mjs`, `src/checks/role-guard.mjs`, `src/checks/test-runner.mjs`
- Test: `tests/checks.test.mjs`

**Interfaces:**
- Consumes: `src/core/fs.mjs`, `src/core/git.mjs`, `src/core/config.mjs`
- Produces:
  - `src/checks/contract-sync.mjs`:
    - `inspectContractSymbols(filePath: string) -> { exists: boolean, sha256: string | null, schemas: string[], types: string[] }`
    - `checkContractSync(rootDir: string, config: RelayConfig) -> { status: 'pass' | 'fail' | 'skipped', reason?: string, canonicalPath?: string, sha256?: string, schemas: string[], types: string[], mirrorMismatches: Array<{ path: string, expected: string, actual: string }>, adHocRedeclares: Array<{ file: string, line: number, symbol: string }> }`
  - `src/checks/role-guard.mjs`:
    - `loadRoles(rootDir: string) -> Record<string, { allow: string[], deny?: string[] }>`
    - `captureSessionBaseline(rootDir: string, role: string) -> SessionBaseline` (writes `.relay/state/session.json` with `{ role, capturedAt, head, files: Record<posixRelPath, sha256 | 'DELETED'> }` covering all git changed/untracked files AND all existing `.relay/handoffs/*` files)
    - `computeDeltaSinceBaseline(rootDir: string, baseline: SessionBaseline | null) -> { mode: 'session-baseline' | 'git-status', changedFiles: string[] }`
    - `checkRoleGuard(rootDir: string, role: string) -> { status: 'pass' | 'fail', role: string, mode: string, checkedFiles: string[], violations: Array<{ file: string, reason: string }> }`
  - `src/checks/test-runner.mjs`:
    - `detectTestCommands(rootDir: string, config: RelayConfig) -> Array<{ label: string, cmd: string, args: string[] }>`
    - `runTests(rootDir: string, config: RelayConfig) -> { status: 'pass' | 'fail' | 'skipped', runs: Array<{ label: string, ok: boolean, exitCode: number, durationMs: number, output: string }> }`

- [ ] **Step 1: Write failing tests in `tests/checks.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { checkContractSync } from '../src/checks/contract-sync.mjs';
import { captureSessionBaseline, checkRoleGuard } from '../src/checks/role-guard.mjs';
import { detectTestCommands } from '../src/checks/test-runner.mjs';
import { DEFAULT_CONFIG } from '../src/core/config.mjs';

test('checkContractSync skips cleanly when contract is absent and catches mirror drift + ad-hoc redeclares', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-contract-'));
  const skipped = checkContractSync(dir, DEFAULT_CONFIG);
  assert.equal(skipped.status, 'skipped');

  fs.mkdirSync(path.join(dir, '.relay/memory/contracts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  const contract = 'export const ItemSchema = {};\nexport type Item = { id: string };\n';
  fs.writeFileSync(path.join(dir, '.relay/memory/contracts/data_shapes.ts'), contract);
  fs.writeFileSync(path.join(dir, 'mirror.ts'), contract + '// drift\n');
  fs.writeFileSync(path.join(dir, 'src/dup.ts'), 'export interface Item { id: number }\n');

  const res = checkContractSync(dir, { ...DEFAULT_CONFIG, contractMirrors: ['mirror.ts'] });
  assert.equal(res.status, 'fail');
  assert.equal(res.mirrorMismatches.length, 1);
  assert.equal(res.adHocRedeclares.length, 1);
  assert.equal(res.adHocRedeclares[0].symbol, 'Item');
});

test('role-guard honors uncommitted handoff baseline: pre-existing dirty src does not fail auditor', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-rg-'));
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.relay/handoffs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const v = 1;\n');
  fs.writeFileSync(path.join(dir, '.gitignore'), '.relay/state/\n.relay/handoffs/\n');
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });

  // Prod leaves uncommitted edit in src/app.ts
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const v = 2;\n');

  // Auditor starts session (snapshots dirty files + handoffs) and writes only audit.md
  captureSessionBaseline(dir, 'auditor');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# Audit findings\n');
  const passRes = checkRoleGuard(dir, 'auditor');
  assert.equal(passRes.status, 'pass');
  assert.deepEqual(passRes.checkedFiles, ['.relay/handoffs/audit.md']);

  // If auditor then edits src/app.ts, role-guard catches it
  fs.writeFileSync(path.join(dir, 'src/app.ts'), 'export const v = 3;\n');
  const failRes = checkRoleGuard(dir, 'auditor');
  assert.equal(failRes.status, 'fail');
  assert.equal(failRes.violations[0].file, 'src/app.ts');
});

test('prod ACL allows tests/** edits and blocks .relay/handoffs/audit.md', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-prod-acl-'));
  fs.mkdirSync(path.join(dir, '.relay/handoffs'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  captureSessionBaseline(dir, 'prod');
  fs.writeFileSync(path.join(dir, 'tests/foo.test.mjs'), '// ok\n');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# illegal\n');
  const res = checkRoleGuard(dir, 'prod');
  assert.equal(res.status, 'fail');
  assert.deepEqual(res.violations.map(v => v.file), ['.relay/handoffs/audit.md']);
});

test('detectTestCommands detects Node, Rust, Python, Go, and respects custom testCommands', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-poly-'));
  fs.writeFileSync(path.join(dir, 'Cargo.toml'), '[package]\nname="x"\n');
  fs.writeFileSync(path.join(dir, 'go.mod'), 'module x\n');
  const cmds = detectTestCommands(dir, DEFAULT_CONFIG);
  assert.equal(cmds.some(c => c.cmd === 'cargo'), true);
  assert.equal(cmds.some(c => c.cmd === 'go'), true);

  const custom = detectTestCommands(dir, { ...DEFAULT_CONFIG, testCommands: [['node', '--version']] });
  assert.equal(custom.length, 1);
  assert.equal(custom[0].cmd, 'node');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/checks.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement `src/checks/contract-sync.mjs`, `src/checks/role-guard.mjs`, `src/checks/test-runner.mjs`**

- In `role-guard.mjs`, embed default ACLs matching Spec Section 7:
  - `prod`: `allow: ['**']`, `deny: ['.relay/handoffs/audit.md']`
  - `auditor`: `allow: ['.relay/handoffs/audit.md']`, `deny: []`
  - `tester`: `allow: ['tests/**', '**/__tests__/**', '**/*.test.*', '**/*.spec.*', '.relay/handoffs/tests.md', 'scripts/verification/**']`, `deny: []`
  Load overrides from `.relay/roles.json` when present. Always ignore `.relay/state/**` in delta checks so `session.json`/`snapshot.json`/`last-verify.json` never trip ACLs.
  For non-git repos (no git status), scan current files in the workspace + `.relay/handoffs/*` when computing baseline & delta.
- In `test-runner.mjs`, ignore Node's default `"Error: no test specified"` placeholder in `package.json`. Run each command with `execFileSync` (capturing stdout+stderr, bounded to last 4000 chars).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/checks.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/checks/contract-sync.mjs src/checks/role-guard.mjs src/checks/test-runner.mjs tests/checks.test.mjs
git commit -m "feat(checks): add contract-sync, session-baseline role-guard, and polyglot test-runner"
```

---

### Task 5: Templates, Safe Repo Adoption (`init`), Context Lint & Local Overlay

**Files:**
- Create: `templates/AGENTS.md`, `templates/config.json`, `templates/context.md`, `templates/learnings.md`, `templates/design.md`, `templates/roles.json`, `templates/data_shapes.ts`, `templates/roles/prod.md`, `templates/roles/auditor.md`, `templates/roles/tester.md`, `templates/roles/sandbox.md`
- Create: `src/memory/init.mjs`, `src/memory/context-lint.mjs`, `src/memory/local-overlay.mjs`
- Test: `tests/init.test.mjs`

**Interfaces:**
- Consumes: `src/core/fs.mjs`, `src/core/config.mjs`, `src/adapters/registry.mjs`
- Produces:
  - `src/memory/init.mjs`:
    - `patchDelimitedBlock(existingText: string, blockContent: string, startMarker?: string, endMarker?: string) -> string`
    - `initRepo(targetDir: string, opts?: { workflow?: 'greenfield' | 'prototype' | 'continue', packs?: string[], name?: string, adapter?: string, force?: boolean }) -> { targetDir: string, created: string[], updated: string[], skipped: string[] }`
  - `src/memory/context-lint.mjs`:
    - `lintContext(rootDir: string, maxLines?: number) -> { exists: boolean, lineCount: number, maxLines: number, overCap: boolean, missingSections: string[], ok: boolean }`
  - `src/memory/local-overlay.mjs`:
    - `loadLocalOverlay(rootDir: string, homeDir?: string) -> { sources: string[], content: string }`

**Template Requirements (Pinned from Spec Sections 5–7):**
- `templates/AGENTS.md`: ~30–35 lines, universal & Superpowers-safe (never role-locked), directs agents to read `.relay/memory/context.md` + `.relay/state/snapshot.json` and run `relay brief <role>` / `relay verify --role <role>`.
- `templates/context.md`: required headings `## Goal`, `## Stack`, `## Entry-Point Map`, `## Non-Goals`, `## Current Focus`; under 150 lines.
- `templates/design.md`: Aesthetic Direction, Typography, Color Tokens (tinted neutral + 1 accent), Density, and Anti-Slop Ban List (nested card-in-card spam, default purple/cyan gradients, untinted `#000`/`#808080`, emoji chrome, missing empty/loading/error states); notes pairing with `AI-impeccable`.
- `templates/data_shapes.ts`: clean Zod baseline, **zero** `[cite:]` markers, zero personal paths.
- `templates/roles/{prod,auditor,tester,sandbox}.md`: concise, actionable role cards aligned with Superpowers coexistence and Blind Auditor isolation.

- [ ] **Step 1: Write failing tests in `tests/init.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initRepo, patchDelimitedBlock } from '../src/memory/init.mjs';
import { lintContext } from '../src/memory/context-lint.mjs';
import { loadLocalOverlay } from '../src/memory/local-overlay.mjs';
import { walkFiles } from '../src/core/fs.mjs';

test('initRepo preserves existing AGENTS.md, .gitignore, and legacy .localactive/ and is idempotent on CRLF', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-init-'));
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# My Custom Rules\r\nKeep this intact.\r\n');
  fs.writeFileSync(path.join(dir, '.gitignore'), 'dist/\r\n');
  fs.mkdirSync(path.join(dir, '.localactive'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.localactive/roles.yaml'), 'legacy: true\n');

  initRepo(dir, { workflow: 'prototype', packs: ['core', 'ui-presenter'], name: 'DemoApp' });
  const agents1 = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
  assert.match(agents1, /# My Custom Rules/);
  assert.match(agents1, /<!-- relay:start -->/);
  assert.match(agents1, /<!-- relay:end -->/);
  assert.equal(fs.existsSync(path.join(dir, '.relay/memory/design.md')), true);
  assert.equal(fs.existsSync(path.join(dir, '.localactive/roles.yaml')), true);

  // Re-run init idempotently
  initRepo(dir, { workflow: 'prototype', packs: ['core', 'ui-presenter'], name: 'DemoApp' });
  const agents2 = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
  assert.equal(agents2.match(/<!-- relay:start -->/g).length, 1);
  const gitignore = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8');
  assert.equal(gitignore.match(/\.relay\/state\//g).length, 1);
});

test('lintContext enforces required sections and 150-line cap', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-lint-'));
  initRepo(dir, { workflow: 'greenfield' });
  assert.equal(lintContext(dir, 150).ok, true);

  fs.appendFileSync(path.join(dir, '.relay/memory/context.md'), '\n'.repeat(160));
  const over = lintContext(dir, 150);
  assert.equal(over.overCap, true);
  assert.equal(over.ok, false);
});

test('loadLocalOverlay merges project and user gitignored overlays', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-ov-'));
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-home-'));
  fs.mkdirSync(path.join(dir, '.relay'), { recursive: true });
  fs.mkdirSync(path.join(fakeHome, '.config/relay'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.relay/local.md'), 'Project local note\n');
  fs.writeFileSync(path.join(fakeHome, '.config/relay/local.md'), 'User global note\n');
  const overlay = loadLocalOverlay(dir, fakeHome);
  assert.equal(overlay.sources.length, 2);
  assert.match(overlay.content, /Project local note/);
  assert.match(overlay.content, /User global note/);
});

test('templates contain zero personal paths or [cite:] artifacts', () => {
  const tplRoot = path.resolve(import.meta.dirname, '../templates');
  const files = walkFiles(tplRoot);
  assert.equal(files.length >= 10, true);
  for (const rel of files) {
    const text = fs.readFileSync(path.join(tplRoot, rel), 'utf8');
    assert.doesNotMatch(text, /\[cite:|Project Odin|Mercor|C:\\Users\\mbula/i, `Hygiene fail in ${rel}`);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/init.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Create all `templates/*` files and implement `src/memory/init.mjs`, `src/memory/context-lint.mjs`, `src/memory/local-overlay.mjs`**

- In `initRepo`:
  - Auto-enable packs by workflow when `--packs` not explicitly given: `prototype` -> `['core', 'ui-presenter', 'web-prototype']`; `greenfield` / `continue` -> `['core']`.
  - Create `.relay/memory/design.md` whenever `ui-presenter` or `web-prototype` is in `packs`.
  - Create `.relay/handoffs/{prod,audit,tests,prototype}.md` stubs if missing.
  - Ensure `.gitignore` includes `.relay/state/`, `.relay/handoffs/`, `.relay/local.md` without duplicating lines.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/init.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/ src/memory/init.mjs src/memory/context-lint.mjs src/memory/local-overlay.mjs tests/init.test.mjs
git commit -m "feat(memory): add single-source templates, safe relay init, context lint, and local overlays"
```

---

### Task 6: Fast Snapshot (`<200ms`), Unified Verify Orchestrator & Role-Isolated Brief Builder

**Files:**
- Create: `src/memory/snapshot.mjs`, `src/checks/verify.mjs`, `src/briefs/build-brief.mjs`
- Test: `tests/workflow.test.mjs`

**Interfaces:**
- Consumes: `src/core/*`, `src/memory/*`, `src/checks/*`, `src/adapters/registry.mjs`, `src/companions/registry.mjs`, `src/sandbox/pack.mjs` (for `brief sandbox` delegation — injected or dynamic import)
- Produces:
  - `src/memory/snapshot.mjs`:
    - `buildSnapshot(rootDir: string, opts?: { write?: boolean }) -> Snapshot`
    - `Snapshot`: `{ generatedAt, durationMs, project, git, contracts, diffScan, lastVerify: { exists, stale, data }, handoffs, contextHealth, activePacks }`
  - `src/checks/verify.mjs`:
    - `runVerify(rootDir: string, opts?: { role?: 'prod' | 'auditor' | 'tester', diff?: boolean, strict?: boolean, skipTests?: boolean, allowRedTests?: boolean }) -> VerifyResult`
    - `VerifyResult`: `{ ok, exitCode, role, timestamp, head, dirtyHash, gates: { roleGuard, contractSync, scanner, tests, contextLint }, persistedLastVerify: boolean }`
  - `src/briefs/build-brief.mjs`:
    - `buildBrief(rootDir: string, role: 'prod' | 'auditor' | 'tester' | 'sandbox', opts?: { workflow?: string, includeLocal?: boolean, learningsLines?: number }) -> { role, text, snapshot, sessionBaseline }`

- [ ] **Step 1: Write failing tests in `tests/workflow.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { initRepo } from '../src/memory/init.mjs';
import { buildSnapshot } from '../src/memory/snapshot.mjs';
import { runVerify } from '../src/checks/verify.mjs';
import { buildBrief } from '../src/briefs/build-brief.mjs';

function makeGitProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-wf-'));
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir });
  initRepo(dir, { workflow: 'greenfield', name: 'TestProj' });
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });
  return dir;
}

test('buildSnapshot runs fast (<200ms) and detects stale last-verify.json after file changes', () => {
  const dir = makeGitProject();
  runVerify(dir, { role: 'prod', skipTests: true });
  const snap1 = buildSnapshot(dir);
  assert.equal(snap1.durationMs < 200, true, `snapshot took ${snap1.durationMs}ms`);
  assert.equal(snap1.lastVerify.exists, true);
  assert.equal(snap1.lastVerify.stale, false);

  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/new.ts'), 'export const a = 1;\n');
  const snap2 = buildSnapshot(dir);
  assert.equal(snap2.lastVerify.stale, true);
});

test('brief auditor excludes handoffs/prod.md, records session baseline, and auditor verify does not fail on Prod bugs or overwrite last-verify', () => {
  const dir = makeGitProject();
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/bug.ts'), 'export const bad = eval("1");\n');
  fs.writeFileSync(path.join(dir, '.relay/handoffs/prod.md'), 'SECRET_PROD_NARRATIVE_DO_NOT_LEAK\n');

  // Seed last-verify.json first
  runVerify(dir, { skipTests: true });
  const beforeLastVerify = fs.readFileSync(path.join(dir, '.relay/state/last-verify.json'), 'utf8');

  const brief = buildBrief(dir, 'auditor', { learningsLines: 20 });
  assert.doesNotMatch(brief.text, /SECRET_PROD_NARRATIVE_DO_NOT_LEAK/);
  assert.equal(fs.existsSync(path.join(dir, '.relay/state/session.json')), true);

  fs.writeFileSync(path.join(dir, '.relay/handoffs/audit.md'), '# Critical eval finding\n');
  const verifyRes = runVerify(dir, { role: 'auditor', skipTests: true });
  assert.equal(verifyRes.ok, true);
  assert.equal(verifyRes.persistedLastVerify, false);
  const afterLastVerify = fs.readFileSync(path.join(dir, '.relay/state/last-verify.json'), 'utf8');
  assert.equal(afterLastVerify, beforeLastVerify);
});

test('tester verify supports --allow-red-tests when authoring failing regression tests', () => {
  const dir = makeGitProject();
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
    name: 't',
    scripts: { test: 'node -e "process.exit(1)"' },
  }));
  buildBrief(dir, 'tester');
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'tests/repro.test.mjs'), '// red test\n');

  const redFail = runVerify(dir, { role: 'tester' });
  assert.equal(redFail.ok, false);

  const redAllowed = runVerify(dir, { role: 'tester', allowRedTests: true });
  assert.equal(redAllowed.ok, true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/workflow.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement `src/memory/snapshot.mjs`, `src/checks/verify.mjs`, `src/briefs/build-brief.mjs`**

- `snapshot.mjs`: compute `dirtyHash` (SHA-256 over sorted `relPath + ':' + sha256File` for `git.changedFiles`), compare `(git.head, dirtyHash)` against `last-verify.json` to set `lastVerify.stale`. Scan only `git.changedFiles` for `diffScan` so runtime stays well under 200ms.
- `verify.mjs`: implement exact role-aware gate matrix from Spec Section 7 (item 2). Persist `last-verify.json` whenever `role !== 'auditor'`. Call `companion.onHandoff` for any detected companions when `role` is provided and `.relay/handoffs/<role>.md` exists.
- `build-brief.mjs`:
  - For `role === 'sandbox'`, delegate directly to `packSandbox(rootDir)` from `src/sandbox/pack.mjs` (create a minimal stub if Task 7 hasn't run yet, or keep Task 6 testing `prod`/`auditor`/`tester` and Task 7 testing `brief sandbox`).
  - Inline role card (`templates/roles/<role>.md`), `context.md`, compact snapshot JSON summary, last `learningsLines` (default `config.learningsBriefLines` = 80) of `learnings.md` with full-path pointer if truncated, `design.md` if present, companion `readUserInbox()`, and local overlay only if `includeLocal` is true.
  - For `auditor`, explicitly never include `.relay/handoffs/prod.md`. For `prod`, include `.relay/handoffs/audit.md` and `.relay/handoffs/tests.md` if non-empty.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/workflow.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/memory/snapshot.mjs src/checks/verify.mjs src/briefs/build-brief.mjs tests/workflow.test.mjs
git commit -m "feat(workflow): add fast snapshot, role-aware verify orchestrator, and isolated brief builder"
```

---

### Task 7: Prototype Bridge (`sandbox pack` & `sandbox diff`), CLI Entrypoint (`bin/relay.mjs`) & Docs

**Files:**
- Create: `src/sandbox/pack.mjs`, `src/sandbox/diff.mjs`, `bin/relay.mjs`
- Modify: `README.md`
- Test: `tests/sandbox-and-cli.test.mjs`

**Interfaces:**
- Consumes: all modules from Tasks 1–6.
- Produces:
  - `src/sandbox/pack.mjs`:
    - `packSandbox(rootDir: string, opts?: { component?: string }) -> { text: string, includedFiles: string[] }`
  - `src/sandbox/diff.mjs`:
    - `diffSandbox(rootDir: string, exportDir: string, opts?: { strict?: boolean }) -> { ok: boolean, exportDir: string, scannedFiles: number, scannerFindings: Finding[], contractMismatches: Array<{ file: string, line: number, symbol: string }> }`
  - `bin/relay.mjs`: executable Node ESM CLI (`#!/usr/bin/env node`) supporting:
    - `relay init [dir]` (`--target`, `--workflow`, `--packs`, `--name`, `--adapter`, `--force`)
    - `relay snapshot` (`--json`, `--path`)
    - `relay brief <role>` (`--workflow`, `--copy`, `--out`, `--include-local`, `--learnings-lines`)
    - `relay verify` (`--role`, `--diff`, `--strict`, `--skip-tests`, `--allow-red-tests`, `--json`)
    - `relay sandbox pack` (`--component`, `--copy`, `--out`)
    - `relay sandbox diff <exportDir>` (`--strict`, `--json`)
    - `relay modules` (`--json`)

- [ ] **Step 1: Write failing tests in `tests/sandbox-and-cli.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const BIN = path.resolve(import.meta.dirname, '../bin/relay.mjs');

function runCli(args, cwd) {
  return execFileSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
}

test('CLI end-to-end: init, snapshot, brief, verify, modules, sandbox pack & diff', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-e2e-'));
  runCli(['init', dir, '--workflow', 'prototype', '--name', 'StudioApp'], dir);
  assert.equal(fs.existsSync(path.join(dir, '.relay/memory/design.md')), true);

  const snapJson = JSON.parse(runCli(['snapshot', '--json'], dir));
  assert.equal(snapJson.project, 'StudioApp');

  const modsJson = JSON.parse(runCli(['modules', '--json'], dir));
  assert.equal(modsJson.packs.some(p => p.id === 'ui-presenter'), true);
  assert.equal(modsJson.adapters.some(a => a.id === 'generic'), true);

  const packOut = runCli(['brief', 'sandbox'], dir);
  assert.match(packOut, /Anti-Slop/i);
  assert.match(packOut, /WorkspaceItemSchema/);

  // Create a synthetic AI Studio export with mock leak, fetch in UI, and redeclared type
  const exportDir = path.join(dir, 'ai-export');
  fs.mkdirSync(exportDir, { recursive: true });
  fs.writeFileSync(path.join(exportDir, 'Dashboard.tsx'), [
    'export interface WorkspaceItem { id: number }',
    'const MOCK_ITEMS = [];',
    'export function Dashboard() { fetch("/x"); return <div style={{ color: "#000" }} />; }',
  ].join('\n'));

  let failed = false;
  let diffStdout = '';
  try {
    runCli(['sandbox', 'diff', exportDir, '--json'], dir);
  } catch (err) {
    failed = true;
    diffStdout = err.stdout;
  }
  assert.equal(failed, true);
  const diffJson = JSON.parse(diffStdout);
  assert.equal(diffJson.ok, false);
  assert.equal(diffJson.scannerFindings.some(f => f.ruleId === 'UI-PRESENTER-FETCH'), true);
  assert.equal(diffJson.scannerFindings.some(f => f.ruleId === 'CORE-MOCK-DATA'), true);
  assert.equal(diffJson.contractMismatches.some(m => m.symbol === 'WorkspaceItem'), true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/sandbox-and-cli.test.mjs`
Expected: FAIL (`bin/relay.mjs` not found).

- [ ] **Step 3: Implement `src/sandbox/pack.mjs`, `src/sandbox/diff.mjs`, `bin/relay.mjs`, and `README.md`**

- `src/sandbox/pack.mjs`: bundle `templates/roles/sandbox.md`, `.relay/memory/design.md` (if present), canonical `data_shapes.ts` (if present), active `ui-presenter`/`web-prototype` rule summaries, and if `--component <path>` is passed, include that file's contents with UI Sync-Back instructions.
- `src/sandbox/diff.mjs`: scan all `.tsx`, `.jsx`, `.vue`, `.svelte`, `.ts`, `.js` files in `exportDir` with `forcePresenter: true` across `['core', 'ui-presenter', 'web-prototype']`, AND run canonical contract redeclaration check against the project's canonical `data_shapes.ts` if it exists.
- `bin/relay.mjs`: `chmod +x`, clean zero-dep argument parser supporting `--flag value` and `--flag=value`, exit code `0` on pass and `1` on verification failure / usage error.
- `README.md`: crisp documentation covering installation (`npm link` or direct `node bin/relay.mjs`), the 3 workflows, CLI reference, Superpowers & Omarchy coexistence, and Phase 2+ extension seams (`RulePack`, `HarnessAdapter`, `Companion`).

- [ ] **Step 4: Run full test suite**

Run: `node --test`
Expected: PASS (every test file in `tests/` passes with zero failures).

- [ ] **Step 5: Commit**

```bash
git add src/sandbox/ bin/relay.mjs README.md tests/sandbox-and-cli.test.mjs
git commit -m "feat(cli): add sandbox pack/diff, relay CLI entrypoint, and documentation"
```

---

## Self-Review Checklist (Verified Against Spec)

1. **Spec coverage:** Every file in Spec Section 5, every command/flag in Spec Section 7, all 6 Universal Core invariants + 3 opt-in packs in Spec Section 4, all 3 plug-in registries in Spec Section 8, and all 7 engineering calls in Spec Section 9 map directly to Tasks 1–7.
2. **Type & signature consistency:** Every cross-task call (`toPosix`, `walkFiles`, `getGitState`, `loadConfig`, `getPacks`, `scanContent`, `scanRepo`, `checkContractSync`, `captureSessionBaseline`, `checkRoleGuard`, `detectTestCommands`, `runTests`, `initRepo`, `lintContext`, `loadLocalOverlay`, `buildSnapshot`, `runVerify`, `buildBrief`, `packSandbox`, `diffSandbox`) matches its producer's Interfaces block verbatim.
3. **Review Focus pinned:** All 5 high-risk edge cases (unborn HEAD/non-git, uncommitted handoffs, `relay-ignore` strictness, CRLF/POSIX offsets, idempotent `relay init`) have concrete test assertions in their owning tasks.
