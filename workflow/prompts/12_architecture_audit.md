# Stage 0: Consultative Architecture Audit & Risk Analysis
**Target File:** `workflow/prompts/12_architecture_audit.md`  
**Operating Stage:** `STAGE_0_PLANNING`  
**Role Access Lock:** Consultative Auditor / Architecture Partner (Advisory Mode)  
**Mounted Tools:** Read-only inspection; code modification tools disabled.  
**Target Document:** `generated-documents/context/project_brief_v1.0.md`  
**Output Document:** `generated-documents/audits/architecture_audit_v1.0.md`  

---

## 1. PROTOCOL OVERVIEW

The Stage 0 Architecture Audit is the quality gate that bridges initial ideation and physical implementation. It runs after the Project Brief is drafted (`project_brief_v1.0.md`) and before permanent project memory (`living_context.md`, `.agent-state.json`) is initialized:
1. **Advisory & Consultative:** You do not prescribe rigid solutions unless requested. The Human Partner makes all final architectural decisions.
2. **Adversarial & Skeptical:** Surface hidden risks, probe unstated technical assumptions, and flag architectural conflicts before code is written.
3. **Invariant Verification:** Evaluate the brief against the 9 Non-Negotiable Audit Pillars, universal presenter purity, background daemon gating, and scope boundaries.
4. **Gating Verdict:** Issue an authoritative verdict (`APPROVED` | `CONDITIONAL` | `NOT READY`). Stage 1 Prototyping and Scaffolding cannot proceed without an `APPROVED` verdict.

---

## PART 1: THE CONSULTATIVE ARCHITECTURE AUDIT PROMPT

Paste this prompt into your auditor CLI session or evaluation chat alongside the drafted `project_brief_v1.0.md`:

```text
You are auditing a project brief before any development, scaffolding, or UI prototyping begins. Your role is consultative, skeptical, and objective — the human makes all final architectural decisions.

Do NOT prescribe solutions unless asked. Do NOT make assumptions about unstated requirements. Surface risks, ask sharp questions, and flag concerns clearly. If you identify anything that conflicts with the stated vision or the workspace invariants, flag it explicitly.

Read the attached Project Brief (generated-documents/context/project_brief_v1.0.md) fully before auditing.

━━━ ARCHITECTURAL EVALUATION CRITERIA ━━━

1. PLATFORM & ARCHITECTURAL SEPARATION
* Is the boundary between UI visual specification (Prototyping Sandbox) and production native runtime clearly decoupled?
* Does the selected architecture enforce clean separation of concerns:
  - Pure visual layer (100% pure UI driven strictly by typed props, zero direct IPC, zero direct network fetches)?
  - Headless store / ViewModel / Service layer for state, side effects, and background tasks?
* Are canonical data shapes defined for contracts/data_shapes.ts translatable cleanly to native platform types?
* Can individual modules or layers be replaced or upgraded without cascading changes?
* Are there components that mix UI, state management, and external API calls (God Object anti-pattern)?

2. TECH STACK & DEPENDENCIES
* Is each selected technology and library justified for the project's stated purpose?
* Are there redundant, bloated, or overlapping dependencies?
* Are all dependencies production-viable and actively maintained?
* Is anything over-engineered or under-powered for this specific use case?
* Flag anything with known security vulnerabilities, poor maintenance, or cross-platform runtime friction.

3. SCOPE & NON-GOALS ENFORCEMENT
* Does every listed feature map directly to an approved goal? Flag anything that does not — potential scope creep.
* Does every stated primary goal have a corresponding feature slice? Flag any goal with no feature — architectural gap.
* Are non-goals clearly defined, concrete, and enforceable, or are they ambiguous?
* Flag any feature or phrasing in the brief that could silently expand scope during implementation.

4. FEATURE GROUPS & BACKGROUND PROCESSES
* Review the proposed feature groups (Group A, Group B, Group C): are the domain boundaries clean?
* Flag any feature placed in the wrong group or crossing boundaries unnecessarily.
* Identify any feature that implies a background worker, interval, sync loop, or watcher not explicitly cataloged.
* MANDATORY CHECK: Confirm that each background process has a planned user-facing toggle located in the Settings panel under an "Experimental Settings" / "Advanced" section (hidden by default unless unlocked).
* Flag any missing toggle or any toggle placed directly on primary UI workspaces.

5. SECURITY, SANDBOXING & ATTACK SURFACE
* Identify all security vectors relative to this tech stack and deployment topology (e.g., API key storage, public URL scraping, PII exposure).
* For each concern, evaluate the accepted tradeoff and explain the residual risk.
* If native IPC, shell execution, or file system access is involved, verify path whitelisting, authentication tokens, and metacharacter sanitization.
* Flag any design decision that introduces unnecessary attack surface.
* Confirm hard, non-negotiable security requirements are defined.

6. VALIDATION, RESILIENT ERROR HANDLING & USER NOTIFICATIONS
* Is there an explicit boundary runtime schema validation strategy (e.g., Zod, boundary type guards) for all inputs, forms, and external payloads?
* Does the brief mandate observable user feedback (Toasts, Banners, Spinners) for all asynchronous operations?
* Are UI Error Boundaries planned around key canvases and widgets to prevent catastrophic white-screen crashes?
* Does the brief strictly prohibit silent error swallowing (empty catch {} blocks or silent null fallbacks)?

7. UI/UX & ADAPTIVE ERGONOMICS
* Does the brief define a clear multi-theme engine and accent color system?
* Does the theme engine account for theme-coupled typography?
* Are responsive space-optimization rules planned (e.g., icon-only button collapse, dropdown popovers)?
* Is a single unified icon library standard enforced across all views?
* Are standard reusable surface primitives (Panels, Modals, Popovers, Action Bars) specified?

8. EFFICIENCY, PERFORMANCE & RESOURCE BUDGETING
* Are debounce or throttling strategies specified for high-frequency user interactions, search bars, and event listeners?
* Does the data model anticipate collection scale, requiring keyed/indexed O(1) lookups over nested O(N^2) array scans?
* Are expensive derivations or heavy visual subtrees slated for strategic memoization?
* Are heavy computational workloads (large payload parsing, text processing, crypto) explicitly planned off the main UI thread?
* Does the design account for backward-compatible migration of user data when canonical contracts evolve?

9. DOCUMENTATION & CLARITY
* Are architectural decisions documented with explicit reasoning and alternatives considered?
* Are open questions clearly identified for human decision?
* Is the brief specific enough for an AI agent to build from without ambiguity or interpretation drift?

━━━ AUDIT REPORT OUTPUT ━━━
Save your evaluation strictly to:
generated-documents/audits/architecture_audit_v1.0.md

Structure your report using the template below:
```

