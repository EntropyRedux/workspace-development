# LocalActive v3.0 — Universal Multi-Agent Engineering Engine

[![LocalActive v3.0](https://img.shields.io/badge/LocalActive-v3.0.0-blue.svg)](https://github.com)
[![Multi-Agent](https://img.shields.io/badge/Role--Locked-Multi--Agent-success.svg)](https://github.com)
[![Cross-Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-brightgreen.svg)](https://github.com)

**LocalActive v3.0** is an open-source, role-locked multi-agent engineering framework engineered for solo developers collaborating with AI coding agents (Claude Code, Cline, Antigravity, OpenCode, Cursor, Codex).

It guarantees **zero architectural drift**, **mock quarantine**, **presenter purity**, and **permanent memory synchronization** across any operating system and device.

---

## ⚡ 1-Click Installation (Zip & Unpack to Any Device)

When cloning or downloading this repository on any device, install LocalActive with **zero configuration**:

### On Windows
Double-click `install.bat`, or in CMD / PowerShell run:
```cmd
install.bat
# You will be prompted: "Enter destination workspace path [default: C:\Projects\LocalActive]: "

# Or pass the destination path directly:
install.bat C:\Projects\MyWorkspace
```

### On macOS / Linux / WSL
In your terminal, run:
```bash
chmod +x install.sh
./install.sh
# You will be prompted: "Enter destination workspace path [default: ~/Projects/LocalActive]: "

# Or pass the destination path directly:
./install.sh ~/Projects/MyWorkspace
```

---

## 📦 Packaging Workflow (`pack.bat` / `pack.sh`)

Whenever you improve the workflow prompts, contracts, or verification scripts in `workspace-dev`, re-bundle the distribution zip with a single command:
```bash
# On Windows:
pack.bat

# On Linux / macOS:
./pack.sh

# Or via npm:
npm run pack
```
This generates `localactive-v3.0.zip` ready for git commit or GitHub Releases.

---

## 📁 Repository Architecture

```text
workspace-dev/
├── setup.bat                     # 1-Click Windows installer
├── setup.sh                      # 1-Click Linux / macOS installer
├── init_localactive.mjs          # Cross-platform installation engine
│
├── AGENTS.md                     # Canonical Agent Operating Protocol & Dispatcher
├── .localactive/
│   ├── roles.yaml                # Role-Based Access Control (RBAC) & capability matrix
│   └── schemas/
│       └── agent-state.schema.json # JSON Schema for validating session state
│
├── workflow/
│   ├── 00_master_prompt_index.md # 6-stage lifecycle navigation map
│   ├── prompts/                  # 18 standalone single-responsibility system prompts
│   └── templates/                # Scaffolding templates (data shapes, living context)
│
├── contracts/
│   └── data_shapes.ts            # Canonical domain data models & Zod runtime schemas
│
├── scripts/
│   ├── registry.json             # Dynamic tool & automation registry
│   ├── README.md                 # Automation guide
│   └── verification/
│       ├── run_all_tests.mjs     # Polyglot verification engine
│       ├── run_all_tests.sh      # POSIX one-click test runner
│       ├── run_all_tests.bat     # Windows one-click test runner
│       ├── check_contract_sync.mjs # SHA-256 contract byte-parity verifier
│       └── localactive_scan.mjs  # Phase 3 deterministic 9-pillar scanner
│
└── templates/                    # Starter templates for new projects
    ├── agent-state.json
    ├── agent-state.schema.json
    ├── data_shapes.ts
    └── living-context.template.md
```

---

## 🛡️ The 9 Non-Negotiable Audit Pillars

Every AI agent operating within LocalActive is constrained by 9 core architectural invariants:

1. **Production Ship Readiness & Mock Quarantine (CRITICAL):** Zero inline fallback mock arrays (`MOCK_*`, `fake*`). Collections initialize empty (`[]` or `null`).
2. **Universal Presenter Purity (CRITICAL):** Visual UI views (`*View.tsx`, `*Screen.kt`) are 100% pure UI with zero native IPC (`invoke()`), direct network fetches, or embedded polling loops.
3. **Programming Best Practices & Quality (HIGH):** Strict typing across all layers (zero `any`). Explicit resource teardown on unmount.
4. **Modularity & Open Plugin Extensibility (MEDIUM):** Clean package boundaries; dynamic registration APIs instead of monolithic switch statements.
5. **Tech Stack & Dependency Fit (MEDIUM):** Production-viable, vetted dependencies only.
6. **Scope Creep & Non-Goals Enforcement (HIGH):** Code strictly maps to active feature group definitions.
7. **Background Processes & Experimental Gating (MANDATORY):** Every autonomous background process (watcher, sync daemon) MUST have an independent user-facing toggle under `Settings -> Experimental`.
8. **Deep Security & Attack Surface (CRITICAL):** Token authorization on IPC boundaries; sanitization of shell metacharacters and HTML.
9. **Validation & Resilient Error Handling (CRITICAL):** Runtime schema validation (Zod) on all boundaries; zero silent error swallowing (`catch {}`); actionable 3-state feedback.

---

## 🔄 Two-Pass Independent Audit Flow

1. **Pass 1 (Blind Auditor):** Read-only agent executes automated scanning (`node scripts/verification/localactive_scan.mjs`), cites exact `file:line` locations, authors a raw findings report, and **halts immediately**.
2. **Pass 2 (Prod Agent):** Builder agent reconciles findings, fixes defects in source code and tests, updates `living_context.md`, and runs verification suites before committing.

---

## 📄 License

MIT License. Designed for solo developers and autonomous agent collaboration.
