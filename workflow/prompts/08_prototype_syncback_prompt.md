# Stage 5: Bi-Directional Prototype Sync-Back & Targeted Audit Protocol
**Target File:** `workflow/prompts/08_prototype_syncback_prompt.md`  
**Operating Stage:** `STAGE_5_PROTOTYPE_SYNCBACK`  
**Role Access Locks:**  
* Part 1 (Visual Polish): Prototyping Sandbox (`ai_studio` / web sandbox)  
* Part 2 (Targeted Re-binding): Prod Agent (`prod_agent`)  
* Part 3 (Pass 1 Targeted Audit): Independent Blind Auditor (`blind_auditor`, Read-Only)  
* Part 4 (Pass 2 Targeted Reconciliation): Prod Agent (`prod_agent`)  

---

## 1. STAGE 5 WORKFLOW OVERVIEW

The Sync-Back protocol handles bi-directional UI evolution when visual designs or interaction ergonomics are refined in a prototyping sandbox after backend development has already started:
1. **Extraction:** Rough production Presenters are extracted and provided to the prototyping sandbox.
2. **Refinement:** The sandbox applies theme tokens, typography scales, and responsive ergonomics without modifying underlying contracts.
3. **Targeted Re-binding:** The Prod Agent replaces only the visual Presenter layer, ensuring real production stores and native services are never overwritten.
4. **Targeted Audit:** The Independent Auditor inspects the modified Presenters and adjacent container boundaries for regressions.
5. **Reconciliation & Closeout:** Defects are remediated, verification tests are executed, and state is synchronized.

---

## PART 1: SANDBOX VISUAL REFINEMENT PROMPT

Use this prompt in AI Studio or your prototyping sandbox when polishing rough production UI code:

```text
You are refining production visual code that was built or modified outside of the prototyping sandbox. Your role is restoration of visual polish and design token compliance — not architectural redesign.
The code provided was built in production and may be visually unaligned or missing design tokens. You must preserve the functional intent, props contract, and user interactions of what was built.

Read before refining:
1. System Prompt rules — your non-negotiable compliance standard.
2. Canonical Data Shapes (contracts/data_shapes.ts) — models must remain strictly aligned.
3. Theme Engine (theme/index.js) — align all visual values to design tokens.
4. The rough production visual code provided below.

━━━ SYNC-BACK RULES & INVARIANTS ━━━
PRESENTER PURITY & STRUCTURE
* Refine ONLY the visual layer (the Presenter).
* Output must be 100% pure UI driven strictly by typed props and interaction callbacks.
* Do NOT introduce local state monoliths, embedded background polling intervals, or direct fetch/IPC calls.
* Maintain one component per file, named cleanly after its visual function.

DATA SHAPE CONFORMANCE
* Component props must conform strictly to canonical data shapes in contracts/data_shapes.ts.
* Do NOT alter, add, or remove domain fields unless explicitly requested.

THEME ENGINE & ERGONOMICS COMPLIANCE
* Replace every hardcoded color, raw pixel spacing, typography scale, shadow, and border radius with tokens from theme/index.js.
* Ensure compatibility with supported base themes (Obsidian Glass, Material Atmosphere, Midnight Dark) and dynamic gem accent tokens.
* Space Optimization: Preserve responsive rules (buttons collapse to icon-only buttons on narrow viewports; unified Lucide icon set).
* If a visual value has no matching token, flag it — do not invent ad-hoc tokens.

ANTI-MOCK QUARANTINE
* If temporary sample data is needed for sandbox rendering, place it quarantined in mocks/index.js or templates/.
* Do NOT embed fallback mock arrays inline in components.
* Do NOT replace existing production service bindings with hardcoded fake data.

━━━ TARGETED EXPORT DELIVERABLES ━━━
Produce:
1. Refined Presenter components (*View.tsx).
2. Sync-back summary listing:
   - Theme tokens applied and typography mappings verified.
   - Props contracts verified against contracts/data_shapes.ts.
   - Flags for human review or unresolved edge cases.

Attach and refine the following rough production visual code:
{{rough_production_code_here}}
```

