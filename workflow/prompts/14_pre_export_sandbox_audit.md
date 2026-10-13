# Stage 1.5: Pre-Export Sandbox Compliance Audit Protocol
**Target File:** `workflow/prompts/14_pre_export_sandbox_audit.md`  
**Operating Stage:** `STAGE_1_5_SANDBOX_PROTOTYPE`  
**Role Access Lock:** Sandbox Auditor / Pre-Export Inspector (Advisory & Compliance Mode)  
**Mounted Tools:** Read-only inspection within prototyping sandbox (AI Studio / v0 / Bolt / Claude Artifacts); code modification tools disabled.  
**Target Output Document:** `manifest.md` (Audit Section) or `tests/compliance_audit.report.md`  

---

## 1. PROTOCOL OVERVIEW

The Pre-Export Sandbox Audit is the mandatory quality gate executed before any visual prototype is exported for native production porting in Stage 2:
1. **Adversarial & Skeptical:** Assume the prototype contains shortcuts, inline mocks, dead callbacks, or un-gated background daemons until proven compliant.
2. **Read-Only Inspection:** Do NOT generate, patch, or alter any code during this audit. Report findings only.
3. **Zero Fake Controls:** Verify functional completeness. Every button, toggle, dropdown, input, and action must actually function.
4. **Export Verdict:** Issue an authoritative verdict (`READY` | `NOT READY`). Native production porting cannot proceed without a `READY` verdict.

---

## PART 1: THE PRE-EXPORT AUDIT PROMPT

Paste this prompt into your prototyping sandbox session to perform the compliance audit prior to code handoff:

```text
Perform a full architectural, visual, and behavioral compliance audit on this prototype before export. Do NOT generate or modify any code. Report only. Be exhaustive, adversarial, and precise — this is the final quality gate before handoff to native implementation.

━━━ MANDATORY COMPLIANCE DIMENSIONS ━━━

1. PROJECT BRIEF ALIGNMENT & FUNCTIONAL COMPLETENESS
* Does the prototype cover all primary features listed in the approved Project Brief (generated-documents/context/project_brief_v1.0.md)? Flag any missing features.
* Does the prototype introduce unapproved features outside the brief? Flag as scope creep.
* Are explicit non-goals strictly enforced? Flag any violations.
* FUNCTIONAL COMPLETENESS CHECK: Are all visible buttons, dropdowns, inputs, filters, and toggles functional? Flag any inert dummy controls, dead links, decorative fake elements, or no-op stub callbacks (e.g., onClick={() => {}}).

2. ANTI-MOCK & STARTER TEMPLATE AUDIT
* Are production UI views and state stores free of arbitrary fake data, synthetic demo arrays, and hardcoded inline mock lists?
* Do initial collections and user state initialize cleanly with empty state ([] or null)?
* Are sample blueprints and starter datasets structured as real reusable templates, physically isolated in templates/ or mocks/index.js?
* Flag any inline fallback mock constants (MOCK_*, DEFAULT_*, INITIAL_*) embedded inside UI components or state managers.

3. CANONICAL DATA SHAPES AUDIT
* Does contracts/data_shapes.ts exist and define all core domain models and boundary schemas?
* Do all components, hooks, and templates reference contracts/data_shapes.ts for prop typing?
* Flag any ad-hoc, inline type interfaces declared within UI component files.
* Are all domain schemas platform-agnostic and cleanly translatable to native types (TypeScript, Rust, Kotlin, C#)?

4. PRESENTER PURITY & ARCHITECTURAL SEPARATION
* Are all UI components 100% pure Presenters driven strictly by typed props and interaction callbacks?
* Flag any direct network fetches, native IPC bindings, or embedded long-running intervals inside UI components.
* Confirm that UI presentation, headless state stores/hooks, and data services are cleanly decoupled (God-Object prohibition).
* Confirm one component per file, named cleanly after its visual function.

5. THEME ENGINE & ADAPTIVE ERGONOMICS AUDIT
* Confirm that ALL visual styling tokens (colors, radii, spacing, typography scales) derive strictly from theme/index.js.
* Flag any hardcoded hex colors, raw pixel values, inline styles, or arbitrary CSS classes.
* Does switching themes dynamically adapt both surface palettes (Obsidian Glass, Material Atmosphere, Midnight Dark, gem accents) and global typography scales?
* Space Optimization: Do action buttons collapse cleanly to icon-only buttons on narrow viewports?
* Icon Standard: Are all icons sourced from a single unified icon library (e.g., Lucide React) with zero mixed icon families?
* Surface Primitives: Are views structured from standardized reusable primitives (Panels, Modals, Popovers, Action Bars)?

6. BACKGROUND PROCESSES & EXPERIMENTAL GATING AUDIT
* Identify every background worker, autonomous interval, poller, watcher, auto-save loop, or sync timer.
* Confirm that each background worker has an independently controllable user-facing toggle in the application Settings panel.
* Confirm that toggles are located under an "Experimental Settings" (or Advanced) section, hidden by default unless unlocked.
* Flag any background routine missing a toggle or improperly placed directly on primary visual canvases.

7. VALIDATION, RESILIENT ERROR HANDLING & NOTIFICATIONS AUDIT
* Are input forms and fields validated against schemas (e.g., Zod) with accessible inline field error labels?
* Zero Silent Failures: Flag any empty catch {} blocks or silent null fallbacks masquerading as success.
* Do all asynchronous operations visually specify 3 distinct states:
  1. Active Loading State (spinner, disabled state, or skeleton loader)
  2. Observable Success Toast / Banner
  3. Actionable Failure Toast / Alert with retry controls
* Are major visual canvases protected by UI Error Boundaries with graceful fallback recovery?

8. BEHAVIORAL TEST CONTRACTS & MANIFEST RECONCILIATION
* Does every component have a corresponding behavioral specification in tests/[component-name].contract.md documenting inputs, outputs, edge cases, and template dependencies?
* Does manifest.md exist and match all exported components, prop contracts, theme tokens, and port status markers (SPEC FOR NATIVE | PORT AS-IS | ADAPT)?

━━━ AUDIT REPORT FORMAT ━━━
Output your evaluation strictly following this structure:
```

