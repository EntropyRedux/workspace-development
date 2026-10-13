# Stage 4: Automated Session Closeout, Versioning & Handoff Prompt
**Target File:** `workflow/prompts/07_session_closeout_and_sync.md`  
**Operating Stage:** `STAGE_4_CLOSEOUT_AND_VERSIONING`  
**Role Access Lock:** `prod_agent` (Production Builder & Reconciler per `.localactive/roles.yaml`)  
**Mounted Tools:** Read/Write access to `/src/**`, `/mocks/**`, `/scripts/**`, `/contracts/**`, `/generated-documents/plans/**`, `/generated-documents/context/**`, `/generated-documents/handoffs/**`, `README.md`, `CHANGELOG.md`, `package.json`, `.agent-state.json`. (Git commit/tag allowed; remote push strictly reserved for human lead).

---

## 1. MANDATORY CLOSEOUT INVARIANT

Never exit an engineering session, declare a feature group finished, or hand off context without executing the **Mandatory 5-Step Session Closeout Protocol**. Permanent project memory, semantic versioning, release documentation, and the zero-token Turn-1 handshake must be fully synchronized before handing control back to the human partner.

---

## 2. THE MANDATORY 5-STEP SESSION CLOSEOUT PROTOCOL

Execute these five steps sequentially:

### STEP 1: AUTOMATED VERIFICATION GATE
1. Execute the project's one-click test harness:
   - Unix: `./scripts/verification/run_all_tests.sh`
   - Windows: `./scripts/verification/run_all_tests.bat`
2. Parse execution exit codes across all layers:
   - Linter (`npm run lint`, `cargo clippy`, etc.)
   - Static Typechecker (`npm run typecheck`, `cargo check`, etc.)
   - Unit & Integration Test Suites (`npm test`, `cargo test`, etc.)
3. **Zero Failure Gate:** Zero test failures, unhandled exceptions, or linter errors are permitted before closeout. If any check fails, resolve the defect immediately or report it to the human as a blocking failure. Closeout cannot proceed on a red test runner.

---

### STEP 2: CANONICAL CONTRACT INTEGRITY & PARITY CHECK
1. Verify domain model integrity in `contracts/data_shapes.ts`:
   - Single-Stack: Verify that all domain models imported by production components originate from `contracts/data_shapes.ts`.
   - Polyglot / Multi-Target: Run `node scripts/verification/check_contract_sync.mjs` to ensure byte-level parity between canonical TypeScript contracts and native target models.
2. Verify that zero ad-hoc, inline type interfaces or unvetted `any` types were introduced into production modules.

---

### STEP 3: SEMANTIC VERSION BUMP & LIVING CONTEXT UPDATE
1. **Determine Semantic Version Increment:**
   - **PATCH (+0.0.1):** Fast-track micro-patches (<50 lines), bug fixes, internal refactoring, test suite expansions, documentation syncs.
   - **MINOR (+0.1.0):** Completed feature group, backward-compatible additions to `contracts/data_shapes.ts`, physical clearing of quarantined mocks, new user-facing capabilities.
   - **MAJOR (+1.0.0):** Breaking architectural changes, breaking schema alterations in `contracts/data_shapes.ts`, fundamental platform porting milestones.
2. **Update `.agent-state.json`:**
   - Increment `version`.
   - Update `last_checkpoint` (timestamp, git hash, summary).
   - Update `verification_status` and `mock_registry_status`.
   - Set `active_stage` to the next planned stage or `STAGE_1_SCOPING_AND_PLAN_AUDIT`.
3. **Update `generated-documents/context/living_context.md`:**
   - Bump version header and update `Last Updated` timestamp.
   - Refresh `@section: current_state` (stage, active group, git checkpoint hash).
   - Refresh `@section: feature_status` (mark completed group as `implemented` or `audited`, update passing test counts, record background toggle paths).
   - Refresh `@section: verification_summary` with latest test telemetry.
   - If mocks were cleared this session, update `generated-documents/context/ledgers/mock_registry.json` from `active` to `cleared` with physical deletion confirmed.
   - If trade-offs were approved, record them in `generated-documents/context/ledgers/tradeoffs.log.md`.
   - If stack friction was resolved, record it in `generated-documents/context/ledgers/friction.log.md`.

---

### STEP 4: SYNCHRONIZE RELEASE DOCUMENTATION & TOOL REGISTRY
1. **Update `CHANGELOG.md`:**
   - Append a new section under the bumped version with current date.
   - Enumerate Added, Changed, Fixed, and Removed items.
   - Record cleared mocks, verified test counts, and Settings toggle additions.
