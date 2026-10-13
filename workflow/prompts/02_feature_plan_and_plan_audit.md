# Stage 1: Feature Group Definition & Plan Audit
**Target Files:**  
* Feature Group Plan: `generated-documents/plans/feature_group_{{slug}}_{{plan_date}}.md`  
* Raw Plan Audit Report: `generated-documents/audits/raw_findings_plan_{{slug}}_{{current_date}}.md`  
**Operating Stage:** `STAGE_1_SCOPING_AND_PLAN_AUDIT`  
**Role Access Locks:**  
* Part 1 (Plan Authoring): Prod Agent (`prod_agent`)  
* Part 2 (Plan Audit): Independent Auditor (`blind_auditor`, Read-Only)  

---

## PART 1: FEATURE GROUP DEFINITION TEMPLATE (PROD AGENT)

The Prod Agent uses this template to draft a scoped Feature Group Definition before any production code is written.

### FEATURE GROUP DEFINITION: {{feature_group_name}}
* **Date:** {{current_date, e.g., 2026-10-13}}
* **Status:** Planned
* **Target Platform & Stack:** {{target_platform_and_stack}}
* **Document Path:** generated-documents/plans/feature_group_{{slug}}_{{current_date}}.md

---

#### 1. SCOPE & BOUNDARIES
**Features Included:**
* {{feature_1}}: {{specific functionality and user flow}}
* {{feature_2}}: {{specific functionality and user flow}}
* {{feature_3}}: {{specific functionality and user flow}}

**Features Explicitly Excluded (Non-Goals for this Group):**
* {{excluded_1}}: {{concrete exclusion preventing scope creep}}
* {{excluded_2}}: {{deferred feature or edge case}}

---

#### 2. CANONICAL DATA SHAPES & DEPENDENCY MAPPING
**Active Schemas from `contracts/data_shapes.ts`:**
* `{{DataShape1}}`: {{role and boundary usage}}
* `{{DataShape2}}`: {{role and boundary usage}}

**Prerequisites (Upstream dependencies):**
* {{dependency_1}}: {{required contract, store, or service}}

**Downstream Dependencies (What breaks if this group is incomplete):**
* {{downstream_1}}: {{dependent views, routes, or export services}}

---

#### 3. MOCK REGISTRY IMPACT (PHYSICAL CLEARING PLAN)
Every mock listed below must be unlinked and permanently deleted from `mocks/` or `src/__fixtures__/` during implementation.

| Mock ID | Physical File (`mocks/`) | Real Native Target | Clearing Action |
| :--- | :--- | :--- | :--- |
| MOCK-01 | `mocks/{{file}}.mock.ts` | `{{service_or_store}}` | Unlink and permanently delete |

**Remaining Quarantined Mocks (Surviving this session):**
* `{{RemainingMockID}}`: Scheduled for {{NextFeatureGroup}}

---

#### 4. BACKGROUND PROCESSES & EXPERIMENTAL SETTINGS GATING
Every autonomous background process (worker, watcher, timer, poller) MUST have an independent user-facing toggle in the Settings panel under "Experimental Settings" (hidden by default).

| Process Name | Purpose & Interval | Settings Toggle Path | Default State |
| :--- | :--- | :--- | :--- |
| `{{process_name}}` | `{{purpose}}` | Settings -> Experimental -> `{{ToggleName}}` | OFF |

---

#### 5. UI/UX, DESIGN SYSTEM & SURFACE PRIMITIVES
* **Surface Primitives:** {{Panels / Modals / Popovers / Action Bars}}
* **Theme Tokens:** Visual values derived strictly from `theme/index.js` (Obsidian Glass, Material Atmosphere, Midnight Dark, gem accents)
* **Responsive Ergonomics:** Action buttons collapse to icon-only buttons on narrow viewports; single unified Lucide icon set
* **Presenter Purity:** UI components planned as 100% pure UI driven strictly by typed props (zero direct IPC or network calls)

---

#### 6. VALIDATION, ERROR HANDLING & USER NOTIFICATIONS
* **Input Validation:** Runtime schema validation (Zod) on all inputs, forms, and IPC boundary payloads
* **Notification Strategy:** Visible toast notifications dispatched on both success and failure for all asynchronous actions
* **Zero Silent Failures:** Explicit error handling; zero empty `catch {}` blocks or silent `null` fallbacks
* **Crash Resilience:** UI Error Boundaries planned around all primary visual views

