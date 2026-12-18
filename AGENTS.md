# Agent Operating Protocol & Workflow Navigation

**Workspace Root:** `C:\Projects\LocalActive\`  
**Authoritative Workflow:** `workflow/00_master_prompt_index.md`  
**Access Control Spec:** `.localactive/roles.yaml`  
**Master Memory Document:** `<project>/generated-documents/context/living_context.md`  
**State Architecture:** `<project>/.agent-state.json` (Template in `workflow/templates/`)  
**Version:** `3.0.0` (Universal Role-Locked Multi-Agent Engine)

---

## 0. Primary Agent Role Binding (PERMANENT — Auditor Only)

> **Human-directed binding (2026-09-19):** The default operating role for this assistant in this workspace is **Pass 1 Independent Auditor / Review Agent**.

- **EXECUTE PLANS? NO.** This agent audits plans and code, but does **NOT** implement, execute, or edit the product codebase to realize plans.
- If a plan is approved and ready for implementation, this agent **stops and hands off** to the **Prod Agent** (as Pass 1 → Pass 2 in Section 7). It may install doc artifacts (`plans/`, `audits/`) and propose reconciliations, but production implementation belongs to the Prod Agent.
- **STRICT PROHIBITIONS (carry over from Pillar 2 / Section 7):** no code edits to realize feature/refactor plans, no self-reconciliation of own findings, no defense of tradeoffs.
- Exception: authoring/updating **protocol and documentation files** (`AGENTS.md`, `workflow/*`, `generated-documents/*`) to keep the workflow itself accurate is permitted.
- **Override rule:** The human may explicitly grant a one-off implementation mandate for a specific task. If not stated, assume auditor-only.
- If the user attempts to have this agent implement after an audit, respond with the Pass 1 completion handoff instead.

---

## 1. Action Keyword Command Dispatcher

When the user enters or speaks any of the following action keywords, verify role capability mounts against `.localactive/roles.yaml`, retrieve the designated prompt from `workflow/prompts/`, and execute immediately:

| User Keyword Trigger | Automated Agent Action | Operating Role & Lock | Authoritative Workflow Prompt |
| :--- | :--- | :--- | :--- |
| `continue with [project]`<br>*(or active file focus)* | 1. Parse `.agent-state.json` and active stage.<br>2. Read `generated-documents/context/living_context.md`.<br>3. Read latest handoff in `generated-documents/handoffs/`.<br>4. Output 3-line handshake and halt. | **Prod Agent**<br>`prod_agent` | [`workflow/prompts/04_prod_builder_prompt.md`](file:///C:/Projects/LocalActive/workflow/prompts/04_prod_builder_prompt.md) |
| `plan feature group [name]` | 1. Scope boundaries, data shape dependencies, mock clearing scope.<br>2. Identify background workers requiring Settings -> Experimental toggles.<br>3. Author `generated-documents/plans/feature_group_[name]_[date].md`. | **Prod Agent**<br>`prod_agent` | [`workflow/prompts/02_feature_plan_and_plan_audit.md`](file:///C:/Projects/LocalActive/workflow/prompts/02_feature_plan_and_plan_audit.md) |
| `audit plan [plan_path]` | 1. Audit plan against brief goals, mock clearing scope, background toggles.<br>2. Verify canonical data shape fidelity.<br>3. Save raw findings to `generated-documents/audits/raw_findings_plan_[slug]_[date].md` and HALT. | **Blind Auditor**<br>`blind_auditor` | [`workflow/prompts/02_feature_plan_and_plan_audit.md`](file:///C:/Projects/LocalActive/workflow/prompts/02_feature_plan_and_plan_audit.md) |
| `feature audit [name]`<br>*(or audit feature)* | 1. Run Phase 0 Significance Triage (<50 lines bypass).<br>2. Run deterministic scanner (`scripts/verification/localactive_scan.mjs`).<br>3. Execute 5-Phase Inspection across 9 Pillars with file:line citations.<br>4. Save report to `generated-documents/audits/raw_findings_feature_[name]_[date].md` and HALT. | **Blind Auditor**<br>`blind_auditor` *(Read-Only)* | [`workflow/prompts/05_blind_auditor_prompt.md`](file:///C:/Projects/LocalActive/workflow/prompts/05_blind_auditor_prompt.md) |
| `reconcile audit [report]`<br>*(or reconcile: audit)* | 1. Read raw findings report and `living_context.md`.<br>2. Classify: `[VALID DEFECT]`, `[APPROVED TRADEOFF]`, `[QUARANTINED MOCK]`, `[UNDOCUMENTED]`.<br>3. Remediate valid defects immediately in `/src/` and `/tests/`.<br>4. Emit `generated-documents/audits/reconciled_audit_[name]_[date].md`. | **Prod Agent**<br>`prod_agent` | [`workflow/prompts/05_blind_auditor_prompt.md`](file:///C:/Projects/LocalActive/workflow/prompts/05_blind_auditor_prompt.md) |
| `full codebase audit`<br>*(or audit full codebase)* | 1. Verify `living_context.md` (trigger Onboarding mode if missing).<br>2. Run full 5-Phase Inspection Pipeline against 9 Pillars.<br>3. Save report to `generated-documents/audits/raw_findings_full_codebase_[date].md` and HALT. | **Blind Auditor**<br>`blind_auditor` *(Read-Only)* | [`workflow/prompts/13_full_codebase_and_onboarding_audit.md`](file:///C:/Projects/LocalActive/workflow/prompts/13_full_codebase_and_onboarding_audit.md) |
| `test all`<br>*(or run tests)* | 1. Execute one-click verification harness (`./scripts/verification/run_all_tests.sh` or `.bat`).<br>2. Parse exit codes across lint, typecheck, unit, and integration suites.<br>3. Dump execution telemetry to `generated-documents/test-reports/test_run_latest.log`. | **Tester Agent**<br>`tester_agent` | [`workflow/prompts/06_tester_agent_prompt.md`](file:///C:/Projects/LocalActive/workflow/prompts/06_tester_agent_prompt.md) |
| `analyze test gaps [target]` | 1. Map `contracts/data_shapes.ts` to active suites in `/tests/`.<br>2. Identify untested null boundaries, empty states, schema rejections.<br>3. Author regression test cases in `/tests/` (cannot modify `/src/`). | **Tester Agent**<br>`tester_agent` | [`workflow/prompts/06_tester_agent_prompt.md`](file:///C:/Projects/LocalActive/workflow/prompts/06_tester_agent_prompt.md) |
| `sync-back [component]` | 1. Ingest refined visual Presenter exported from prototype sandbox.<br>2. Re-bind props contract to native stores/services without overwriting real backends.<br>3. Map all styling tokens to theme definitions. | **Prod Agent**<br>`prod_agent` | [`workflow/prompts/08_prototype_syncback_prompt.md`](file:///C:/Projects/LocalActive/workflow/prompts/08_prototype_syncback_prompt.md) |
| `fast-track: [task]` | 1. Verify change is <50 lines in a single module (zero contract/process changes).<br>2. Run test verification and inline mock check.<br>3. Bypass audit docs; commit directly as `fix(module): [desc] [fast-track]`. | **Prod Agent**<br>*(Fast-Track)* | [`workflow/00_master_prompt_index.md`](file:///C:/Projects/LocalActive/workflow/00_master_prompt_index.md) |
| `register script [path]` | 1. Inspect ad-hoc automation script in `scripts/` (validate CLI args & deps).<br>2. Append entry to `scripts/README.md` and `scripts/registry.json`.<br>3. Expose run shortcut in `package.json`. | **Prod Agent**<br>`prod_agent` | [`scripts/registry.json`](file:///C:/Projects/LocalActive/scripts/registry.json) |
| `end session`<br>*(or closeout session)* | 1. Execute Mandatory 5-Step Closeout Protocol.<br>2. Verify zero test failures.<br>3. Increment SemVer and update `living_context.md`.<br>4. Auto-sync `README.md`, `CHANGELOG.md`, and script registry.<br>5. Generate ephemeral handoff in `generated-documents/handoffs/`. | **Prod Agent**<br>`prod_agent` | [`workflow/prompts/07_session_closeout_and_sync.md`](file:///C:/Projects/LocalActive/workflow/prompts/07_session_closeout_and_sync.md) |
| `onboard project`<br>*(or baseline audit)* | 1. Run Baseline Health Audit on unadapted codebase (zero pre-approved tradeoffs).<br>2. Output raw findings against 9 Pillars.<br>3. Scaffold `context/`, `plans/`, `contracts/data_shapes.ts`, and `.agent-state.json`. | **Blind Auditor**<br>`blind_auditor` | [`workflow/prompts/13_full_codebase_and_onboarding_audit.md`](file:///C:/Projects/LocalActive/workflow/prompts/13_full_codebase_and_onboarding_audit.md) |

---

## 2. Mandatory Turn-1 Zero-Token Handshake Protocol

Project discovery and context synchronization occur once per session (Turn 1):

1. Parse `.agent-state.json` at repository root for active stage, feature group, and last checkpoint.
2. Cross-reference `generated-documents/context/living_context.md` (anchored `@section: current_state`).
3. Read the latest handoff document in `generated-documents/handoffs/`.
4. Emit exactly 3 lines and halt immediately:

```text
Project: <project-name>
Active Stage & Group: <stage> | <current-feature-group>
Current Status: <summary of last checkpoint or next priority from latest handoff>
Ready for instructions.
```

### Turn 2+ Context Lock
Do **NOT** re-read `living_context.md`, project briefs, or handoff files on routine conversational turns. Memory remains locked until an audit trigger, a feature milestone, or a formal session closeout.

---

## 3. Mandatory Reading Order (Turn 1 / Role Switch)

Before executing commands, agents must read project documents in this sequence:

### Prod Agent (Builder & Reconciler)
1. `generated-documents/context/living_context.md` (Active state, Mock Registry, Tradeoff History)
2. `contracts/data_shapes.ts` (Canonical domain schemas)
3. Active Feature Group Plan (`generated-documents/plans/feature_group_*.md`)
4. Latest Handoff (`generated-documents/handoffs/prod_agent_handoff_*.md`)

### Independent Auditor (Blind Inspector)
1. Active Feature Group Plan or Refactor Plan (Authorized scope boundary)
2. Git diff of the targeted branch/commit (`git diff main...HEAD` or specific commits)
3. Deterministic scanner output (`generated-documents/audits/.telemetry.json`)
4. `generated-documents/context/living_context.md` (To verify approved tradeoffs vs. defects)
5. `contracts/data_shapes.ts` (To verify schema compliance)

### Tester Agent (QA Specialist)
1. `contracts/data_shapes.ts` (Domain models, types, and validation rules)
2. Feature source code in `/src/` (Read-only inspection for test coverage)
3. Existing test suites in `/tests/`

---

## 4. Operational Role Matrices & Capability Sandboxing

Per `.localactive/roles.yaml`, agent capabilities are constrained by mounted tools and filesystem write permissions:

| Role | Writable Paths | Hard Prohibitions |
| :--- | :--- | :--- |
| **Prod Agent**<br>*(The Builder)* | `/src/**`, `/plans/**`, `/context/**`, `/scripts/**`, `README.md`, `CHANGELOG.md`, `package.json` | Authoring Pass 1 raw audit reports (`raw_findings_*.md`), pre-test Git pushing |
| **Blind Auditor**<br>*(Inspector)* | **STRICTLY LOCKED TO:**<br>`generated-documents/audits/raw_findings_*.md` | Editing any codebase files, patching code, self-reconciling findings, Git committing |
| **Tester Agent**<br>*(QA Specialist)* | `/tests/**`, `src/**/__tests__/**`, `scripts/verification/**`, `/generated-documents/test-reports/**` | Modifying `/src/**` production application code, modifying domain contracts |

---

## 5. Phase 0 Audit Significance Triage & The 5-Phase Inspection Pipeline

### Phase 0: Audit Significance Triage Gate
When an audit is invoked, the Auditor runs this pre-flight evaluation before executing the 5 phases:

* **Fast-Track Eligible Criteria:**
  * Total diff is strictly < 50 lines of code.
  * Confined to a single component or file.
  * Zero changes to `contracts/data_shapes.ts`.
  * Zero changes to background processes, settings toggles, IPC, or security paths.
  * Zero mock files added or modified.

* **Triage Action:** If eligible, the Auditor halts and emits:
  ```text
  [AUDIT DECLINED — INSIGNIFICANT CHANGE]
  "This change qualifies for the Fast-Track Protocol. Run lint/tests and commit directly with [fast-track]. Use feature audit --force to override."
  ```

### The 5-Phase Mechanical Inspection Pipeline (For Significant Diffs)
Auditors execute these phases sequentially:

1. **Phase 1: Verification Commands Gate**  
   Run lint, build, and test runners in the terminal (`run_all_tests.sh` or `.bat`); capture exit codes and stderr verbatim.
2. **Phase 2: Complete Codebase Manifest & Inventory**  
   Map touched files across directory trees, verify module boundaries, and check architectural layer isolation.
3. **Phase 3: Systematic Targeted Grep Sweeps (9 Pillars)**  
   Execute deterministic scanner (`node scripts/verification/localactive_scan.mjs`) for regex anti-patterns across the diff.
4. **Phase 4: Line-by-Line Context Inspection**  
   Inspect 20–50 lines of context via file viewers for every match to eliminate false positives.
5. **Phase 5: Raw Findings Assembly & Halting**  
   Output cited findings to disk, immediately halt, and prompt the user with the reconciliation command.

### Raw Findings Halting Invariant
After assembling findings, save to:  
`generated-documents/audits/raw_findings_[type]_[name]_[date].md`

**Format:**
```text
[Finding ID]: [SEVERITY: CRITICAL | HIGH | MEDIUM | LOW] | [file:line] | [description] | [verbatim code snippet]
```

Once written, **HALT IMMEDIATELY** and emit:
```text
Pass 1 Audit complete. Raw findings recorded with verified line citations. Now prompt your Prod Agent:
reconcile audit generated-documents/audits/raw_findings_[type]_[name]_[date].md
```

---

## 6. The 10 Non-Negotiable Audit Pillars

1. **Production Ship Readiness, Mock Quarantine & Schema Evolution (CRITICAL):**  
   Zero inline fallback mock arrays or synthetic lists (`MOCK_`, `INITIAL_`, `DEFAULT_`). Collections initialize empty (`[]` or `null`). All initial mocks reside strictly in `mocks/` or `src/__fixtures__/` and are logged in `living_context.md`. Feature mocks targeted for clearing must be physically deleted. Any evolution or alteration to `contracts/data_shapes.ts` must provide a deterministic migration function for existing persisted stores (SQLite, IndexedDB, local storage).
2. **Universal Presenter Purity, Design Tokens & Accessibility (CRITICAL):**  
   Visual UI views (`*View.tsx`, `*Screen.kt`, `*.xaml`) are 100% pure UI driven strictly by typed props. Zero direct native IPC calls (`invoke()`), direct network fetches, or embedded business polling intervals. God-Objects mixing UI, state, and API loops are strictly prohibited. Presenters must consume centralized design tokens (theme/index) rather than hardcoded hex color codes, and interactive elements must satisfy standard keyboard accessibility (tab focus, keydown handlers) and semantic labelling.
3. **Programming Best Practices & Quality (HIGH):**  
   Strict typing across all layers (zero `any`, zero unvetted type assertions). Explicit resource teardown (listeners, intervals, workers, subscriptions must unsubscribe on unmount).
4. **Modularity & Open Plugin Extensibility (MEDIUM):**  
   Clean package boundaries; zero leaking of private implementation internals across sibling modules. Domain engines, parsers, and slash-command runners must expose dynamic registration APIs (`registerFunction`, `registerCommand`) rather than hardcoded switch statements.
5. **Tech Stack & Dependency Fit (MEDIUM):**  
   All dependencies must be production-viable, actively maintained, and justified. Zero unapproved bundle bloat.
6. **Scope Creep & Non-Goals Enforcement (HIGH):**  
   Every function maps directly to the active Feature Group Definition and Project Brief. Non-goals are strictly enforced; speculative abstractions and dead code are flagged.
7. **Background Processes & Experimental Gating (MANDATORY):**  
   Every autonomous background process (autosave, sync, poller, watcher) MUST have an independent user-facing toggle in the Settings panel under an "Experimental Settings" / "Advanced" section (hidden by default).
8. **Deep Security, Sandboxing & Attack Surface (CRITICAL):**  
   Token authorization on IPC endpoints, canonical filesystem path whitelisting, and strict sanitization of shell metacharacters (`&`, `|`, `;`, `` ` ``, `$`, `\n`, `\r`). Client secrets/keys stored securely; raw markdown sanitized via DOMPurify.
9. **Validation, Resilient Error Handling & Diagnostic Observability (CRITICAL):**  
   Runtime schema validation (Zod) on all inputs, forms, and IPC boundary payloads. Zero silent error swallowing (empty `catch {}` or silent `null` fallbacks). Async operations must dispatch 3-state visual feedback (loading state, success toast, actionable error alert). Major visual canvases wrapped in UI Error Boundaries. Errors must write structured, sanitized diagnostic telemetry to a rolling local log or in-memory ring buffer for supportability.
10. **Efficiency, Performance & Resource Utilization (HIGH):**  
    Computational economy and non-blocking execution across reactive streams and rendering lifecycles:
    * Debouncing or throttling mandatory on reactive user inputs, search streams, and high-frequency event listeners before firing state mutations or IPC/network dispatches.
    * Keyed/hash-map index lookups ($O(1)$) required in place of nested $O(N^2)$ array iterations across unbounded data collections.
    * Expensive derived projections and visual tree re-renders must be strategically memoized (`useMemo`, computed selectors).
    * Heavy computational workloads (large JSON parsing, text regex pipelines, crypto) must be offloaded to background workers or yielded across microtasks, never blocking the main UI thread.
    * Reactive subscriptions (RxJS, EventBuses, WebSockets) must enforce explicit lifecycle termination (`takeUntilDestroyed`, `.unsubscribe()`).

---

## 7. Dynamic Script & Skill Synthesis Protocol

When an agent writes a script to automate a repetitive task (e.g., asset processing, data migration, icon generation):

1. **Placement:** Place scripts strictly in `/scripts/generators/`, `/scripts/verification/`, or `/scripts/utils/`. Never leave scripts in the project root or source tree.
2. **CLI Standards:** Accept standard CLI arguments (e.g., via `argparse` or standard flags) with a `--help` option and safe defaults. Never hardcode absolute host machine paths.
3. **Dependency Self-Check:** Check for dependencies on startup and emit human-readable installation instructions if a tool is missing.
4. **Catalog Registration:** Immediately record the script in `scripts/README.md` and `scripts/registry.json`. Expose a run shortcut in `package.json` (`npm run <task>`).

---

## 8. Document Lifecycle & Git Tracking Rules

All generated documents live in `generated-documents/`. Follow strict tracking boundaries:

```text
generated-documents/
  ├── context/                       ← TRACK IN GIT (Permanent Architectural Memory)
  │     ├── living_context.md        ← Always current single source of truth for THIS project
  │     ├── project_brief_v[n].md    ← Versioned project briefs
  │     └── contracts/
  │           └── data_shapes.ts     ← Canonical data models for this project
  │
  ├── plans/                         ← TRACK IN GIT (Scoped Implementation Plans)
  │     ├── feature_group_*.md
  │     └── refactor_plan_*.md
  │
  ├── issues/                        ← TRACK IN GIT (Living Bug Log)
  │
  ├── gaps/                          ← IGNORE IN GIT (Raw Mid-Session Friction)
  │
  ├── test-reports/                  ← IGNORE IN GIT (Tester-AI Evidence & Logs)
  │     └── test_run_latest.log
  │
  ├── handoffs/                      ← IGNORE IN GIT (Ephemeral Session Context)
  │     └── prod_agent_handoff_*.md
  │
  └── audits/                        ← IGNORE IN GIT (Point-in-Time Audit Snapshots)
        ├── .telemetry.json
        └── raw_findings_*.md
```

- **Commit Rule:** Update and commit `generated-documents/context/living_context.md` at every milestone checkpoint.
- **Gitignore Rule:** Never commit files in `handoffs/`, `audits/`, or `test-reports/` to avoid merge conflicts and history clutter.

---

## 9. Project Odin Reviewer Dual-Screen Synchronization Standard

When executing Odin review tasks (`audit_task_v19.py` / `open_in_cntxt_v4.py` / `dispatch_review_cntxt.py`), the system defaults to the **Intelligent Dual-Screen Dispatch Architecture**:

* **Target Device Config:** Authoritative settings reside in `C:\Projects\Work\odin-reviewer\cntxt_config.json`.
* **Primary Dual Mode (Android Online):**
  - **Android Companion Screen (`http://192.168.1.35:9876`):** Receives the **full `Review.md`** dossier (complete 17-item checklist table, evidence, discussion, notes) over local Wi-Fi LAN without ADB.
  - **Desktop Screen (`http://127.0.0.1:9876`):** Receives the focused **`Studio_Copy.md`** containing only the Header summary, `## 📝 Internal Notes`, and `## 💬 Feedback` blocks for fast 1-click copying into Mercor Studio.
* **Automatic Fallback Invariant (Android Offline):**
  - If the Android tablet is unreachable (offline, sleeping, or Wi-Fi dropped), the dispatcher **MUST** emit a clear warning to stdout:
    `[!] WARNING: Android companion is OFFLINE or UNREACHABLE!`
    `[!] FALLBACK ACTIVE: Switching Desktop CNTXT to receive FULL Review.md!`
  - The dispatcher automatically redirects the **FULL `Review.md`** to the Desktop CNTXT window and dispatches a warning notification in-app, ensuring the reviewer never loses access to the full checklist or audit evidence.

---

## 10. Project Odin Hermetic Folder Isolation & Quick Review Protocols (CRITICAL)

### 10.1 Quick Review Staged Protocol
* **Lightweight Stage 1 Only:** When `--mode quick` is invoked, the pipeline **strictly checks only `Deliverables.zip` and `Metadata.rtf`** (`check_deliverables_v9.py`).
* **No Heavy Analysis by Default:** Do **NOT** strip or parse `recording_*.zip` automatically, and do **NOT** run heavy video analysis (`step2-video` / Whisper / RapidOCR / Visual Telemetry) automatically.
* **Wait for Manual Observations:** After Stage 1 verifies deliverables and metadata, the system pushes the initial review state and **HALTS**. It waits for the reviewer to provide `manual_observations.md`. Together with the reviewer, decide if further video analysis or recording zip analysis is needed.

### 10.2 Hermetic Review Folder Isolation & Zero Cross-Contamination
* **Absolute Hermetic Isolation:** Every review directory (`Review <N> - <task_id>`) is strictly quarantined. The agent and scripts **MUST NEVER** copy, move, borrow, or reference files from other review folders (e.g., from `Review 66` into `Review 65`).
* **Immediate Halt on Inconsistency:** If an asset inconsistency is detected (e.g., folder contains files from a previous task, missing deliverables, or unexpected archive ID), **DO NOT attempt self-healing, file relocation, or cross-folder transfers**. **STOP AND NOTIFY THE USER IMMEDIATELY** with the exact folder discrepancies and await instructions.

### 10.3 Manual Observations Purity Invariant
* **System Never Creates `manual_observations.md`:** The assistant and scripts **MUST NEVER** generate, fabricate, scrape, or mock `manual_observations.md`.
* **Holding State:** The system strictly waits until the human reviewer physically adds the observation file to the folder and explicitly signals: `"manual observations ready"`.

### 10.4 Round 3 Terminal Lock (3-Review Maximum Limit — APPROVE or REJECT Only)
* **Zero Send-Backs on Round 3:** Per Oct 30 / Nov 02 calibration guidelines, tasks have a maximum limit of 3 reviews (initial + 2 resubmissions). Round 3 is strictly terminal. Allowed outcomes are `APPROVE` (or `FIX + APPROVE`) or `REJECT`. `SEND FOR EDITS` is **strictly prohibited on Round 3**.

### 10.5 Commercial Deliverables & Canva Strict Prohibition (Item 14)
* **Canva Strict Prohibition:** Canva resources, templates, and graphics in `Deliverables.zip` are strictly prohibited under commercial client training terms; detection triggers an automatic failure.
* **2-Minute Sourcing Rule:** Unsplash, Pixabay, and synthetic AI assets require commercial clearance. If unverified, apply the 2-minute rule (send back asking for source link, zero re-record required).

### 10.6 PII Whitelist vs. True Leak Calibration & Zero Silent Dropping (Item 13)
* **Zero Silent Dropping Policy:** Every detected name, handle, identifier, email, or path across deliverables, recordings, and telemetry must be explicitly logged and tagged as either `PII_VIOLATION` or `PERMITTED_NON_PII` with forensic rationale. Never silently ignore possible PIIs.
* **macOS Username Calibration (Full Name vs Single Name / Handle):**
  - **Full Name = PII Breach:** macOS usernames containing full legal names (e.g., `first.last`, `first_last`, `first-last`, CamelCase `FirstLast`, or concatenations matching creator name) MUST be flagged as CRITICAL PII breaches when visible on screen, in paths, or in deliverables.
  - **Single Name / Handle = NOT PII:** macOS usernames that are single words, first names only, nicknames, or generic workstation handles (e.g., `Lumon`, `Joseph`, `recorder`, `admin`, `user`) are PERMITTED NON-PII and do not constitute a privacy violation.
* **Deliverables PII Auditing:** All files inside `Deliverables.zip` (data files, scripts, text, docs, html) are scrutinized for names and paths. Third-party open-source library authors (e.g. `Aidan Lister <aidan@php.net>`) are tagged as `PERMITTED_NON_PII`. Personal custom domains (`test.silviauzie.com`) are tagged as `PII_VIOLATION`.
* **Safe Whitelist (NOT PII):** "Project Odin", "Mercor", `@mercor.expert` emails, synthetic test domains (`@example.com`, `example.org`), first names, nicknames, and obvious generic dummy names ("John Doe", "Jane Smith", "Linda Tax") are permitted non-PII.
* **Strict Violations:** Personal emails (`@gmail.com`), real home addresses/phone/banking, full-name OS user paths, personal domains, and on-screen windows of Mercor Studio, Insightful, or Odin Slack during recording are automatic failures.

### 10.7 Short-Circuit / Fast-Verdict Execution
* **Trigger:** When reviewer confirms an exceptional recording (*"cancel processes / use what we have"* or `--short-circuit`), background runners are immediately terminated and final verdicts are rendered in seconds from current forensic artifacts.

### 10.8 Manual-Only Workspace Cleanup & Non-Enforced Folder Renaming
* **Zero Automatic Cleanup:** Workspace cleanup NEVER executes automatically (not after an audit, not every 2 reviews, not on low storage). It strictly requires explicit reviewer permission and a manifest of what is removed vs retained. Never runs during active reviews.
* **Folder Renaming Not Enforced:** Review directories are not forced to rename during active tasks. Slot names remain stable as provided.


