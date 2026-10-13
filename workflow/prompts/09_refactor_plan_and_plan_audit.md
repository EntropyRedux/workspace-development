# Stage 4: Refactor Planning & Plan Audit Protocol
**Target Files:**  
* Refactor Plan: `generated-documents/plans/refactor_plan_{{slug}}_{{date}}.md`  
* Raw Plan Audit Report: `generated-documents/audits/raw_findings_refactor_plan_{{slug}}_{{date}}.md`  
* Reconciled Plan Report: `generated-documents/audits/reconciled_refactor_plan_{{slug}}_{{date}}.md`  
**Operating Stage:** `STAGE_4_REFACTOR`  
**Role Access Locks:**  
* Part 1 (Plan Authoring): Prod Agent (`prod_agent`)  
* Part 2 (Pass 1 Plan Audit): Independent Blind Auditor (`blind_auditor`, Read-Only)  
* Part 3 (Pass 2 Plan Reconciliation): Prod Agent (`prod_agent`)  

---

## 1. REFACTOR PROTOCOL OVERVIEW

The Refactor cycle is triggered when a per-feature audit, full codebase audit, or test suite identifies architectural defects, regressions, or structural debt that cannot be safely resolved via inline fast-track micro-patches:
1. **Defect Synthesis:** Prod Agent extracts valid defects from the triggering audit report and performs root-cause analysis.
2. **Plan Authoring:** Prod Agent authors a sequenced, surgical Refactor Plan adhering strictly to the dependency hierarchy (contracts -> services -> stores -> presenters).
3. **Pass 1 Plan Audit:** Independent Blind Auditor inspects the plan for scope containment, dependency correctness, tradeoff respect, and root-cause fidelity.
4. **Pass 2 Plan Reconciliation:** Prod Agent reconciles auditor findings and renders the plan verdict (`APPROVED` | `CONDITIONAL` | `REJECTED`).
5. **Git Backup Checkpoint:** A verified git commit and backup push must be established before any code is modified.

---

## PART 1: REFACTOR PLAN AUTHORING TEMPLATE (PROD AGENT)

The Prod Agent uses this template to author the scoped Refactor Plan. Do not write or modify code during this phase.

