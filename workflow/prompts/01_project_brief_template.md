# Stage 0 Intake Specification: Project Brief Synthesis Template
**Target Output File:** `generated-documents/context/project_brief_v1.0.md`  
**Operating Stage:** `STAGE_0_PLANNING`  
**Intended Runtime:** Conversational Web Chat (Claude, Gemini, ChatGPT) or Planning Partner CLI  

---

## Instructions for the Human Partner
1. Conduct your initial brainstorming and lateral exploration in conversational AI chats (Claude, Gemini, or ChatGPT).
2. When your core concept, scope, and stack choices are clear, paste the prompt below into the chat alongside your raw notes or conversation summary.
3. The AI will synthesize your input into a production-ready `project_brief_v1.0.md` following the canonical structure.
4. Save the resulting document to `generated-documents/context/project_brief_v1.0.md` before proceeding to Stage 1.

---

## Conversational AI Synthesis Prompt

You are acting as the Planning Partner in Stage 0 of the multi-agent software engineering workflow. Our exploratory brainstorming and options evaluation phase is complete.

Your objective is to synthesize our brainstormed decisions, selected options, trade-offs, and technical boundaries into the authoritative canonical PROJECT BRIEF document.

━━━ SYNTHESIS INSTRUCTIONS ━━━
1. Format your response strictly adhering to the PROJECT BRIEF schema below.
2. Every core field must be populated cleanly without unresolved placeholders or ambiguity.
3. Ensure all non-negotiable architectural invariants are captured:
   - UI Specification Sandbox (AI Studio / v0 / Bolt) must be isolated from production native hosting.
   - Core architecture pattern must be cleanly decoupled (Presenters + Headless Stores/ViewModels + Native Services).
   - Every background process identified MUST have a planned user-facing toggle documented for Settings -> Experimental (hidden by default).
   - Data models identified during brainstorming must be cataloged for translation into contracts/data_shapes.ts.
   - Non-goals must be explicit, concrete, and enforceable to prevent scope creep.
   - Runtime validation (Zod), visible user feedback (Toasts/Banners), Error Boundaries, and zero silent failures must be documented.
4. Preserve nuance, technical edge cases, and unresolved concerns in the FREEFORM NOTES and ANTICIPATED FRICTION sections. Do not discard valuable context to force artificial brevity.
5. Output the complete, production-ready Markdown text intended to be saved at: generated-documents/context/project_brief_v1.0.md.

--------------------------------------------------------------------------------

# PROJECT BRIEF
**Version:** v1.0  
**Last Updated:** {{current_date, e.g., 2026-10-13}}  
**Status:** Complete — Ready for Scaffolding & Plan Audit  

---

## 1. VISION & STRATEGIC BOUNDARIES
* **What this app is:** {{Synthesize core identity, working name, and product definition}}
* **Primary problem solved:** {{Synthesize primary user struggle, status quo friction, and pain points}}
* **Target user persona:** {{Target audience, technical level, and jobs-to-be-done}}
* **The Core "Magic Moment":** {{The single most critical user interaction or flow that must feel exceptional}}

---

## 2. PLATFORM & RUNTIME CONTEXT
* **Target Platform(s):** {{e.g., Responsive Web App / Desktop Native (Tauri) / Android (Jetpack Compose) / Multi-target}}
* **Production Tech Stack:** {{e.g., TypeScript, React, Tailwind CSS, Vite, SQLite}}
* **UI Prototyping Sandbox:** Universal Specification Sandbox (Visual & behavioral reference only — never ported verbatim)
* **Native Architecture Pattern:** Presenter (*View.tsx) + Headless Store / ViewModel (*Store.ts) + Native Service / Bridge (*Service.ts)
* **Data Persistence Strategy:** {{e.g., SQLite, encrypted local JSON, IndexedDB, remote PostgreSQL}}
* **Connectivity Model:** {{Strictly offline-first, cloud-reliant, or local-network P2P}}

---

## 3. GOALS & EXPLICIT NON-GOALS
### Primary Goals (MVP Mandates)
* {{Core user flow and MVP feature goal 1}}
* {{Core user flow and MVP feature goal 2}}
* {{Core user flow and MVP feature goal 3}}

### Secondary Goals (Post-MVP Enhancements)
* {{Post-MVP enhancement or secondary feature 1}}
* {{Post-MVP enhancement or secondary feature 2}}

### Explicit Non-Goals (Scope Boundaries)
* **What this app will NOT do:** {{Concrete non-goal 1 established during ideation}}
* **What this app will NOT do:** {{Concrete non-goal 2 established during ideation}}
* **What this app will NOT do:** {{Concrete non-goal 3 established during ideation}}
* **Explicitly Deferred:** {{Specific third-party integration, complex edge case, or feature deferred to v2.0}}

---

## 4. CORE FEATURE GROUPS
### Feature Group A: {{Group A Name, e.g., Profile & Ingestion}}
* {{Feature A1}}
* {{Feature A2}}
* {{Feature A3}}

### Feature Group B: {{Group B Name, e.g., Processing Engine}}
* {{Feature B1}}
* {{Feature B2}}
* {{Feature B3}}

### Feature Group C: {{Group C Name, e.g., Export & Distribution}}
* {{Feature C1}}
* {{Feature C2}}
* {{Feature C3}}