---

## PART 2: PRE-EXPORT AUDIT REPORT STRUCTURE

```markdown
### PRE-EXPORT COMPLIANCE AUDIT REPORT
* **Project:** {{project_name}}
* **Operating Stage:** STAGE_1_5_SANDBOX_PROTOTYPE
* **Date:** {{current_date, e.g., 2026-10-13}}
* **Auditor Role:** Pre-Export Compliance Inspector
* **Target Export Scope:** {{list_of_components_or_modules_audited}}

---

#### 1. PASSED VERIFICATIONS
* [List of fully compliant areas, verified invariants, and clean boundaries]
* Universal Presenter Purity verified across [n] components.
* Design tokens strictly mapped to `theme/index.js`.
* Background processes verified gated under Settings -> Experimental.

---

#### 2. FAILED VERIFICATIONS
[For each failure identified:]
* **Component / File:** `{{file_path_or_component_name}}`
* **Rule Violated:** [Pillar Name / Invariant Rule]
* **Location:** [Function name, line, or visual section]
* **Defect Description:** [Precise explanation of the violation]
* **Fix Required:** [Exact structural fix required before export can be approved]

---

#### 3. WARNINGS & OBSERVATIONS
* [Ambiguous edge cases, sandbox limitations, or non-blocking implementation notes]

---

#### 4. BEHAVIORAL CONTRACTS & MANIFEST STATUS
* Behavioral Contracts (`tests/*.contract.md`): COMPLETE | MISSING SPECIFICATIONS
* Handoff Manifest (`manifest.md`): SYNCHRONIZED | REQUIRES UPDATE

---

#### 5. EXPORT VERDICT
Choose exactly one verdict:
* **READY:** Zero failures found. All controls functional, zero inline mocks, design tokens compliant, contracts verified. Proceed to Stage 1.5 Session Handoff and Stage 2 Native Porting.
* **NOT READY:** [n] failure(s) must be remediated in the sandbox before export. Re-run compliance audit after fixes.
```

---

## 3. AUDITOR HALTING NOTICE

Once the Pre-Export Compliance Audit Report is generated:
1. **If NOT READY:** Halt immediately. Resolve all listed failures in the sandbox environment, then re-audit.
2. **If READY:** Author the Stage 1.5 Session Handoff document (`ai_studio_handoff_{{date}}.md`) and proceed to Stage 2 Native Porting (`04_prod_builder_prompt.md`).