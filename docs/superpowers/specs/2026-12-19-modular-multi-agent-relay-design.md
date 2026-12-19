# Modular Multi-Agent Workspace Engine (`relay`) — Design Specification

**Date:** 2026-12-19
**Repository:** `EntropyRedux/workspace-development`
**Status:** Ready for Approval
**Working Name:** `relay` (CLI command: `relay`, repo directory: `.relay/`) *(can be renamed before implementation)*

---

## 1. Intent & Why

Solo developers working across multiple separate AI coding tools (e.g., **Antigravity** with Superpowers + two CLI agents such as **Kilo**, **OpenCode**, **Cline**, **Claude Code**, or **Codex**, plus web prototypers like **AI Studio / v0 / Bolt** and companion editors like **CNTXT**) face four concrete problems:

1. **Repeated orientation & token waste:** Every new session or tool switch forces re-explaining goals, stack, and status — or forces the agent to burn 10k–30k tokens searching the codebase.
2. **Stale prose memory:** Hand-maintained markdown docs drift as soon as a quick fix lands, causing the next agent to trust outdated claims about tests, contracts, or changed files.
3. **Honor-system role isolation:** Keeping **Prod** (builder), **Blind Auditor** (read-only inspector), and **Tester** (QA) independent across separate tools breaks down when one monolithic `AGENTS.md` mixes roles or when nothing checks who edited which files.
4. **Tool collisions & AI UI slop:** Heavy prompt frameworks collide with harness skills like **Superpowers** and **Omarchy**, while unconstrained prototypes exported from AI Studio / web makers introduce mock leaks, presenter impurity, and generic AI UI slop.

This project re-engineers `workspace-development` from first principles into a **clean, modular, zero-dependency Core (Phase 1)** with explicit **plug-in extension seams** so everything tool- or domain-specific (**CNTXT**, **Antigravity/OpenCode/Kilo/Cline adapters**, **Omarchy global skill links**, **extra language/architecture rule packs**) can be modularized on top later without modifying Core.

### Three Supported Entry Workflows
1. **Prototype → Production (and UI Sync-Back):** Brainstorm → export locked design/contract prompt to AI Studio / web maker → inspect & port to production → optional bi-directional UI polish.
2. **Greenfield:** Start from scratch with no prototype.
3. **Continue Development:** Resume an active project across sessions and 3 separate tools with minimal tokens and zero re-explaining.

---

## 2. Core (Phase 1) vs. Plug-In Modules (Phase 2+)

```text
┌──────────────────────────────────────────────────────────────────────┐
│                        PHASE 1: CORE ENGINE                          │
│  • Plain-file .relay/ bus (memory/, state/, handoffs/)               │
│  • Zero-dep Node >= 20 CLI (init, snapshot, brief, verify, sandbox)  │
│  • 6 Universal Core SWE invariants + 3 opt-in architecture packs     │
│  • Session-baseline role-guard + polyglot test runner                │
│  • 3 clean plug-in registries: RulePack · HarnessAdapter · Companion │
└──────────┬───────────────────────┬────────────────────────┬──────────┘
           │                       │                        │
           ▼                       ▼                        ▼
   [ RulePack Modules ]   [ HarnessAdapter Modules ] [ Companion Modules ]
   (Phase 1 ships JS/TS   (Phase 1 ships `generic`)  (Phase 1 defines seam)
    + ui/desktop/proto)
   Phase 2+:              Phase 2+ (Approach C):     Phase 2+:
   • Rust/Python/Kotlin   • Antigravity plugin       • CNTXT adapter
     static packs         • OpenCode / Kilo / Cline    (REST push, governed
   • Custom org packs       launchers & profiles        blocks, user-inbox)
                          • Omarchy shared skills    • Other editors/tools
```

