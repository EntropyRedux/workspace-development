# LocalActive v3.0 Master Prompt Index & Operational Navigation
**Authoritative Index:** `workflow/00_master_prompt_index.md`  
**Canonical Dispatcher:** `AGENTS.md`  
**Access Control:** `.localactive/roles.yaml`  
**State Architecture:** `.agent-state.json` & `generated-documents/context/living_context.md`  

---

## 1. SYSTEM OVERVIEW & WORKFLOW ENGINE

LocalActive v3.0 is a role-locked, multi-agent operating engine engineered for solo developers collaborating with AI coding agents (Claude Code, Cline, OpenCode, Agy, Cursor, Codex). The system guarantees zero architectural drift, zero mock leakage, strict separation between presentation and native logic, and permanent project memory.

### The Three Core Operating Rules
1. **Canonical Root Rule:** `Repo/Active/workspace-dev/` is the authoritative source of truth. Mirror locations sync outward; never edit operational mirrors directly.
2. **Two-Pass Audit Rule:** Pass 1 Blind Auditor inspects, cites exact `file:line` locations, and halts immediately. Pass 2 Prod Agent reconciles findings against `living_context.md` and remediates defects in code before commit.
3. **Turn-1 Handshake Rule:** Discovery occurs once per session. On Turn 1, the agent reads `living_context.md` and the latest handoff, emits a 3-line handshake, and halts. Routine conversational turns never re-read context documents.

---

## 2. THE 6-STAGE LIFECYCLE & PROMPT REGISTRY

| Stage | Stage Identifier | Purpose | Authoritative Prompt Files | Primary Role |
| :--- | :--- | :--- | :--- | :--- |
| **0** | `STAGE_0_PLANNING` | Ideation, Scope, Risk Analysis, and LCD Init | `01_project_brief_template.md`<br>`12_architecture_audit.md`<br>`living_context.template.md` | Human Partner<br>Consultative Auditor<br>Prod Agent |
| **1** | `STAGE_1_SCOPING_AND_PLAN_AUDIT` | Feature Group Scoping & Independent Plan Audit | `02_feature_plan_and_plan_audit.md` | Prod Agent<br>Blind Auditor |
| **1.5** | `STAGE_1_5_SANDBOX_PROTOTYPE` | High-Fidelity Visual & Behavioral Prototyping | `03_prototype_specifier_prompt.md`<br>`14_pre_export_sandbox_audit.md`<br>`15_sandbox_handoff_and_session_opener.md` | Prototyping Sandbox<br>(AI Studio / v0 / Bolt) |
| **2** | `STAGE_2_IMPLEMENTATION_AND_AUDIT` | Polyglot Native Porting & Feature Implementation | `04_prod_builder_prompt.md`<br>`18_post_port_audit_protocol.md`<br>`05_blind_auditor_prompt.md` | Prod Agent<br>Blind Auditor |
| **3** | `STAGE_3_QA_AND_TEST_HARNESS` | QA Automation & Behavioral Verification | `06_tester_agent_prompt.md` | Tester Agent |
| **4** | `STAGE_4_CLOSEOUT_AND_VERSIONING`<br>`STAGE_4_REFACTOR` | Session Closeout & Semantic Versioning<br>Surgical Defect Remediation Cycle | `07_session_closeout_and_sync.md`<br>`09_refactor_plan_and_plan_audit.md`<br>`10_refactor_execution_and_audit.md`<br>`16_auditor_handoff_and_session_opener.md` | Prod Agent<br>Blind Auditor |
| **5** | `STAGE_5_PROTOTYPE_SYNCBACK` | Bi-Directional UI Polish & Re-binding | `08_prototype_syncback_prompt.md` | Sandbox Specifier<br>Prod Agent<br>Blind Auditor |
| **Cross** | `CROSS_STAGE_GOVERNANCE` | Friction Resolution, Full Audits & Memory Updates | `11_friction_sparring_session.md`<br>`13_full_codebase_and_onboarding_audit.md`<br>`17_living_context_update_prompt.md` | Human Partner<br>Prod Agent<br>Blind Auditor |

---

## 3. PROMPT MASTER INDEX (NUMERICAL MAPPING)

### Stage 0: Ideation, Planning & Memory Initialization
* **Prompt 01:** `workflow/prompts/01_project_brief_template.md`  
  *Role:* Human + Planning Partner  
  *Function:* Synthesizes brainstormed vision, platform context, MVP goals, explicit non-goals, and background daemon toggles into `project_brief_v1.0.md`.