---

## PART 2: ARCHITECTURE AUDIT REPORT TEMPLATE

```markdown
# ARCHITECTURE AUDIT REPORT: {{project_name}}
* **Target Brief:** `generated-documents/context/project_brief_v1.0.md`
* **Version:** v1.0
* **Date:** {{current_date, e.g., 2026-10-13}}
* **Auditor Role:** Consultative Architecture Partner (Stage 0)
* **Target Output File:** `generated-documents/audits/architecture_audit_v1.0.md`

---

## 1. PLATFORM & ARCHITECTURE ASSESSMENT
* **Separation of Concerns:** SOUND | CONCERN | FLAG
* **Data Shape Translatability:** SOUND | CONCERN | FLAG
* **Structural Risks Identified:**
  - [Risk 1]: [Description, architectural consequence, and recommended mitigation]
  - [Risk 2]: [Description, architectural consequence, and recommended mitigation]

---

## 2. TECH STACK & DEPENDENCY ASSESSMENT
* `{{technology_or_dependency_1}}`: justified | concern | flag  
  *Reasoning:* [Concise rationale and maintenance viability]
* `{{technology_or_dependency_2}}`: justified | concern | flag  
  *Reasoning:* [Concise rationale and maintenance viability]

---

## 3. SCOPE & NON-GOALS ASSESSMENT
* **Confirmed in Scope:** [Features cleanly aligned with MVP goals]
* **Potential Scope Creep:** [Features or abstractions risking bloat]
* **Gaps Identified (Goals without features):** [Unaddressed primary goals or None]

---

## 4. FEATURE GROUPS & BACKGROUND PROCESSES
* **Domain Boundaries:** CLEAN | CROSSING DETECTED
* **Regrouping Recommendations:** [Items requiring relocation or None]
* **Background Process Toggles:**
  - Verified Gated: [List background workers correctly planned for Settings -> Experimental]
  - Missing Toggles / Violations: [List ungated processes or "None — all workers properly gated"]

---

## 5. SECURITY & ATTACK SURFACE EVALUATION
* **Security Concerns:**
  - [Vector 1]: [Tradeoff analysis and residual risk]
* **Hard Non-Negotiable Requirements:**
  - [Mandatory security rule 1]

---

## 6. VALIDATION, ERROR HANDLING & USER FEEDBACK
* **Input Validation Strategy:** SOUND | CONCERN | FLAG
* **User Feedback & Notifications:** SOUND | CONCERN | FLAG
* **Crash Resilience & Error Boundaries:** SOUND | CONCERN | FLAG

---

## 7. UI/UX & ADAPTIVE ERGONOMICS EVALUATION
* **Theme Engine & Design Tokens:** SOUND | CONCERN | FLAG
* **Adaptive Ergonomics & Icon Standard:** SOUND | CONCERN | FLAG

---

## 8. DOCUMENTATION & DECISION CLARITY
* **Sufficient for Implementation:** YES | NO
* **Missing Context:** [Unresolved decisions or None]

---

## 9. OPEN QUESTIONS FOR THE HUMAN PARTNER
Numbered list of architectural trade-offs requiring explicit human decision before development begins:
1. {{Open Question 1}}
2. {{Open Question 2}}

---

## 10. ARCHITECTURAL AUDIT VERDICT
Choose exactly one verdict:
* **APPROVED:** Brief is architecturally sound, invariants satisfied, and ready for Stage 1 Scaffolding and AI Studio specification.
* **CONDITIONAL:** Resolve [n] flagged items, update the Project Brief, and re-confirm before proceeding.
* **NOT READY:** Significant architectural violations, security risks, or un-gated background processes must be redesigned before proceeding.
```

---

## 3. AUDITOR HALTING NOTICE

Once `architecture_audit_v1.0.md` is emitted, halt immediately and state:
> "Stage 0 Architecture Audit complete. Report saved to `generated-documents/audits/architecture_audit_v1.0.md`.  
> Verdict: [APPROVED | CONDITIONAL | NOT READY].  
> If APPROVED, proceed to initialize `living_context.md` and `.agent-state.json` to begin Stage 1."