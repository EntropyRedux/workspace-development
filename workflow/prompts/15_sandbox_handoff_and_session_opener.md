# Stage 1.5: Sandbox Session Handoff & New Session Opener Protocol
**Target File:** `workflow/prompts/15_sandbox_handoff_and_session_opener.md`  
**Operating Stage:** `STAGE_1_5_SANDBOX_PROTOTYPE`  
**Role Access Lock:** Sandbox Specifier / AI Studio Specialist  
**Mounted Environment:** Prototyping Sandbox (AI Studio / v0 / Bolt / Lovable / Claude Artifacts)  
**Target Output Artifact:** `generated-documents/handoffs/ai_studio_handoff_{{current_date}}.md`  

---

## 1. PROTOCOL OVERVIEW

This protocol guarantees zero-loss context persistence across prototyping sessions and provides the authoritative bridge between rapid visual sandboxes and native production codebases:
1. **End-of-Session Context Capture:** When concluding an iteration session or preparing for native porting, generate the comprehensive 8-section Sandbox Session Handoff document.
2. **Deterministic New Session Resume:** When resuming in a fresh sandbox thread or switching model contexts, execute the New Session Opener to verify understanding before writing code.
3. **Immutability of Invariants:** Ensures component surface primitives, quarantined starter templates, central theme tokens, and canonical data shapes are never lost during conversational resets.

---

## PART 1: SANDBOX SESSION HANDOFF PROMPT (END OF SESSION)

Paste this prompt into the prototyping sandbox when concluding a work session or preparing to export for native implementation:

```text
Produce a formal session handoff document for this prototyping sandbox session. This document will be used to restore full architectural, visual, and behavioral context in a fresh conversation or guide downstream native porting.

Be precise, complete, and exhaustive — the incoming agent session will have zero conversational memory of this thread.

Save the output formatted as:
generated-documents/handoffs/ai_studio_handoff_{{current_date, e.g., YYYY-MM-DD}}.md

━━━ 1. ACTIVE COMPONENT & SURFACE INVENTORY ━━━
* Enumerate all Presenter components built or modified this session.
* For each component, record:
  - File path and component name
  - Visual function and surface primitive type (Panel, Modal, Popover, Action Bar, Canvas)
  - Props contract bindings (referencing contracts/data_shapes.ts)
  - Scope Marker assigned:
    * // SPEC REFERENCE: ADAPT FOR NATIVE STACK
    * // PORT AS-IS
    * // DO NOT MODIFY — THEME ENGINE

━━━ 2. STARTER TEMPLATES & QUARANTINED MOCK SNAPSHOT ━━━
* Structured Starter Templates: List all reusable blueprints residing in templates/ (schemas, baseline profiles, starter records).
* Quarantined Fixtures: Snapshot every sample entry currently living in mocks/index.js or mocks/:
  | Mock ID | Physical Location | Type (MOCK / MOCK STATE / MOCK ASYNC / MOCK AUTH) | Real Target Endpoint / Native Service |
* Anti-Mock Verification: Confirm zero inline fallback dummy arrays (MOCK_*, DEFAULT_*, INITIAL_*) exist inside component or store files.

━━━ 3. DESIGN SYSTEM, THEME TOKENS & ADAPTIVE ERGONOMICS ━━━
* Current state of theme/index.js: List base themes supported (Obsidian Glass, Material Atmosphere, Midnight Dark) and active gem accent palette tokens (Amber, Amethyst, Emerald, Sapphire, Ruby, Garnet).
* Theme-Coupled Typography: Confirm font families and scale mappings per theme.
* Adaptive Layout Behaviors: Detail space-optimization rules implemented (icon-only button collapsing on narrow viewports, dropdown popovers, unified Lucide icon set).

━━━ 4. CANONICAL DATA SHAPES ━━━
* Current schemas defined in contracts/data_shapes.ts.
* Note any new fields, models, or boundary schemas added or modified during this session.

━━━ 5. BACKGROUND PROCESSES & SETTINGS GATING ━━━
* List every background worker, autonomous timer, watcher, or poller present in the prototype.
* Confirm Settings panel implementation status for each (located under "Experimental Settings" / "Advanced", hidden by default).

━━━ 6. VALIDATION & ERROR NOTIFICATION STATES ━━━
* List forms and inputs with Zod/boundary validation states wired.
* Confirm 3-state visual feedback (loading spinner, success toast, actionable failure alert with retry) across async actions.
* Note any visual Error Boundary fallback wrappers implemented around primary views.

━━━ 7. BEHAVIORAL CONTRACTS & MANIFEST RECONCILIATION ━━━
* Status of behavioral specification files in tests/*.contract.md (WORKING IN AI STUDIO vs. BEHAVIORAL SPEC ONLY).
* Current state and alignment of manifest.md.
* Result of last compliance audit (Pre-Export Audit verdict, if executed).

━━━ 8. INCOMPLETE ITEMS, TECHNICAL DEBT & NEXT SESSION PRIORITIES ━━━
* Features or controls partially implemented or requiring iteration.
* Unresolved edge cases, browser-sandbox constraints, or non-functional trade-offs discussed.
* Explicit priorities and immediate next instructions for the incoming agent.
```

---

## PART 2: PROTOTYPING SANDBOX NEW SESSION OPENER (START OF SESSION)

Paste this prompt when opening a fresh sandbox thread or resuming work on an existing prototype:

```text
You are resuming a UI/UX and behavioral specification session in this rapid prototyping sandbox. Read the following documents fully before generating or altering any code:

1. Master System Prompt (03_prototype_specifier_prompt.md) — your non-negotiable architectural invariants and engineering standards.
2. Project Brief (generated-documents/context/project_brief_v1.0.md) — product vision, MVP scope boundaries, and explicit non-goals.
3. Session Handoff Document (generated-documents/handoffs/ai_studio_handoff_{{handoff_date}}.md, attached) — previous session state, components inventory, theme tokens, and open priorities.

━━━ MANDATORY UNDERSTANDING CONFIRMATION ━━━
After reading the attached documents, state your understanding confirmation covering:
* Component & Surface Inventory: Current Presenter components built and their port status markers (SPEC FOR NATIVE | PORT AS-IS | ADAPT).
* Canonical Data Shapes: Active domain models in contracts/data_shapes.ts and any recently added schemas.
* Templates & Quarantine State: Active starter templates in templates/ and quarantined fixture entries in mocks/index.js.
* Design System & Ergonomics: Supported themes in theme/index.js (Obsidian Glass, Material Atmosphere, Midnight Dark), gem accent tokens, theme-coupled typography mappings, and adaptive layout collapsing rules.
* Background Processes: Status of background worker toggles in the Settings panel (gated under Settings -> Experimental, hidden by default).
* Validation & Feedback: Wired schema validation, 3-state async visual feedback (loading, toast success, error retry), and Error Boundary wrappers.
* Incomplete Work & Priorities: Features currently in progress, unresolved edge cases, and the primary objective for this session.

State your full understanding summary, flag any ambiguities or conflicts between documents, then wait for the next instruction.

Do NOT build or modify any code until this confirmation is received and approved by the user.
```