* **Prompt 02:** `workflow/prompts/12_architecture_audit.md`  
  *Role:* Consultative Architecture Partner (Advisory Mode)  
  *Function:* Adversarial pre-scaffolding risk analysis of `project_brief_v1.0.md` against the 9 Pillars. Renders `APPROVED`, `CONDITIONAL`, or `NOT READY`.
* **Prompt 03 (State Init):** `generated-documents/context/living_context.template.md` & `.agent-state.json`  
  *Role:* Prod Agent  
  *Function:* Initial scaffolding of the permanent project memory and machine-readable Turn-1 handshake state.

### Stage 1 & 1.5: Scoping, Prototyping & Plan Auditing
* **Prompt 04 (Plan & Audit):** `workflow/prompts/02_feature_plan_and_plan_audit.md`  
  *Role:* Prod Agent (Plan Author) + Independent Blind Auditor (Pass 1 Plan Auditor)  
  *Function:* Scopes implementation boundaries, canonical data shapes, and physical mock clearing plans into `feature_group_{{slug}}_{{date}}.md`.
* **Prompt 05 (Sandbox Master):** `workflow/prompts/03_prototype_specifier_prompt.md`  
  *Role:* Prototyping Sandbox (`ai_studio` / Web Sandbox)  
  *Function:* Master system prompt for rapid UI prototypes. Enforces functional completeness, theme tokens, starter templates, and anti-mock policies.
* **Prompt 06 (Pre-Export Audit):** `workflow/prompts/14_pre_export_sandbox_audit.md`  
  *Role:* Sandbox Compliance Inspector (Advisory)  
  *Function:* Final compliance gate inside the sandbox before code export. Enforces zero inert dummy buttons, canonical type alignment, and experimental toggles.
* **Prompt 07 & 08 (Sandbox Handoff & Opener):** `workflow/prompts/15_sandbox_handoff_and_session_opener.md`  
  *Role:* Sandbox Specifier  
  *Function:* Captures complete visual component inventories, theme mappings, and behavioral contracts into `ai_studio_handoff_{{date}}.md`; opens fresh sandbox threads with zero context loss.

### Stage 2: Native Porting & Feature Group Implementation
* **Prompt 09 (Polyglot Porting & Prod Implementation):** `workflow/prompts/04_prod_builder_prompt.md`  
  *Role:* Prod Agent (`prod_agent`)  
  *Function:* Translates sandbox specifications into decoupled native layers (Presenters, Headless Stores, Native Services). Implements domain logic, clears quarantined mocks, and binds experimental toggles.
* **Prompt 10 (Post-Port Audit):** `workflow/prompts/18_post_port_audit_protocol.md`  
  *Role:* Independent Blind Auditor (Pass 1) + Prod Agent (Pass 2)  
  *Function:* Verifies initial native port against sandbox specification, Universal Presenter Purity, and physical mock quarantine.
* **Prompt 11 (Session Closeout):** `workflow/prompts/07_session_closeout_and_sync.md`  
  *Role:* Prod Agent (`prod_agent`)  
  *Function:* Mandatory 5-Step protocol executing test runners, verifying data shapes, bumping SemVer, updating `living_context.md`, writing `CHANGELOG.md`, and authoring the Turn-1 handshake.
* **Prompt 12 (Turn-1 Resume Opener):** Defined in `AGENTS.md` and `07_session_closeout_and_sync.md`  
  *Role:* Prod Agent (`prod_agent`)  
  *Function:* Standard 3-line zero-token context handshake executed on Turn 1 of any resuming session.

### Stage 3: Verification & Test Harness Specialist
* **Prompt 13 (QA & Testing Specialist):** `workflow/prompts/06_tester_agent_prompt.md`  
  *Role:* Tester Agent (`tester_agent`)  
  *Function:* Authors deterministic test suites in `/tests/` covering behavioral contracts (`*.contract.md`), edge cases, Zod schema rejections, and user toast notifications. Maintains zero-token one-click test runners (`run_all_tests.sh` / `.bat`).

### Stage 4: Refactor Cycle & Technical Debt Remediation
* **Prompt 14 (Refactor Planning & Audit):** `workflow/prompts/09_refactor_plan_and_plan_audit.md`  
  *Role:* Prod Agent (Plan Author) + Independent Blind Auditor (Pass 1 Plan Auditor)  
  *Function:* Synthesizes audit defects into root-cause remediation plans in `refactor_plan_{{slug}}_{{date}}.md`. Audits plan for dependency order and scope containment.
* **Prompt 15 (Refactor Execution & Completion Audit):** `workflow/prompts/10_refactor_execution_and_audit.md`  
  *Role:* Prod Agent (Executor) + Independent Blind Auditor (Pass 1 Auditor) + Prod Agent (Pass 2 Reconciler)  
  *Function:* Surgical code remediation without improvisation; verifies 9 Pillars and full test suite passage before closeout.