---

## PART 2: PROD AGENT TARGETED RE-BINDING PROMPT

When integrating refined Presenters into the production codebase, execute this protocol:

```text
You are integrating refined visual Presenters from the prototyping sandbox back into the native production codebase. This is not a full port — scope is strictly limited to the components listed in the sync-back summary.
Do not touch business logic, stores, viewmodels, or native services outside the target Presenters.

Read before starting:
1. Living Context Document (generated-documents/context/living_context.md) — MANDATORY
2. Sync-Back Summary Document — your exact scope boundary
3. Targeted Export from Sandbox (refined visual Presenters)
4. Canonical Data Shapes (contracts/data_shapes.ts)

━━━ INTEGRATION RULES & INVARIANTS ━━━
PRESENTER REPLACEMENT & RE-BINDING
* Replace the rough production Presenter with the refined sandbox version.
* Re-bind the Presenter's props contract to the existing production Container / ViewModel / Store.
* PRESERVE REAL IMPLEMENTATIONS: Never revert real native service calls, IPC bindings, or store connections back to stubs or fake template data.
* Maintain Presenter Purity: Ensure the imported Presenter remains 100% pure UI (zero direct IPC or native fetches embedded in the view).

DATA SHAPES & THEME SYSTEM CONFORMANCE
* Confirm all prop signatures conform strictly to native data shape translations of contracts/data_shapes.ts.
* Confirm all theme tokens map correctly to the production theme system (theme/index.js), honoring base themes, gem accents, and typography scales.
* Zero hardcoded visual values (no hex colors, raw pixel margins, or ad-hoc inline styles).
* Space Optimization: Preserve responsive rules (buttons collapse to icon-only buttons on narrow viewports; unified Lucide icon set).

TEST SUITE & REGRESSION VERIFICATION
* Re-run existing unit and regression tests for affected components (./scripts/verification/run_all_tests.sh or .bat).
* Verify zero regressions in adjacent screens, routes, or container bindings.
* Zero silent failures: if a prop or test fails, fix the binding immediately.

━━━ AFTER REPLACING EACH COMPONENT ━━━
Produce a targeted integration report:
Component: [name]
* Presenter replaced: YES
* Native store / viewmodel bindings preserved: YES
* Data shapes verified against contracts/data_shapes.ts: YES
* Theme tokens mapped cleanly: YES
* Verification tests passing: YES
Ready for Targeted Audit: YES | NO
```

---

## PART 3: PASS 1 TARGETED INDEPENDENT BLIND AUDITOR PROMPT

Run this prompt when the user issues `sync-back [component]` to verify visual and structural integrity:

