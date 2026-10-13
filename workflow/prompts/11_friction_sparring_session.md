# Stack Friction Resolution & Architectural Sparring Protocol
**Target File:** `workflow/prompts/11_friction_sparring_session.md`  
**Operating Stage:** `CROSS_STAGE_GOVERNANCE` (Invoked during Stages 1 through 5 when blockers arise)  
**Role Access Lock:** Human Partner & Prod Agent (`prod_agent` / Thought Partner)  
**Mounted Tools:** Read-only analysis across codebase and context files; code editing tools strictly disabled during the sparring session.  

---

## 1. PROTOCOL OVERVIEW

When unexpected platform constraints, compiler errors, library collisions, or async race conditions stall implementation:
1. **Zero Cowboy Fixes:** Do not write speculative workarounds, introduce hacky inline fallbacks, or bypass architectural layers to force code to compile.
2. **Read-Only Sparring:** Halt implementation immediately and switch the agent to Thought Partner mode.
3. **Structured Options Analysis:** Evaluate at least two viable architectural paths against core invariants.
4. **Human Decision:** The Human Partner selects the path or mandates a compromise.
5. **Ledger Synchronization:** The chosen resolution is formally logged in `generated-documents/context/ledgers/` before code modification resumes.

---

## PART 1: THE SPARRING SESSION PROMPT

Paste this prompt to initiate an options evaluation session:

```text
We have encountered technical implementation friction that requires a formal architectural evaluation. Do NOT write, patch, or modify any code. This is an options evaluation and decision session.

Attached Context to Inspect:
1. Living Context Document (generated-documents/context/living_context.md) — MANDATORY
2. Project Brief (generated-documents/context/project_brief_v1.0.md)
3. Canonical Data Shapes (contracts/data_shapes.ts)
4. Active Plan (Feature Group or Refactor Plan currently executing)

━━━ 1. FRICTION DESCRIPTION ━━━
* Feature / Module Affected: {{feature_or_module_name}}
* Nature of Friction: {{clear_description_of_the_blocker}}
* Current Attempted Approach: {{current_implementation_approach}}
* Concrete Failure Mechanism: {{compiler_errors_runtime_exceptions_or_platform_limits}}

━━━ 2. ARCHITECTURAL EVALUATION CRITERIA ━━━
Analyze the problem against our non-negotiable invariants:
* Universal Presenter Purity: Does the solution keep visual views 100% pure UI driven strictly by typed props (zero direct native IPC or direct network fetches inside views)?
* Canonical Data Shapes: Does the solution conform to contracts/data_shapes.ts without inventing local ad-hoc types or mutable bypasses?
* Mock Quarantine: Does the solution maintain clean empty-state initialization ([] or null) without resorting to inline fallback arrays (MOCK_*, DEFAULT_*)?
* Experimental Background Gating: If the solution introduces a background timer, poller, or watcher, is it gated under Settings -> Experimental (hidden by default)?
* Security & Sandboxing: Does the solution introduce unsafe shell executions, un-whitelisted filesystem paths, or token leakage?
* Simplicity & Long-Term Drag: Does the solution avoid unnecessary package bloat, over-engineering, or framework lock-in?

━━━ 3. STRUCTURED OPTIONS ANALYSIS ━━━
Provide at least two distinct, realistic solution paths:

Option 1: {{Option_1_Name}}
* Mechanism: [How it works technically]
* Architectural Trade-offs: [Pros and cons]
* Dependencies Introduced: [New packages required, bundle size, and maintenance viability]
* Target Platform Impact: [Web / Desktop / Native runtime considerations]
* Security & Sandboxing Impact: [Attack surface assessment]
* Maintenance Cost: [Long-term architectural drag]

Option 2: {{Option_2_Name}}
* Mechanism: [How it works technically]
* Architectural Trade-offs: [Pros and cons]
* Dependencies Introduced: [New packages required, bundle size, and maintenance viability]
* Target Platform Impact: [Web / Desktop / Native runtime considerations]
* Security & Sandboxing Impact: [Attack surface assessment]
* Maintenance Cost: [Long-term architectural drag]

━━━ 4. STRATEGIC RECOMMENDATION ━━━
State your recommended option with detailed reasoning aligned with Project Brief MVP goals and non-goals. Present clearly to the Human Partner for final decision.
```

---

## PART 2: CANONICAL DECISION RECORDING PROTOCOL

Once the Human Partner selects an option, the Prod Agent must generate and append the decision records into the appropriate externalized ledgers in `generated-documents/context/ledgers/` before modifying any code.

### 1. Stack Friction Log Entry
Append to `generated-documents/context/ledgers/friction.log.md`:

```markdown
### Friction Resolution: {{Friction_Title}}
* **Date:** {{current_date, e.g., 2026-10-13}}
* **Module Affected:** `{{affected_file_path}}`
* **Root Issue:** {{summary_of_technical_limitation}}
* **Options Evaluated:** {{option_1_name}} vs. {{option_2_name}}
* **Chosen Resolution:** {{chosen_option_name}}
* **Outcome & Follow-up:** {{expected_result_and_any_downstream_impact}}
```

### 2. Reconciled Trade-off History Entry (If an Invariant Compromise Was Approved)
If the approved path accepted an intentional compromise, append to `generated-documents/context/ledgers/tradeoffs.log.md` so that the Independent Blind Auditor will recognize it as an approved trade-off and not flag it as an open defect:

```markdown
| Date | Audit Finding / Scope | Approved Trade-off Reason | Document Reference | Approved By |
| :--- | :--- | :--- | :--- | :--- |
| {{current_date}} | `{{affected_module_or_pattern}}` | {{exact_compromise_rationale_for_auditors}} | `generated-documents/context/ledgers/friction.log.md` | Human Partner |
```

### 3. Architectural Decisions Log Entry (If Global Architecture Was Altered)
If the decision changes stack choices, global contracts, or state design, append to `generated-documents/context/ledgers/decisions.log.md`:

```markdown
### ADR-{{number}}: {{Decision_Title}}
* **Date:** {{current_date}}
* **Status:** Accepted
* **Context:** {{problem_context}}
* **Decision:** {{chosen_architecture_path}}
* **Consequences:** {{positive_and_negative_consequences}}
* **Decided By:** Human Partner
```

---

## 3. RESUMPTION NOTICE

After ledgers are updated:
1. Verify whether `contracts/data_shapes.ts` needs a backward-compatible update.
2. Implement the chosen fix surgically in code.
3. Run the verification test harness (`./scripts/verification/run_all_tests.sh` or `.bat`) to verify stability before proceeding.