### Goals (Phase 1)
- **Clean Superpowers & Omarchy coexistence:** Superpowers owns *in-session* engineering discipline (brainstorming, planning, TDD, systematic debugging, fresh verification). Omarchy owns OS/desktop skills and cross-harness global linking. `relay` owns *cross-tool* project memory, contracts, role handoffs, mechanical checks, and prototype bridges.
- **Split-Brain Context (zero staleness, zero bloat):**
  - `state/snapshot.json` — machine-generated in `<200ms` from real git, contract exports, diff-scoped scanner, and cached full-verify telemetry. LLMs never hand-type machine facts.
  - `memory/context.md` — hard-capped (default 150 lines) for human/agent "why": goal, stack, entry-point map, non-goals, current focus.
  - `memory/learnings.md` — append-only decisions, approved tradeoffs (so Auditor never re-flags intentional tradeoffs), and stack gotchas.
  - `memory/design.md` *(optional, enabled for UI projects)* — locked Design Context (aesthetic direction, typography, tinted neutral + 1-accent token system, density, and Anti-Slop Ban List; pairs with `AI-impeccable` companion skills without duplicating them).
  - `handoffs/{prod,audit,tests,prototype}.md` — gitignored per-role plain-Markdown dropboxes.
- **Real mechanical verification (`relay verify`):**
  - **Session-baseline `role-guard`** (works even on uncommitted handoffs AND enforces gitignored handoff ownership).
  - **Multi-line static scanner** with inline suppressions (`// relay-ignore <RULE-ID>: <reason>`) and config allowlists.
  - **Canonical contract SHA-256 parity** + ad-hoc interface redeclaration scan (skipped cleanly when unconfigured).
  - **Polyglot test runner** (auto-detects Node/TS, Rust, Python, Go, or custom commands in `.relay/config.json`).
- **One-command role briefing (`relay brief <role>`):** Token-budgeted, role-isolated startup packet (`prod`, `auditor`, `tester`, `sandbox`) printed to stdout or copied to clipboard.
- **Strict public/private hygiene:** Zero hardcoded host paths, usernames, or private client protocols (Project Odin, Mercor, local CNTXT paths) in tracked files. Personal/machine rules live strictly in gitignored overlays (`~/.config/relay/local.md` or `.relay/local.md`).
- **Automated self-tests:** Built-in `node --test` suite covering every module (zero external dependencies).

### Non-Goals & Anti-Goals
- **Non-Goals:** Replacing Superpowers skills; running background daemons/databases; shipping pre-built Windows `.zip` installers; building CNTXT/Antigravity/OpenCode/Kilo/Cline modules in Phase 1 (Phase 1 builds and tests their clean extension interfaces + `generic` default).
- **Anti-Goals:** Locking `AGENTS.md` to one role; forcing desktop-UI rules onto CLI/backend repos; hand-typed stats in markdown; massive prompt dumps; leaking personal/client paths into public repos.

---

## 3. Approaches Considered

| Approach | Summary | Tradeoffs | Decision |
| :--- | :--- | :--- | :--- |
| **A. Modular Lean File Bus + Zero-Dep CLI** | Minimal `.relay/` layout + zero-dep Node CLI + 3 clean plugin registries (`RulePack`, `HarnessAdapter`, `Companion`) | Small CLI (~900–1300 LOC) to maintain alongside templates, **but** solves staleness, uncommitted role leaks, prompt copy-paste, and cleanly hosts CNTXT & harness adapters later | **Selected** |
| **B. Pure-Markdown & Fixed Scripts Kit** | Plain files + fixed scripts, no CLI | Minimal code, **but** manual role switching, manual handoffs, weak AI Studio bridge | Rejected |
| **C. Full Harness + CNTXT Suite Up Front** | Approach A + CNTXT + Antigravity/OpenCode/Kilo/Cline modules in one pass | Smooth end-state, **but** couples Core to CNTXT (still evolving) and fast-changing CLI harness flags | **Modularized as Phase 2+ plug-ins on top of A** |

---

## 4. Real-World SWE Guardrails: Universal Core + Opt-In Rule Packs

Instead of forcing one rigid 10-pillar list onto every codebase, `relay` splits rules into **two configurable layers** in `.relay/config.json`:

### Layer 1: Universal Core (6 Timeless SWE Invariants — Always On)
1. **No Fake Prod Data & Safe State Evolution:** Zero synthetic business data / mock records in production code (collections initialize empty; legitimate config constants like `DEFAULT_TIMEOUT_MS` are **not** falsely flagged). Persisted schema changes require a deterministic migration path.
2. **Trust-Boundary Validation & Security:** Validate external/IPC/disk/API inputs at trust boundaries; sanitize paths, shell arguments, and raw HTML; protect secrets.
3. **Fail Loudly, Clean Up Cleanly:** Zero empty `catch {}` or silent failure masks; explicit teardown for listeners, intervals, handles, and subscriptions.
4. **Scope & Simplicity:** Changes map to the stated plan & non-goals; justify new dependencies; prefer simple exhaustive code over premature plugin registries.
5. **Lean on Native Tooling First:** Native compilers/linters (`tsc --strict`, ESLint, Clippy, Ruff, `go vet`) own syntax & typing; static rules and Auditors focus on architecture, boundaries, and logic linters miss.
6. **Hot-Path Resource Discipline:** Avoid unbounded $O(N^2)$ collection scans, leaked subscriptions, and unthrottled expensive I/O.

### Layer 2: Opt-In Architecture Rule Packs (Enabled Per Project in `.relay/config.json`)
- **`ui-presenter`:** Visual presenter purity (no direct IPC/fetch/storage in UI views), design-token discipline (no hardcoded hex color sprawl), accessible interactive controls, 3-state async feedback & Error Boundaries, plus **Anti-Slop UI Craft** checks paired with `.relay/memory/design.md` (banning nested card-in-card spam, default purple/cyan gradients, untinted `#000`/`#808080`, emoji chrome, and missing empty/loading/error states). Works alongside companion skills like `AI-impeccable`.
- **`local-first-desktop`:** Independent user-facing toggles under `Settings -> Experimental` for autonomous background daemons/watchers, IPC token authorization, and native bridge isolation (ideal for desktop apps like CNTXT).
- **`web-prototype`:** Pre-port inspection rules for AI Studio / v0 / Bolt exports (mock quarantine, clean prop boundaries, anti-slop checks).

