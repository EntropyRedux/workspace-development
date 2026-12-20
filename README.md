# Relay — Zero-Dependency Multi-Agent Workspace Engine

**Relay** is a lightweight, zero-dependency Node.js (>= 20) CLI and workspace engine that keeps AI coding agents synchronized across tools, models, and sessions. It provides shared repo memory, canonical data contracts, role-isolated briefs, deterministic verification gates, and a prototype-to-production bridge.

---

## Installation

Relay requires **Node.js 20+** and has **zero runtime npm dependencies**.

```bash
# Option 1: Link globally with npm
npm link

# Option 2: Symlink into ~/.local/bin (no sudo required)
mkdir -p ~/.local/bin
ln -sf "$(pwd)/bin/relay.mjs" ~/.local/bin/relay

# Option 3: Invoke directly without installing
node bin/relay.mjs --help
```

Verify the installation:

```bash
relay --version
relay modules
```

---

## The 3 Workflows

### 1. Greenfield (`--workflow greenfield`)

Start a new repository with clean memory, canonical contracts, role cards, and core hygiene gates:

```bash
relay init ./my-app --workflow greenfield --name MyApp
relay brief prod --copy
# ...implement feature...
relay verify --role prod
```

### 2. Continue / Existing Repo (`--workflow continue`)

Drop Relay into an existing codebase without overwriting your files. `relay init` patches `AGENTS.md` inside delimited `<!-- relay:start -->` / `<!-- relay:end -->` markers, appends only missing runtime entries to `.gitignore`, and skips existing files unless `--force` is passed:

```bash
relay init . --workflow continue
relay snapshot
relay brief auditor --copy   # Read-only blind audit (excludes prod.md)
relay verify --role auditor  # Verifies role ACL without mutating last-verify.json
```

### 3. Prototype / AI Studio Bridge (`--workflow prototype`)

Scaffold `design.md` (with Anti-Slop guidelines) alongside the `ui-presenter` and `web-prototype` rule packs. Pack your design tokens, canonical `data_shapes.ts`, and an optional target component for an external UI sandbox, then audit the exported files before promoting them into production:

```bash
relay init ./studio-app --workflow prototype --name StudioApp
relay sandbox pack --component src/components/Dashboard.tsx --copy
# ...iterate visually in your external prototype tool, export to ./ai-export...
relay sandbox diff ./ai-export
relay sandbox diff ./ai-export --strict --json
```

---

## CLI Reference

| Command | Flags | Purpose |
| --- | --- | --- |
| `relay init [dir]` | `--target <dir>`, `--workflow <greenfield\|prototype\|continue>`, `--packs <csv>`, `--name <name>`, `--adapter <id>`, `--slim`, `--force` | Idempotently scaffold `.relay/`, `docs/backlog.md`, `docs/plans/`, delimited `AGENTS.md` block, and `.gitignore` entries. Use `--slim` when using global `~/.agents/AGENTS.md` to skip per-repo `AGENTS.md` and `.relay/roles/`. |
| `relay snapshot` | `--json`, `--path <dir>` | Generate fast (<200ms) workspace snapshot (`.relay/state/snapshot.json`) with git state, contract symbols, diff scan, and `last-verify` staleness. |
| `relay brief <role>` | `--workflow <name>`, `--phase <pass1\|pass2\|plan\|verify>`, `--copy`, `--out <file>`, `--include-local`, `--learnings-lines <n>` | Assemble a role-isolated brief (`prod`, `auditor`, `tester`, `sandbox`) and capture a session baseline for role-guard enforcement. Auditor Pass 1 is strictly blind; `--phase pass2\|plan\|verify` opts into verifying Prod's reconciliations/plans. |
| `relay verify` | `--role <role>`, `--diff`, `--strict`, `--skip-tests`, `--allow-red-tests`, `--json` | Run deterministic verification gates: Role ACL Guard, Contract Sync, Rule-Pack Scanner, Polyglot Test Runner, and Context Lint. Exits `0` on pass, `1` on fail. |
| `relay sandbox pack` | `--component <path>`, `--copy`, `--out <file>` | Bundle sandbox role card, `design.md`, canonical `data_shapes.ts`, active UI guardrail summaries, and optional component + Sync-Back instructions. |
| `relay sandbox diff <exportDir>` | `--strict`, `--json` | Audit an external prototype export with `forcePresenter: true` across `core`, `ui-presenter`, and `web-prototype` packs plus canonical contract redeclaration checks. |
| `relay modules` | `--json` | List registered rule packs, harness adapters, and companion integrations (with detection status). |

Global flags: `-h`, `--help` and `-v`, `--version`.

---

## Superpowers & Omarchy Coexistence

Relay is designed to layer cleanly underneath existing agent harnesses and workflow skills without fighting them:

- **Superpowers coexistence:** Relay handles deterministic repo memory (`.relay/memory/*`), canonical contracts, role-locked handoffs, and verification gates (`relay verify`), while Superpowers drives brainstorming, planning, TDD, and subagent orchestration.
- **Omarchy global `AGENTS.md`:** Keep your global Omarchy `AGENTS.md` thin by adding a 5-line universal pointer instead of duplicating Relay rules:

```markdown
<!-- Relay universal pointer -->
If a repository contains `.relay/config.json`:
1. Read `.relay/memory/context.md` and `.relay/state/snapshot.json` before editing.
2. Run `relay brief <role>` for role-scoped work (`prod`, `auditor`, `tester`, `sandbox`).
3. Run `relay verify --role <role>` before finishing or opening a handoff.
```

- **Local private overlay:** Machine-specific notes live in `.relay/local.md` (gitignored) and are only included in briefs when explicitly requested with `--include-local`.

---

## Phase 2+ Extension Seams

Relay exposes three zero-dependency plugin registries so teams and future phases can extend checks, harness integrations, and external companions without modifying the core engine:

### 1. `RulePack` (`src/checks/pack-registry.mjs`)

Built-in packs: `core`, `ui-presenter`, `local-first-desktop`, `web-prototype`. Register custom domain or language packs with `registerPack(pack)`:

```js
{
  id: 'my-pack',
  description: 'Custom architectural checks',
  languages: ['ts', 'tsx'],
  rules: [
    {
      id: 'MY-RULE-ID',
      severity: 'CRITICAL', // CRITICAL | HIGH | MEDIUM | LOW
      description: 'Human-readable explanation',
      match(content, ctx) { /* return offsets or { line, column }[] */ },
    },
  ],
}
```

### 2. `HarnessAdapter` (`src/adapters/registry.mjs`)

Ships with the universal `generic` adapter. Register IDE/CLI-specific adapters via `registerAdapter(adapter)`:

```js
{
  id: 'my-harness',
  description: 'Adapter for a specific agent harness',
  detect(dir) { return false; },
  install(dir, opts) { return {}; },
  formatBrief(role, markdown) { return markdown; },
}
```

### 3. `Companion` (`src/companions/registry.mjs`)

Register optional external workflow companions via `registerCompanion(companion)`:

```js
{
  id: 'my-companion',
  description: 'Optional external inbox/handoff companion',
  detect(dir) { return false; },
  readUserInbox(dir) { return ''; },
  onBrief(role, text, meta) {},
  onHandoff(role, content, meta) {},
}
```

---

## License

MIT