* **Prompt 16 (Auditor Handoff & Opener):** `workflow/prompts/16_auditor_handoff_and_session_opener.md`  
  *Role:* Independent Blind Auditor (`blind_auditor`)  
  *Function:* Persists audit findings, accepted tradeoffs, and 9-Pillar health snapshots across auditor shifts in `auditor_handoff_{{date}}.md`.

### Stage 5: Bi-Directional UI Sync-Back
* **Prompt 17 (Prototype Sync-Back Protocol):** `workflow/prompts/08_prototype_syncback_prompt.md`  
  *Role:* Sandbox Specifier + Prod Agent + Blind Auditor  
  *Function:* Governs round-trip visual polish. Extracts rough Presenters to AI Studio for token restoration, re-binds them to production stores without breaking native services, and executes targeted audits.

### Cross-Stage Protocols & State Maintenance
* **Prompt 18 (Friction Sparring):** `workflow/prompts/11_friction_sparring_session.md`  
  *Role:* Human Partner + Prod Agent (Advisory Mode)  
  *Function:* Structured options analysis for platform roadblocks, compiler errors, or async races. Logs decisions into `friction.log.md` and `tradeoffs.log.md`.
* **Prompt 19 (Full Codebase & Onboarding Audit):** `workflow/prompts/13_full_codebase_and_onboarding_audit.md`  
  *Role:* Independent Blind Auditor (Pass 1) + Prod Agent (Pass 2)  
  *Function:* Whole-repo health check or onboarding audit for unadapted codebases. Establishes baseline findings and scaffolding plans.
* **Prompt 20 (Living Context Update):** `workflow/prompts/17_living_context_update_prompt.md`  
  *Role:* Prod Agent (`prod_agent`)  
  *Function:* Milestone state synchronization via structured markdown patch proposals for human review before updating `living_context.md` and `.agent-state.json`.

---

## 4. ACTION KEYWORD DISPATCH TABLE

When any of the following keyword triggers are entered, execute the corresponding protocol immediately:

| User Keyword Trigger | Automated Action | Primary Prompt File | Role Access Lock |
| :--- | :--- | :--- | :--- |
| `continue with [project]` | 1. Identify target project.<br>2. Read `living_context.md` and latest handoff.<br>3. Emit 3-line Turn-1 handshake and halt. | `AGENTS.md`<br>`07_session_closeout_and_sync.md` | `prod_agent` |
| `plan feature group [name]` | 1. Scope boundaries, data shapes, and mock clearing plan.<br>2. Author `feature_group_[name]_[date].md`. | `02_feature_plan_and_plan_audit.md` | `prod_agent` |
| `feature audit [name]` | 1. Execute 5-Phase Mechanical Inspection on feature diff.<br>2. Evaluate 9 Pillars with verified citations.<br>3. Save `raw_findings_feature_[name]_[date].md` and HALT. | `05_blind_auditor_prompt.md` | `blind_auditor` |
| `reconcile audit [path]` | 1. Read raw findings and `living_context.md`.<br>2. Classify items: DEFECT, TRADEOFF, MOCK, UNDOCUMENTED.<br>3. Remediate valid defects in code.<br>4. Emit reconciled audit report with final verdict. | `04_prod_builder_prompt.md`<br>`18_post_port_audit_protocol.md`<br>`10_refactor_execution_and_audit.md` | `prod_agent` |
| `port audit` | 1. Inspect native code against prototype spec.<br>2. Audit Presenter purity and physical mock quarantine.<br>3. Save `raw_findings_port_[date].md` and HALT. | `18_post_port_audit_protocol.md` | `blind_auditor` |
| `analyze test gaps [target]` | 1. Cross-reference `contracts/data_shapes.ts` and `*.contract.md`.<br>2. Author unit tests covering edge cases and error states.<br>3. Emit test gap analysis report. | `06_tester_agent_prompt.md` | `tester_agent` |
| `run tests` / `test all` | 1. Execute `./scripts/verification/run_all_tests.sh` (or `.bat`).<br>2. Record pass rates, linting output, and leak logs.<br>3. Emit QA execution report. | `06_tester_agent_prompt.md` | `tester_agent` |
| `spar friction [topic]` | 1. Halt code editing; switch to Thought Partner mode.<br>2. Evaluate options against core invariants.<br>3. Log resolution into `friction.log.md` and `tradeoffs.log.md`. | `11_friction_sparring_session.md` | `prod_agent` |
| `refactor plan` | 1. Extract valid defects from reconciled audit report.<br>2. Author surgical dependency-ordered remediation plan.<br>3. Save `refactor_plan_[slug]_[date].md`. | `09_refactor_plan_and_plan_audit.md` | `prod_agent` |
| `refactor audit` | 1. Inspect refactored files against approved plan.<br>2. Verify zero regressions and passing test suites.<br>3. Save `raw_findings_refactor_completion_[slug]_[date].md` and HALT. | `10_refactor_execution_and_audit.md` | `blind_auditor` |
| `sync-back [component]` | 1. Polish rough Presenter in AI Studio.<br>2. Re-bind Presenter to native store without touching backend.<br>3. Run targeted Pass 1 audit and Pass 2 reconciliation. | `08_prototype_syncback_prompt.md` | `prod_agent` / `blind_auditor` |
| `full codebase audit` | 1. Execute full 5-Phase Mechanical Sweep across whole repository.<br>2. Evaluate 9 Pillars with line citations.<br>3. Save `raw_findings_full_codebase_[date].md` and HALT. | `13_full_codebase_and_onboarding_audit.md` | `blind_auditor` |
| `onboard project` | 1. Switch to Baseline Health Audit mode (zero pre-approved tradeoffs).<br>2. Emit raw findings table + Onboarding Scaffolding Spec. | `13_full_codebase_and_onboarding_audit.md` | `blind_auditor` |
| `update living context` | 1. Run contract parity verification gate.<br>2. Present markdown delta proposal for human review.<br>3. Overwrite `living_context.md` and `.agent-state.json`. | `17_living_context_update_prompt.md` | `prod_agent` |
| `end session` / `wrap up` | 1. Execute Mandatory 5-Step Session Closeout Protocol.<br>2. Verify test suites, bump SemVer, update logs, write handoff.<br>3. Create git release commit and tag. | `07_session_closeout_and_sync.md` | `prod_agent` |
| `fast-track: [task]` | 1. Verify diff is < 50 lines on a single module (zero contract changes).<br>2. Run native tests + inline mock scan.<br>3. Create clean git commit: `fix(module): [desc] [fast-track]`. | `AGENTS.md` (Section 7) | `prod_agent` |