2. **Update `README.md`:**
   - Update version badges, test count metrics, and supported platform status.
   - Update feature availability matrices.
3. **Update Script & Dynamic Tool Registry:**
   - If any automation script was synthesized in `/scripts/`, ensure it is documented in `scripts/README.md` and registered in `scripts/registry.json`.

---

### STEP 5: EPHEMERAL SESSION HANDOFF DOCUMENT & GIT COMMIT
1. Author the ephemeral session handoff document:
   Save to: `generated-documents/handoffs/prod_agent_handoff_{{current_date, e.g., YYYY-MM-DD}}.md`
2. Stage and commit all modified production files, tests, documentation, and context files:
   ```bash
   git add src/ tests/ contracts/ scripts/ generated-documents/context/ README.md CHANGELOG.md package.json .agent-state.json
   git commit -m "chore(release): bump version to v{{new_version}} - complete {{scope_name}}"
   git tag -a "v{{new_version}}" -m "Release v{{new_version}}: {{short_summary}}"
   ```
3. Halt and emit the completion summary, reminding the human that remote git push authority belongs exclusively to them.

---

## 3. EPHEMERAL SESSION HANDOFF DOCUMENT TEMPLATE

When writing `generated-documents/handoffs/prod_agent_handoff_{{date}}.md`, use this exact schema:

```markdown
# PROD AGENT SESSION HANDOFF: {{project_name}}
* **Date:** {{current_date, e.g., 2026-10-13}}
* **Session Version:** v{{new_version}}
* **Author Agent:** Prod Agent (`prod_agent`)
* **Target Output File:** generated-documents/handoffs/prod_agent_handoff_{{date}}.md

---

## 1. MANDATORY TURN-1 RESUME HANDSHAKE
Use these exact 3 lines to resume the next session instantly:

Project: {{project_name}}
Active Stage & Group: {{next_active_stage}} | {{next_feature_group}}
Current Status: {{one_line_summary_of_next_priority}}
Ready for instructions.

---

## 2. MODIFIED ARTIFACTS INVENTORY
Files modified, added, or deleted during this session:
* `[relative/path/to/file]`: [Exact architectural role and modification applied]
* `[relative/path/to/file]`: [Exact architectural role and modification applied]

Protected Boundaries (Files that must NOT be touched next session):
* `contracts/data_shapes.ts`: Canonical domain models locked.
* `[path]`: Stabilized native core engine.

---

## 3. MOCK REGISTRY SNAPSHOT
* Mocks Physically Cleared & Deleted this Session:
  - [Mock ID] | Target Service: [connected native service] | Deleted from disk: YES
* Remaining Active Quarantined Mocks (in `mocks/`):
  - [Mock ID] | File: `mocks/[file]` | Scheduled Group: [Feature Group Name]

---

## 4. VERIFICATION & TEST SUITE METRICS
* Runner Executed: `./scripts/verification/run_all_tests.sh` (or `.bat`)
* Pass Rate: [n] / [n] passing (100% clean)
* Linting & Typechecking: PASSED (Zero errors, zero unvetted any)
* Audit Status: Reconciled Audit [PASS / CONDITIONAL] at `generated-documents/audits/reconciled_audit_[slug]_[date].md`

---

## 5. RESOLVED DECISIONS, TRADEOFFS & FRICTION
* Reconciled Tradeoffs Logged: [List key trade-offs recorded in tradeoffs.log.md or NONE]
* Stack Friction Resolved: [List friction points recorded in friction.log.md or NONE]
* Architectural Decisions: [List design choices recorded in decisions.log.md or NONE]

---

## 6. NEXT SESSION PRIORITIES & IMMEDIATE FIRST TASK
* Active Milestone: {{next_milestone_name}}
* Immediate First Task: {{concrete_actionable_step_for_incoming_agent}}
* Target Scope: {{scope_boundaries_and_rules}}
```

---

## 4. CLOSEOUT COMPLETION EMISSION

After saving the handoff document and committing changes to Git, emit this final message:

> "Mandatory Session Closeout complete:
> 1. All verification tests passing with zero failures.
> 2. Canonical data shapes verified for parity.
> 3. SemVer bumped to `v{{new_version}}` and `living_context.md` synchronized.
> 4. `README.md`, `CHANGELOG.md`, and script registry updated.
> 5. Turn-1 handshake ready in `generated-documents/handoffs/prod_agent_handoff_{{date}}.md`.
>
> Local git commit and tag created. Ready for human lead to review and execute `git push --follow-tags`."