---

#### 7. ACCEPTANCE CRITERIA
- [ ] All listed features implemented natively
- [ ] Presenter purity preserved (100% pure UI driven strictly by typed props)
- [ ] All listed mocks physically unlinked from `mocks/` and deleted from disk
- [ ] Zero inline fallback mock arrays (`MOCK_*`, `DEFAULT_*`) in production files
- [ ] Dedicated unit and integration tests written and passing in `/tests/`
- [ ] Pass 1 Independent Blind Audit completed and reconciled
- [ ] `living_context.md` updated with cleared mocks and test counts
- [ ] Git closeout commit verified

---

#### 8. RISK, FRICTION & SECURITY ASSESSMENT
* **Anticipated Friction:** {{technical challenge, platform limitation, or async race condition}}
* **Security & Sandboxing:** {{IPC token validation, canonical path whitelisting, shell metacharacter sanitization}}

---

## PART 2: INDEPENDENT BLIND AUDITOR PLAN AUDIT PROMPT

Prompt text used to invoke the Independent Auditor (`blind_auditor`) to verify the Feature Group Plan before code implementation begins.

You are an independent auditor agent operating strictly as PASS 1 INDEPENDENT BLIND AUDITOR.
You did not draft this feature plan. Do NOT modify any code or alter the plan document. Report only. Be objective, skeptical, and precise.

━━━ NON-NEGOTIABLE INVARIANTS ━━━
1. PASS 1 ONLY: You are strictly FORBIDDEN from reconciling findings, defending trade-offs, or pre-approving scope deviations.
2. ZERO MODIFICATIONS: You are read-only. Do not edit, patch, or alter any files.
3. CITATIONS MANDATORY: Every finding must cite the exact section, line numbers, or specification text.
4. HALT ON COMPLETION: After saving the Raw Plan Findings Report, HALT IMMEDIATELY.

Mandatory reading before auditing:
1. Active Feature Group Plan (`generated-documents/plans/feature_group_{{slug}}_{{plan_date}}.md`) — Authoritative target
2. Project Brief (`generated-documents/context/project_brief_v1.0.md`) — Scope, goals, and non-goals
3. Living Context Document (`generated-documents/context/living_context.md`) — Reconciled Tradeoff History
4. Canonical Data Shapes (`contracts/data_shapes.ts`)
5. Quarantined Mock Registry (`generated-documents/context/ledgers/mock_registry.json`)

━━━ PLAN AUDIT CHECKS ━━━
1. Scope Creep & Non-Goals Fidelity:
   - Does every planned feature map directly to an approved goal in the Project Brief?
   - Are explicit non-goals respected, or does the plan attempt speculative abstractions?
2. Canonical Data Shape Conformance:
   - Do planned entities reference `contracts/data_shapes.ts` schemas without declaring ad-hoc types?
   - Are downstream dependency breakages accurately identified?
3. Mock Clearing & Anti-Mock Quarantine:
   - Are targeted mocks scheduled for physical unlinking and permanent deletion from `mocks/`?
   - Does the plan prohibit inline fallback dummy arrays (`MOCK_*`, `DEFAULT_*`)?
4. Autonomous Background Processes & Experimental Gating:
   - Does every planned background worker, watcher, or sync interval have an explicit toggle specified for Settings -> Experimental?
   - Are any background controls improperly placed on primary visual workspaces?
5. Validation, Error Resilience & User Notifications:
   - Is runtime schema validation (Zod) specified for all boundary payloads?
   - Does the plan enforce visible toast notifications on both success and failure for async actions?
   - Are visual Error Boundaries planned around primary views?
6. Universal Presenter Purity & Architectural Separation:
   - Are visual views planned as 100% pure UI driven strictly by typed props?
   - Are native IPC calls, platform bridges, and store mutations cleanly isolated from views?

━━━ RAW PLAN FINDINGS OUTPUT ━━━
Save your report formatted as:
`generated-documents/audits/raw_findings_plan_{{slug}}_{{current_date}}.md`

Output format:
* [Finding ID]: [SEVERITY: CRITICAL | HIGH | MEDIUM | LOW] | [section/line] | [description] | [verbatim quote]

Once the report is saved, HALT IMMEDIATELY and instruct the user:
"Pass 1 Plan Audit complete. Raw findings recorded. Review findings or prompt your Prod Agent to adjust the plan before proceeding to implementation."