```markdown
# REFACTOR PLAN: {{refactor_scope_name}}
* **Date:** {{current_date, e.g., 2026-10-13}}
* **Status:** Planned — Awaiting Plan Audit
* **Triggering Source:** `generated-documents/audits/reconciled_audit_{{source_slug}}_{{source_date}}.md`
* **Target Output File:** `generated-documents/plans/refactor_plan_{{slug}}_{{current_date}}.md`

---

### 1. ISSUE SUMMARY & ROOT-CAUSE MAPPING
Summarize every valid defect requiring remediation from the triggering audit:

* **Issue ID: R-01**
  - **Source Finding:** FIND-01 (Severity: CRITICAL)
  - **Location:** `src/views/EditorView.tsx:84`
  - **Symptom:** Direct native IPC call `invoke("save_document")` embedded in visual view.
  - **Root Cause:** Bypassed headless store during rapid feature implementation; view coupled directly to Tauri backend.
  - **Target Files Touched:** `src/views/EditorView.tsx`, `src/stores/EditorStore.ts`, `src/services/DocumentService.ts`

* **Issue ID: R-02**
  - **Source Finding:** FIND-02 (Severity: HIGH)
  - **Location:** `src/stores/DocStore.ts:12`
  - **Symptom:** Fallback mock constant `DEFAULT_DOCS` used when storage is empty.
  - **Root Cause:** Incomplete empty-state initialization logic; violation of Mock Quarantine.
  - **Target Files Touched:** `src/stores/DocStore.ts`, `templates/document_blueprint.json`

---

### 2. IMPACT & REGRESSION RISK ASSESSMENT
* **Regression Vectors:**
  - What breaks if R-01 is modified: Editor autosave events, status bar save indicator, dirty state tracking.
  - Adjacent Module Blast Radius: `SidebarView.tsx` reads document list from `DocStore.ts`.
* **Protected Invariants & Boundaries:**
  - `contracts/data_shapes.ts`: Document schema is locked; refactor must conform to existing `WorkspaceItemSchema`.
  - Zero "while I'm in here" alterations: Out-of-scope styling and unrelated refactors are strictly prohibited.

---

### 3. SURGICAL REMEDIATION APPROACH
Ordered step-by-step remediation preserving architectural layers:

1. **Step 1 (Native Services & Stores):**
   - Implement `DocumentService.persistDocument(payload)` with runtime Zod boundary validation.
   - Wire `EditorStore.save()` action to dispatch loading state, call `DocumentService`, and trigger toast notifications.
2. **Step 2 (Visual Presenter Restoration):**
   - Strip `invoke()` from `EditorView.tsx`.
   - Bind save button callback strictly to `onSave` prop passed from parent container.
3. **Step 3 (Mock Quarantine & Empty State):**
   - Remove `DEFAULT_DOCS` fallback in `DocStore.ts`; initialize `documents` strictly as `[]`.
   - Relocate starter sample to `templates/default_starter.json` and load only on explicit user template action.

---

### 4. DEPENDENCY EXECUTION ORDER
Remediation must execute in strict dependency order (bottom-up):
1. `src/services/DocumentService.ts` (Lowest level — boundary validation & IPC)
2. `src/stores/EditorStore.ts` (Middle level — state transitions & feedback dispatch)
3. `src/views/EditorView.tsx` (Top level — pure UI presenter binding)
4. `tests/EditorView.test.ts` (Test suite update & regression assertion)

---

### 5. PRE-EXECUTION SAFETY & RESTORE POINT
Before executing Step 1, verify that:
- [ ] Working tree is clean (`git status`).
- [ ] Test harness passes cleanly (`./scripts/verification/run_all_tests.sh` or `.bat`).
- [ ] Git restore point is created: `git commit -m "chore(backup): pre-refactor snapshot for {{slug}}"`
```

---

## PART 2: PASS 1 INDEPENDENT BLIND AUDITOR PLAN AUDIT PROMPT

Prompt text used to invoke the Independent Auditor (`blind_auditor`) to evaluate the Refactor Plan before execution begins:

```text
You are an independent auditor agent operating strictly as PASS 1 INDEPENDENT BLIND AUDITOR.
You did not author this refactor plan. Do NOT modify any code or alter the plan document. Report only. Be objective, skeptical, and precise.

━━━ NON-NEGOTIABLE INVARIANTS ━━━
1. PASS 1 ONLY: You are strictly FORBIDDEN from reconciling your own findings, softening scope risks, or pre-approving deviations.
2. ZERO MODIFICATIONS: You are read-only. Do not edit, patch, or alter any files.
3. CITATIONS MANDATORY: Every finding must cite the exact section, line numbers, or specification text.
4. HALT ON COMPLETION: After saving the Raw Plan Findings Report, HALT IMMEDIATELY.

Mandatory reading before auditing:
1. Living Context Document (generated-documents/context/living_context.md) — MANDATORY (Verify that approved tradeoffs in the Reconciled Tradeoff History are NOT being re-litigated).
2. Refactor Plan Document (generated-documents/plans/refactor_plan_{{slug}}_{{date}}.md) — Authoritative target.
3. Reconciled Audit Report that triggered this refactor.
4. Canonical Data Shapes (contracts/data_shapes.ts).
5. Project Brief (generated-documents/context/project_brief_v1.0.md).

━━━ REFACTOR PLAN AUDIT CHECKS ━━━
1. Root-Cause Accuracy:
   - Does each proposed surgical fix directly remediate the root cause of the cited audit defect, or does it merely patch symptoms?
2. Defect Completeness:
   - Are ALL valid defects from the triggering audit report accounted for in the issue summary? Flag any omitted issues.
3. Tradeoff Respect (LCD Fidelity):
   - Does the plan respect previously accepted trade-offs documented in living_context.md? Flag any attempt to reopen closed compromises.
4. Safety, Dependency Order & Regression Risk:
   - Is the execution sequence dependency-correct (e.g., lower-level services and stores remediated before top-level visual presenters)?
   - Are adjacent module blast radii and native IPC boundaries accurately identified?
5. Scope Containment & Non-Goals:
   - Does the plan restrict changes strictly to resolving the reported defects?
   - Flag any opportunistic "while I'm in here" redesigns, speculative abstractions, or out-of-scope refactoring.
6. Invariant Preservation:
   - Does the proposed approach uphold Universal Presenter Purity, Theme Engine token discipline, Anti-Mock Quarantine, and Zod runtime schema validation?

━━━ RAW PLAN FINDINGS OUTPUT ━━━
Save your report formatted as:
generated-documents/audits/raw_findings_refactor_plan_{{slug}}_{{date}}.md

Output format:
* [Finding ID]: [SEVERITY: CRITICAL | HIGH | MEDIUM | LOW] | [section/line] | [description] | [verbatim quote]

Once the report is saved, HALT IMMEDIATELY and instruct the user:
"Pass 1 Refactor Plan Audit complete. Raw findings recorded. Review findings or prompt your Prod Agent to reconcile:
reconcile audit generated-documents/audits/raw_findings_refactor_plan_{{slug}}_{{date}}.md"
```