### Phase 1 Static Scanner & Suppression Spec
- Phase 1 ships **JS/TS + Zod** static rules across Universal Core + the 3 opt-in packs (fixing v3.0's single-line regex blind spot by running multi-line structural rules against full file text with accurate `line:col` mapping, plus real path/glob ignores).
- **Suppressions:** Supports inline `// relay-ignore <RULE-ID>: <reason>` comments and `.relay/config.json` path/rule allowlists so real-world exceptions are explicit and never break CI.
- **Polyglot Test Runner:** `src/checks/test-runner.mjs` auto-detects and runs native checks for **Node/TS**, **Rust (Cargo)**, **Python (pytest/ruff)**, and **Go (`go test`/`go vet`)**, plus custom commands configured in `.relay/config.json`. Extra static scanner language packs (Rust/Python/Kotlin) plug into `RulePack` later.

---

## 5. Repository Layout (`workspace-development`)

Single source of truth for all templates (zero duplicated `templates/` vs `workflow/templates/` vs `contracts/` copies):

```text
workspace-development/
├── bin/
│   └── relay.mjs                    # Thin CLI entrypoint & help
├── src/
│   ├── core/
│   │   ├── config.mjs               # Load/validate .relay/config.json + defaults
│   │   ├── git.mjs                  # Safe git queries (HEAD, branch, diff, untracked, status)
│   │   ├── fs.mjs                   # Path normalization, glob matcher, safe file ops, hashing
│   │   └── clipboard.mjs            # Optional clipboard copy (wl-copy, xclip, pbcopy, clip.exe)
│   ├── memory/
│   │   ├── init.mjs                 # Scaffold or adopt repo (idempotent AGENTS.md block patch)
│   │   ├── snapshot.mjs             # Fast (<200ms) state/snapshot.json generator
│   │   ├── context-lint.mjs         # Check context.md line-cap & required sections
│   │   └── local-overlay.mjs        # Resolve optional gitignored local rules
│   ├── checks/
│   │   ├── pack-registry.mjs        # Modular RulePack registry (registerPack / getPacks)
│   │   ├── packs/                   # Built-in JS/TS rule packs (core, ui-presenter, local-first-desktop, web-prototype)
│   │   ├── scanner.mjs              # Single-line + multi-line scanner with relay-ignore & allowlists
│   │   ├── contract-sync.mjs        # Canonical contract SHA-256 mirror parity + ad-hoc type check
│   │   ├── role-guard.mjs           # Session-baseline + git ACL verifier against roles.json
│   │   ├── test-runner.mjs          # Polyglot verification runner (Node, Rust, Python, Go)
│   │   └── verify.mjs               # Unified role-aware `relay verify` orchestrator
│   ├── briefs/
│   │   └── build-brief.mjs          # Token-budgeted, role-isolated startup packet synthesizer
│   ├── sandbox/
│   │   ├── pack.mjs                 # Bundle contracts, design.md, anti-slop & UI rules for AI Studio
│   │   └── diff.mjs                 # Static prototype readiness scan of an exported web prototype dir
│   ├── adapters/                    # HarnessAdapter plugin seam (Approach C)
│   │   ├── interface.mjs            # Adapter contract & validator
│   │   ├── registry.mjs             # registerAdapter / getAdapter / listAdapters
│   │   └── generic.mjs              # Default cross-tool AGENTS.md + plain-file adapter
│   └── companions/                  # Companion / Sink plugin seam (CNTXT & future tools)
│       ├── interface.mjs            # Companion contract (id, detect, onHandoff, onBrief, readUserInbox)
│       └── registry.mjs             # registerCompanion / getCompanions
├── templates/                       # SINGLE source of truth for scaffolded files
│   ├── AGENTS.md                    # ~35-line universal Superpowers-safe router block
│   ├── config.json                  # Project .relay/config.json template
│   ├── context.md                   # Capped (~150 lines) project memory template
│   ├── learnings.md                 # Append-only decisions, approved tradeoffs, friction log
│   ├── design.md                    # Optional UI Design Context & Anti-Slop Ban List template
│   ├── roles.json                   # Machine-readable role allow/deny path globs
│   ├── data_shapes.ts               # Clean Zod canonical contract baseline (zero [cite:] artifacts)
│   └── roles/
│       ├── prod.md                  # Prod Builder & Reconciler role card
│       ├── auditor.md               # Pass 1 Blind Auditor role card
│       ├── tester.md                # QA / Tester role card
│       └── sandbox.md               # AI Studio / Prototype Specifier & Sync-Back card
├── tests/                           # Built-in `node --test` suite covering all modules
├── docs/superpowers/specs/          # Design specifications
├── README.md                        # Cross-platform docs, Superpowers & Omarchy coexistence guide
└── package.json                     # Zero runtime deps; bin: { relay }; test: node --test
```

---

## 6. Target Project Layout & Safe Adoption (`relay init`)

Running `relay init [targetDir]` scaffolds (preserving all existing files unless `--force` is passed):

```text
<project>/
├── AGENTS.md                        # Created if missing, OR idempotently appends delimited `<!-- relay:start --> ... <!-- relay:end -->` block
└── .relay/
    ├── config.json                  # Enabled rule packs, contract/mirror paths, scanner ignores, context line cap
    ├── roles.json                   # Machine-readable allow/deny globs per role
    ├── memory/                      # TRACKED IN GIT
    │   ├── context.md               # Hard-capped (default 150 lines): goal, stack, entry-point map, non-goals, focus
    │   ├── learnings.md             # Append-only: decisions, approved tradeoffs, stack gotchas
    │   ├── design.md                # Created when ui-presenter/web-prototype pack enabled
    │   └── contracts/
    │       └── data_shapes.ts       # Optional baseline canonical contract (configurable path in config.json)
    ├── state/                       # GIT-IGNORED
    │   ├── snapshot.json            # Auto-generated machine truth (<200ms)
    │   ├── session.json             # Active role session baseline hashes (dirty files + handoffs/*)
    │   └── last-verify.json         # Cached full verification telemetry
    └── handoffs/                    # GIT-IGNORED
        ├── prod.md                  # Builder's latest summary, focus, open questions
        ├── audit.md                 # Blind Auditor's latest cited findings & verdict
        ├── tests.md                 # Tester's latest gap analysis & verification output
        └── prototype.md             # AI Studio / web maker notes & export summary
```

- **Existing repos & legacy v3.0:** `relay init` appends a delimited `relay` block to any existing `AGENTS.md` and `.gitignore` without overwriting user instructions, and leaves legacy `.localactive/` or `generated-documents/` untouched.
- **Omarchy global linking note:** Global Omarchy-linked instructions stay thin and generic (*"If a repo has `.relay/`, read `.relay/memory/context.md` and `.relay/state/snapshot.json` before exploring"*); all project state and role boundaries live inside each repo's `.relay/`.

---

## 7. Core CLI Commands & Mechanical Contracts

| Command | Behavior | Key Flags |
| :--- | :--- | :--- |
| `relay init [dir]` | Scaffold or adopt a repo (supports positional `[dir]` and `--target`) | `--workflow <greenfield\|prototype\|continue>`, `--packs <csv>`, `--name <name>`, `--adapter <id>`, `--force` |
| `relay snapshot` | Rebuild `.relay/state/snapshot.json` in `<200ms`: git branch/HEAD/dirty files, contract symbols, diff-scoped live scanner summary, cached `last-verify.json` (with `stale` flag), handoff timestamps, context line-cap health | `--json`, `--path <dir>` |
| `relay brief <role>` | Refresh snapshot, record `.relay/state/session.json` baseline hashes (dirty repo files + `.relay/handoffs/*`), and output a token-budgeted startup packet for `prod`, `auditor`, `tester`, or `sandbox` | `--workflow <prototype\|greenfield\|continue>`, `--copy`, `--out <file>`, `--include-local`, `--learnings-lines <n>` |
| `relay verify` | Execute role-aware verification gates & persist full-run results to `last-verify.json` (when not `--role auditor`) | `--role <prod\|auditor\|tester>`, `--diff`, `--strict`, `--skip-tests`, `--allow-red-tests`, `--json` |
| `relay sandbox pack` | Bundle `contracts/data_shapes.ts`, `memory/design.md` (with Anti-Slop Ban List), `roles/sandbox.md`, and active UI pack rules into one paste-ready AI Studio prompt | `--component <path>` (UI sync-back mode), `--copy`, `--out <file>` |
| `relay sandbox diff <exportDir>` | Static prototype readiness scan of `<exportDir>`: treats all `.tsx`/`.jsx`/`.vue`/`.svelte` files as Presenters, checks mock quarantine, presenter purity, anti-slop rules, and type mismatches against canonical `data_shapes.ts` if present | `--strict`, `--json` |
| `relay modules` | List registered Rule Packs, Harness Adapters, and Companions (+ detected environment) | `--json` |

### Key Mechanical Contracts
1. **Uncommitted Handoff Support (`session.json` + `role-guard.mjs`):**
   - Running `relay brief <role>` records the active role and SHA-256 hashes of all currently modified/untracked files plus `.relay/handoffs/*` into `.relay/state/session.json`.
   - `relay verify --role <role>` computes which files were added/modified/deleted *since that session baseline* (falling back to `git status` if no matching baseline exists), and checks only those delta paths against `.relay/roles.json`.
   - Default `roles.json` ACLs:
     - `prod`: allow all except `.relay/handoffs/audit.md` (so Superpowers TDD edits to `tests/**` and root configs never false-fail).
     - `auditor`: allow **only** `.relay/handoffs/audit.md`.
     - `tester`: allow **only** test paths (`tests/**`, `**/__tests__/**`, `**/*.test.*`, `**/*.spec.*`), `.relay/handoffs/tests.md`, and verification scripts.
2. **Role-Aware Gate Policy (`verify.mjs`):**
   - `--role auditor`: Hard-gates on `role-guard` **only**. Scanner, contract-sync, and tests run as read-only telemetry without failing exit code or overwriting `last-verify.json` (so Prod's bugs never break Auditor's handoff check).
   - `--role tester`: Hard-gates on `role-guard` + `contract-sync` + `tests` (pass `--allow-red-tests` when intentionally authoring failing regression tests for a bug in `/src`).
   - `--role prod` (or no `--role`): Hard-gates on `role-guard` (if `--role prod`), polyglot `tests`, `contract-sync` (when canonical contract exists; skipped cleanly otherwise), and `scanner` `CRITICAL` hits. `--strict` additionally fails on `HIGH`/`MEDIUM`/`LOW` scanner hits and `context.md` over-cap.
3. **Blind Auditor Isolation & Token Budgeting (`build-brief.mjs`):**
   - `relay brief` inlines: role card + `memory/context.md` + compact `snapshot.json` summary + recent tail of `memory/learnings.md` (default last 80 lines, with path pointer to full file) + `memory/design.md` (if present) + any companion `readUserInbox()` notes.
   - `relay brief auditor` **explicitly excludes** `.relay/handoffs/prod.md` to preserve blind independence from Prod's narrative.
   - `relay brief sandbox` delegates directly to `relay sandbox pack`.

---

## 8. Plug-In Extension Seams (Approach C & CNTXT Ready)

Three lightweight, runtime-validated registries keep Core completely decoupled:

1. **`RulePack` (`src/checks/pack-registry.mjs`)**: `{ id, description, languages, rules[] }` — Core + 3 built-in packs in Phase 1; Rust/Python/Kotlin/org packs drop in later.
2. **`HarnessAdapter` (`src/adapters/interface.mjs`)**: `{ id, description, detect(dir), install(dir, ctx), formatBrief?(role, text), launchCommand?(role, opts) }` — `generic` in Phase 1; `antigravity`, `opencode`, `kilo`, `cline`, `omarchy` plug in later.
3. **`Companion` (`src/companions/interface.mjs`)**: `{ id, description, detect(dir), onHandoff?(role, content, ctx), onBrief?(role, content, ctx), readUserInbox?(dir, ctx) }` — zero built-in external dependencies in Phase 1; **CNTXT** plugs in cleanly as a standalone module once its API stabilizes.

---

## 9. Engineering Calls Made (Please Review Before Approval)

1. **Working name:** `relay` CLI + `.relay/` folder (easy to rename now if you prefer another name).
2. **Clean repo replacement:** Tag current v3.0 `main` HEAD as `v3.0-archive` and replace the working tree cleanly (dropping `localactive-v3.0.zip`, `pack.*`, `install.*`, `setup.*`, and personal Odin/Mercor/CNTXT-path files).
3. **Zero runtime npm dependencies (Node >= 20):** Built-in `node --test`, zero `node_modules` required to run `relay`.
4. **Role-aware verify profiles & allow-all-except-audit `prod` ACL:** Prevents false failures during Blind Auditor checks and Superpowers TDD workflows.
5. **Fast diff-scoped live scan in `snapshot` + cached `last-verify.json`:** Keeps `relay snapshot` / `relay brief` under `<200ms` while clearly flagging when full-repo verification is stale.
6. **Static readiness scan for `relay sandbox diff <exportDir>`:** Evaluates all UI components in the exported directory (not just `*View.tsx`) against mock quarantine, presenter purity, anti-slop checks, and canonical contracts.
7. **Blind Auditor excludes `handoffs/prod.md`**; `relay brief sandbox` aliases `relay sandbox pack`; `learnings.md` inlines the last 80 lines by default with a pointer to the full file.

## 10. Left to the Builder
- Internal helper decomposition inside `src/<module>/`.
- Exact multi-line regex/tokenizer mechanics in `scanner.mjs`, provided all single-line, multi-line, `relay-ignore`, and false-positive test fixtures pass.
- Exact CLI flag parser and terminal output formatting.
- Specific test file layout inside `tests/`.