---

## 5. REPOSITORY DIRECTORY & ARTIFACT LIFECYCLE

All project documentation lives in `<project>/generated-documents/` governed by strict git tracking boundaries:

```text
generated-documents/
├── context/                         ← TRACK IN GIT (Permanent Architectural Memory)
│   ├── living_context.md            ← Authoritative single source of truth for THIS project
│   ├── project_brief_v1.0.md        ← Versioned scope, goals, non-goals, and invariants
│   └── ledgers/                     ← TRACK IN GIT (Externalized State Ledgers)
│       ├── decisions.log.md         ← Architectural Decisions Log (ADR entries)
│       ├── friction.log.md          ← Stack Friction Log & Sparring Resolutions
│       ├── tradeoffs.log.md         ← Reconciled Tradeoff History (Auditor Reference)
│       └── mock_registry.json       ← Machine-readable Quarantined Mock Registry
├── plans/                           ← TRACK IN GIT (Scoped Implementation Plans)
│   ├── feature_group_*.md           ← Feature Group Definitions
│   └── refactor_plan_*.md           ← Approved Refactor Plans
├── issues/                          ← TRACK IN GIT (Technical Debt & Bug Backlog)
├── test-reports/                    ← ADD TO .gitignore (Automated Test Execution Evidence)
│   ├── test_run_latest.log
│   └── test_gap_analysis_*.md
├── handoffs/                        ← ADD TO .gitignore (Ephemeral Session Context)
│   ├── ai_studio_handoff_*.md
│   ├── prod_agent_handoff_*.md
│   └── auditor_handoff_*.md
└── audits/                          ← ADD TO .gitignore (Point-in-Time Audit Telemetry)
    ├── raw_findings_*.md            ← Pass 1 Blind Auditor reports (Read-only findings)
    ├── reconciled_audit_*.md        ← Pass 2 Reconciled Audit reports (Remediation ledgers)
    ├── port_audit_*.md
    ├── targeted_audit_*.md
    └── refactor_completion_*.md
```

### Git Boundary & Rotation Rules
* **Tracked in Git:** `context/`, `plans/`, and `issues/` provide permanent architectural continuity across developer shifts and machine resets.
* **Gitignored:** `audits/`, `handoffs/`, and `test-reports/` prevent transient CI bloat and branch merge conflicts.
* **Artifact Rotation:** When creating a new document of an existing type, move previous versions into `archives/<doctype>/` — never delete historical engineering records.