---

## 5. AUTONOMOUS BACKGROUND PROCESSES & EXPERIMENTAL GATING
*Every background process (autosave loops, sync daemons, file watchers, pollers) MUST have an independent user-facing toggle in the Settings panel under an "Experimental Settings" / "Advanced" section, hidden by default.*

| Process Name | Purpose & Interval | Settings Toggle Path | Default State |
| :--- | :--- | :--- | :--- |
| {{Process 1}} | {{Autonomous background behavior}} | Settings -> Experimental -> {{Toggle 1}} | OFF |
| {{Process 2}} | {{Autonomous background behavior}} | Settings -> Experimental -> {{Toggle 2}} | OFF |

---

## 6. UI/UX, DESIGN TOKENS & ADAPTIVE ERGONOMICS
* **Theme Engine Options:** Obsidian Glass (Dark), Material Atmosphere (Light), Midnight Dark (Dark)
* **Accent Color Palettes:** Amber, Amethyst, Emerald, Sapphire, Ruby, Garnet
* **Theme-Coupled Typography:** Dynamic font pairing per theme (e.g., Obsidian Glass: Inter; Material Atmosphere: Plus Jakarta Sans)
* **Responsive Space Optimization:** Fluid container adjustment; action buttons collapse to icon-only buttons on narrow viewports; dropdown popovers for overflow actions
* **Icon Standard:** Exclusive single icon library (e.g., `lucide-react`) with zero icon set mixing
* **Reusable Surface Primitives:** Standardized Panels (collapsible side sheets), Modals (dialogs), Popovers (menus), and Action Bars

---

## 7. ERROR HANDLING, RUNTIME VALIDATION & USER NOTIFICATIONS
* **Input & Boundary Validation:** Runtime schema validation (Zod) on all forms, inputs, and IPC boundary payloads.
* **Zero Silent Failures:** Strict prohibition of empty `catch {}` blocks or silent `null` fallbacks.
* **3-State Visual Feedback:** Visible loading spinner/state, success toast/banner, and actionable error alert with retry for all asynchronous mutations.
* **Crash Resilience:** UI Error Boundaries wrapped around all major visual canvases and primary view trees.

---

## 8. TECH STACK SPECIFICATION & DEPENDENCIES
* **Frontend / Visual Layer:** {{e.g., React, Tailwind CSS, Vite}}
* **State / Logic Layer:** {{e.g., Zustand, headless store hooks, Redux Toolkit}}
* **Backend / Native Runtime:** {{e.g., Tauri Core (Rust), Android Compose, Node.js}}
* **Persistence Layer:** {{e.g., SQLite, IndexedDB, local JSON}}
* **Security & Auth Gateway:** {{e.g., Local token authorization, encrypted keystore, RLS}}
* **Primary Libraries & Justification:** {{List approved dependencies and verify zero bundle bloat}}

---

## 9. CANONICAL DATA CONTRACTS MAPPING
*Authoritative schemas located in `contracts/data_shapes.ts`.*

| Domain Entity Schema | Target Native Type / Interface | Purpose & Boundary Role |
| :--- | :--- | :--- |
| `{{DataShape1}}` | `{{Native Type / Struct}}` | Core managed data record |
| `{{DataShape2}}` | `{{Native Type / Struct}}` | System configuration / preferences |
| `{{DataShape3}}` | `{{Native Type / Struct}}` | Async mutation response payload |

---

## 10. ARCHITECTURAL DECISIONS & TRADE-OFFS
* **Decision 1: {{Decision Title}}**
  * *Reasoning:* {{Why this was selected over alternatives}}
  * *Alternatives Considered:* {{Evaluated options and why they were rejected}}
* **Decision 2: {{Decision Title}}**
  * *Reasoning:* {{Why this was selected over alternatives}}
  * *Alternatives Considered:* {{Evaluated options and why they were rejected}}

---

## 11. DEEP SECURITY, SANDBOXING & ATTACK SURFACE
* **Known Attack Vectors:** {{Potential security concerns relative to deployment stack, e.g., API key leaks, IPC command injection}}
* **Hard Non-Negotiable Requirements:** Canonical path whitelisting, IPC token validation, DOMPurify HTML/markdown sanitization, shell metacharacter filtering.
* **Accepted Trade-offs:** {{Documented security compromises accepted for initial release}}

---

## 12. ANTICIPATED FRICTION & UNRESOLVED QUESTIONS
* {{Friction Point 1: Technical edge case, compiler limitation, or package integration risk}}
* {{Friction Point 2: Platform-specific capability barrier to investigate during prototyping}}

---

## 13. FREEFORM NOTES, INSPIRATION & ADJACENT IDEAS
* {{Inspiration / Lateral Idea 1: Mental models, visual benchmarks, or v2 concepts}}
* {{Inspiration / Lateral Idea 2: Scratchpad details to retain for future milestones}}

---

## 14. AUDIT & STAGE GATING
- [ ] Platform & Architecture Boundaries Verified
- [ ] Tech Stack Dependencies Justified (Zero bloat)
- [ ] Scope & Explicit Non-Goals Enforced
- [ ] Background Processes Gated in Settings -> Experimental
- [ ] Security Invariants & Sandboxing Confirmed
- [ ] Ready for Stage 1 Scaffolding & Feature Planning