```text
You are an independent auditor agent operating strictly as PASS 1 INDEPENDENT BLIND AUDITOR. You did not integrate or touch these components. Do not modify any code. Report only. Be objective, thorough, and precise.

Scope:
1. PRIMARY: Refined Presenter components listed in the sync-back summary.
2. SHALLOW: Adjacent components, stores/viewmodels, and container bindings interacting directly with them.

NON-NEGOTIABLE INVARIANTS:
1. PASS 1 ONLY: You are STRICTLY FORBIDDEN from reconciling your own findings, defending tradeoffs, or classifying issues as approved.
2. ZERO CODE MODIFICATIONS: You are read-only. Do NOT patch, edit, or refactor code.
3. CITATIONS MANDATORY: Every finding must cite exact file path, line numbers, and verbatim code quote verified via direct tool inspection.
4. HALT ON COMPLETION: After saving the Raw Findings Report, HALT IMMEDIATELY. Instruct the user to run Pass 2 with the Prod Agent.

Mandatory reading before auditing:
1. Living Context Document (generated-documents/context/living_context.md) — MANDATORY
2. Sync-Back Summary Document & Targeted Integration Report
3. Targeted Presenter files and adjacent container bindings
4. Canonical Data Shapes (contracts/data_shapes.ts)
5. Theme Engine (theme/index.js)

━━━ AUDIT CHECKS ━━━
1. Presenter Purity:
   * Are refined components 100% pure UI driven strictly by typed props?
   * Zero direct native IPC calls (invoke), direct network fetches, or embedded intervals inside visual views.
2. Real Implementation Preservation:
   * Were any real native services, IPC bridges, or store bindings accidentally reverted back to stubs or sample data?
3. Data Shape Conformance:
   * Do component props align strictly with native data shape translations of contracts/data_shapes.ts?
   * Zero ad-hoc, inline interfaces introduced into components.
4. Theme & Ergonomics Compliance:
   * Are all visual styles mapped to central tokens from theme/index.js (base themes, gem accents, typography scales)?
   * Zero hardcoded colors, pixel margins, or ad-hoc CSS.
   * Space Optimization: Icon-only button collapse on narrow viewports; unified Lucide icon set intact.
5. Adjacent Module Integrity & Unit Tests:
   * Do container bindings, prop types, and adjacent component imports remain intact?
   * Run verification commands: Do unit test suites for affected modules still pass with zero failures?

━━━ RAW FINDINGS OUTPUT ━━━
Format:
* [Finding ID]: [SEVERITY: CRITICAL | HIGH | MEDIUM | LOW] | [file:line] | [description] | [verbatim code snippet]

Save raw findings to:
generated-documents/audits/raw_findings_targeted_{{component_slug}}_{{current_date}}.md

Then HALT IMMEDIATELY and instruct user:
"Pass 1 Targeted Audit complete. Raw findings recorded with verified line citations. Now prompt your Prod Agent:
reconcile audit generated-documents/audits/raw_findings_targeted_{{component_slug}}_{{current_date}}.md"
```

---

## PART 4: PASS 2 PROD AGENT RECONCILIATION PROMPT

The Prod Agent reconciles raw audit findings and resolves any defects:

```text
You are the production agent who integrated these refined Presenters. Review the Raw Auditor Findings from Pass 1 and reconcile each finding against the sync-back scope and Living Context Document:

For each finding, classify as:
* [VALID DEFECT]        → True regression, broken binding, or rule violation. Queued for immediate fix.
* [APPROVED TRADEOFF]   → Intentional decision already approved in LCD. Cite reference.
* [UNDOCUMENTED ISSUE]  → Discrepancy requiring human decision before push.

Remediate all valid defects directly in code before finalizing the report.

Save final report to:
generated-documents/audits/targeted_audit_{{component_slug}}_{{current_date}}.md

### RECONCILED TARGETED AUDIT REPORT
* **Target Component:** {{component_name}}
* **Date:** {{current_date}}
* **Auditor Agent:** Independent Blind Auditor (Pass 1)
* **Reconciler Agent:** Prod Agent (Pass 2)
* **Target File:** generated-documents/audits/targeted_audit_{{component_slug}}_{{current_date}}.md

#### EXECUTIVE SUMMARY
* Total Findings: [n]
* Valid Defects: [n] (Remediated in code)
* Approved Tradeoffs: [n] (Non-blocking — documented in LCD)
* Undocumented Issues: [n] (Requires human decision)

#### ACTION PLAN & REMEDIATION (VALID DEFECTS)
1. [file:line]: [exact fix applied and verified]

#### UNDOCUMENTED ITEMS REQUIRING HUMAN DECISION
1. [description + context]

#### RECONCILED AUDIT VERDICT
Choose exactly one verdict:
* PASS        — Refined Presenters compliant, real bindings preserved, push approved.
* CONDITIONAL — Resolve [n] valid defects, re-audit flagged components only.
* FAIL        — Regressions found, real services reverted to stubs, or broken container interfaces.
```