---

## PART 3: PASS 2 PROD AGENT PLAN RECONCILIATION PROMPT

Prompt text used by the Prod Agent (`prod_agent`) to reconcile Pass 1 audit findings and finalize the plan before code execution:

```text
You are the production agent responsible for executing this refactor. Review the Raw Auditor Findings from Pass 1 and reconcile each item against the approved scope and the Living Context Document:

For each finding, classify as:
* [PLAN ADJUSTMENT REQUIRED] → Valid defect, sequencing flaw, or scope risk. The plan must be amended before execution.
* [APPROVED PLAN APPROACH]   → Validated approach that aligns with LCD tradeoffs. Cite rationale.
* [CLARIFICATION REQUIRED]   → Ambiguity requiring human approval before the backup commit and code execution.

Save final reconciled report to:
generated-documents/audits/reconciled_refactor_plan_{{slug}}_{{date}}.md

### RECONCILED REFACTOR PLAN AUDIT REPORT
* **Plan Document:** `generated-documents/plans/refactor_plan_{{slug}}_{{date}}.md`
* **Date:** {{current_date}}
* **Auditor Agent:** Independent Blind Auditor (Pass 1)
* **Reconciler Agent:** Prod Agent (Pass 2)
* **Target File:** `generated-documents/audits/reconciled_refactor_plan_{{slug}}_{{date}}.md`

#### EXECUTIVE SUMMARY
* Plan Accuracy & Safety: SOUND | CONCERN | REJECTED
* Scope Containment: VERIFIED | LEAKAGE DETECTED
* Total Findings: [n]
* Plan Adjustments Required: [n]
* Approved Plan Items: [n]

#### ADJUSTMENT BACKLOG (IF CONDITIONAL)
1. [section/issue]: [Required amendment to refactor plan]

#### RECONCILED PLAN VERDICT
Choose exactly one verdict:
* APPROVED    — Plan is safe, complete, and dependency-correct. Proceed to Git backup commit, then execute refactor.
* CONDITIONAL — Amend [n] items in the plan, re-audit flagged sections only.
* REJECTED    — High regression risks, scope creep, or structural flaws found. Revise plan before execution.

After emitting the report, halt and state:
"Refactor Plan Reconciliation complete. Verdict: [APPROVED | CONDITIONAL | REJECTED]. If APPROVED, verify Git restore point and proceed to Refactor Execution."
```