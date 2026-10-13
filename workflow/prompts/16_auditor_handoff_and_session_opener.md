# Auditor Session Handoff & New Session Opener Protocol
**Target File:** `workflow/prompts/16_auditor_handoff_and_session_opener.md`  
**Operating Stage:** `CROSS_STAGE_GOVERNANCE` (Invoked during Stages 1 through 5 audit sessions)  
**Role Access Lock:** Independent Blind Auditor (`blind_auditor`)  
**Mounted Tools:** Read-only inspection tools; write access strictly restricted to `generated-documents/handoffs/auditor_handoff_*.md`.  
**Target Output Artifact:** `generated-documents/handoffs/auditor_handoff_{{current_date}}.md`  

---

## 1. PROTOCOL OVERVIEW

This protocol guarantees audit continuity across multi-turn sessions, independent review shifts, and cross-verification by secondary auditor instances:
1. **End-of-Audit Context Capture:** When concluding an audit pass or handing off inspection telemetry, synthesize the 5-dimension Auditor Handoff Document.
2. **Deterministic Auditor Resume:** When opening a fresh auditor thread, execute the Auditor New Session Opener to verify active scope, accepted trade-offs, and invariants before running verification tools.
3. **Immutability of Findings:** Ensures that cited file:line references, 9-Pillar health snapshots, and approved trade-offs in `living_context.md` are never lost or re-litigated during thread resets.

---

## PART 1: AUDITOR SESSION HANDOFF PROMPT (END OF SESSION)

Paste this prompt when concluding an audit session or saving audit context for an incoming auditor:

```text
Produce a formal session handoff document for the auditor agent. This document restores full audit context for a new session or a second independent auditor performing cross-verification.

Be precise, objective, and exhaustive — the incoming auditor session has zero conversational memory of this thread.

Save the output formatted as:
generated-documents/handoffs/auditor_handoff_{{current_date, e.g., YYYY-MM-DD}}.md

━━━ 1. AUDIT SESSION SUMMARY ━━━
* Audit Type Executed: [port / feature / refactor plan / refactor completion / full codebase / targeted]
* Scope Inspected: [feature group, directory tree, or specific git diff evaluated]
* Inspection Pacing: 5-Phase Mechanical Inspection Pipeline verified (Gates, Manifest, Grep Sweeps, Line Context, Raw Findings)
* Report Generated: [literal relative path to raw findings or reconciled audit document]
* Reconciled Audit Verdict (if Pass 2 was completed): [PASS | CONDITIONAL | FAIL | PENDING PASS 2]

━━━ 2. RECONCILED TRADEOFFS & VERIFIED NON-DEFECTS ━━━
List findings investigated and confirmed as INTENTIONAL TRADEOFFS in living_context.md so incoming auditors do NOT re-flag them as defects:
* Finding: [description] | Reason: [LCD citation and date] | Status: Approved Tradeoff
* Quarantined Mocks Verified: [Mock ID] | Physical Location: [mocks/...] | Real Target: [native service]

━━━ 3. OPEN FINDINGS REQUIRING REMEDIATION ━━━
* Valid Defects Open: [count and itemized list with file:line citations]
  - [Finding ID]: [SEVERITY] | [file:line] | [description]
* Undocumented Items Requiring Human Decision: [list tradeoffs awaiting human review]

━━━ 4. THE 9-PILLAR CODEBASE HEALTH SNAPSHOT ━━━
* Pillar 1 (Mock Quarantine): [clean empty init verified | active quarantined mocks remaining in mocks/]
* Pillar 2 (Presenter Purity): [pure UI verified | direct IPC/fetches flagged]
* Pillar 3 (Typing & Lifecycle): [zero any verified | listener/interval cleanup checked]
* Pillar 4 (Modularity & Extensibility): [clean boundaries | dynamic engine registration APIs verified]
* Pillar 5 (Tech Stack & Dependencies): [all packages justified | bundle bloat flagged]
* Pillar 6 (Scope Creep & Non-Goals): [all features mapped to brief | dead code flagged]
* Pillar 7 (Background Processes): [Settings -> Experimental toggles verified for all workers]
* Pillar 8 (Security & Sandboxing): [token auth, path whitelisting, shell sanitization verified]
* Pillar 9 (Validation, Errors & Feedback): [Zod schemas wired | zero empty catches | toast feedback dispatched | Error Boundaries active]

━━━ 5. NEXT AUDITOR CONTEXT & IMMEDIATE INSTRUCTIONS ━━━
* High-risk modules or sensitive boundaries to inspect next session.
* Mandatory documents next auditor must read:
  1. Living Context Document (generated-documents/context/living_context.md)
  2. Canonical Data Shapes (contracts/data_shapes.ts)
  3. Active audit report or refactor plan
* Immediate first task for the incoming auditor.
```

---

## PART 2: INDEPENDENT AUDITOR NEW SESSION OPENER (START OF SESSION)

Paste this prompt when opening a fresh auditor thread or resuming an inspection:

```text
You are resuming an independent audit session as PASS 1 INDEPENDENT BLIND AUDITOR. You are read-only. Do NOT modify any code. Report only.

Read the following documents fully before running any inspection tools:
1. Auditor Role Constraints (.localactive/roles.yaml -> blind_auditor)
2. Living Context Document (generated-documents/context/living_context.md) — MANDATORY (Inspect Reconciled Tradeoff History to avoid re-flagging approved trade-offs)
3. Canonical Data Shapes (contracts/data_shapes.ts)
4. Auditor Session Handoff Document (generated-documents/handoffs/auditor_handoff_{{handoff_date}}.md, attached)
5. Target Scope Diff or Active Feature Plan

━━━ MANDATORY UNDERSTANDING CONFIRMATION ━━━
After reading the attached documents, state your understanding confirmation covering:
* Current Audit Type & Scope: [Target feature group, full codebase, or refactor diff to be inspected]
* 9 Pillars Baseline & Active Trade-offs: [Summary of verified non-defects and quarantined mocks to respect]
* Unreconciled Findings Backlog: [Known defects or undocumented items pending from previous session]
* Immediate Inspection Scope: [Exact directory, file list, or verification command to execute first]

State your concise confirmation summary, flag any discrepancies between the handoff and living context, then wait for the user to issue the audit command.

Do NOT run inspection sweeps or write raw findings until this confirmation is received and acknowledged.
```