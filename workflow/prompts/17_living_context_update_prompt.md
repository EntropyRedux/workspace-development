# Milestone Living Context Update & Hybrid Patch Protocol
**Target File:** `workflow/prompts/17_living_context_update_prompt.md`  
**Operating Stage:** `CROSS_STAGE_GOVERNANCE` (Invoked after every milestone, feature completion, porting pass, audit reconciliation, or refactor)  
**Role Access Lock:** `prod_agent` (Production Builder & Reconciler per `.localactive/roles.yaml`)  
**Mounted Tools:** Read access to codebase, contracts, plans, and audit reports; write access to `generated-documents/context/living_context.md` (executed via hybrid patch proposal and human approval).  
**Target Output Artifact:** Updated `generated-documents/context/living_context.md` and `.agent-state.json`  

---

## 1. PROTOCOL OVERVIEW

The Living Context Document (`living_context.md`) is the permanent architectural memory of the project. To prevent context drift, hallucinated state, or accidental clobbering of historical decisions:
1. **Hybrid Update Mechanism:** The agent does not silently overwrite `living_context.md`. It generates a structured patch proposal showing exact section modifications for human inspection before applying the update.
2. **Mandatory Contract Sub-Gate:** Before updating state, the agent must verify domain schema integrity and cross-platform parity in `contracts/data_shapes.ts`.
3. **Selective Delta Updates:** Only sections affected by the completed milestone are modified. Historic architectural decisions and accepted tradeoffs must be preserved and appended to, never pruned.
4. **Zero-Token State Sync:** Concurrently updates `.agent-state.json` to keep the automated Turn-1 handshake aligned with physical repository state.

---

## PART 1: THE LIVING CONTEXT UPDATE PROMPT

Paste this prompt when a milestone checkpoint is reached (e.g., after completing a feature group, reconciling an audit, or resolving stack friction):

```text
Update the Living Context Document based on this session's completed milestone activity. This is a hybrid update — propose the exact markdown modifications for human review and approval before overwriting the file.

Only update sections affected by this milestone checkpoint. Do NOT rewrite or prune historical records from external ledgers or logs.

Attached Context to Inspect:
1. Current Living Context Document (generated-documents/context/living_context.md) — MANDATORY
2. Latest Agent State (.agent-state.json)
3. Canonical Data Shapes (contracts/data_shapes.ts)
4. Triggering Artifact: [Reconciled Audit Report | Feature Implementation Report | Test Verification Report | Friction Resolution]

━━━ 1. CONTRACT INTEGRITY CHECK (MANDATORY SUB-GATE) ━━━
Verify canonical data shapes integrity before updating state:
* Single-Stack: Confirm contracts/data_shapes.ts is the active single source of truth for all domain entities.
* Polyglot / Multi-Stack: Run verification scripts (node scripts/verification/check_contract_sync.mjs) to ensure 100% byte-level parity between canonical TypeScript contracts and native target models.
* Ad-Hoc Interface Check: Confirm zero ad-hoc type interfaces or unvetted `any` types were introduced into production components or stores during this milestone.

━━━ 2. SECTIONS TO REVIEW & UPDATE ━━━
Analyze the completed work and prepare updates for the following sections:

1. CURRENT DEVELOPMENT STATE
   - Active Stage: Advance stage marker if this milestone completes the current phase (e.g., STAGE_1_SCOPING_AND_PLAN_AUDIT -> STAGE_2_IMPLEMENTATION_AND_AUDIT).
   - Active Feature Group: Set to active group name, or set to None if transitioning between groups.
   - Last Git Checkpoint: Record commit hash, timestamp, and short descriptive summary of the milestone.

2. CANONICAL DATA SHAPES
   - List any newly introduced or modified domain models in contracts/data_shapes.ts.
   - Update "Last Updated" timestamp.

3. MOCK REGISTRY (PHYSICALLY QUARANTINED)
   - If mocks were cleared this session:
     * Update status from "active" to "cleared" with clearing date.
     * Confirm physical file was unlinked and permanently deleted from mocks/ or src/__fixtures__/.
   - List remaining active quarantined mocks and their target clearing milestones.

4. FEATURE GROUP STATUS TABLE
   - Update group status: planned | in progress | implemented | audited | pushed.
   - Background Processes: Confirm user-facing toggle implementation status in Settings -> Experimental.
   - Unit Tests: Record exact passing and total test counts from the latest test runner execution.
   - Last Audit Reconciliation: Record date and reconciled verdict (PASS | CONDITIONAL | FAIL).
   - Git Checkpoint: Record commit hash.

5. ARCHITECTURAL DECISIONS LOG (APPEND-ONLY)
   - Append any new design, stack, or pattern decisions approved by the human:
     | Date | Decision | Reasoning | Decided By |

6. STACK FRICTION LOG (APPEND-ONLY)
   - Append resolved friction points from sparring sessions:
     | Date | Friction Point | Options Considered | Decision | Outcome |

7. RECONCILED TRADEOFF HISTORY (AUDITOR REFERENCE, APPEND-ONLY)
   - Record any accepted tradeoffs so future independent auditors do NOT re-flag approved design choices as defects:
     | Date | Audit Finding / Scope | Approved Tradeoff Reason | Document Reference | Approved By |

8. KNOWN ISSUES / TECHNICAL DEBT (APPEND / UPDATE)
   - Log new non-blocking debt or mark resolved items as closed:
     | ID | Description | Severity | Feature Group | Status |

9. AUDIT RECONCILIATION HISTORY (APPEND-ONLY)
   - Log completed reconciliation sessions:
     | Date | Type | Auditor Agent | Reconciler Agent | Verdict | Document Path |

━━━ 3. OUTPUT FORMAT ━━━
Step 1: Present a concise Summary of Proposed Modifications for human review (itemizing what changed and why).
Step 2: Provide the complete, updated text for `generated-documents/context/living_context.md` ready to overwrite the file upon confirmation.
Step 3: Provide the corresponding updated `.agent-state.json` payload.
```

---

## PART 2: PROPOSED MODIFICATIONS REVIEW TEMPLATE

When presenting proposed updates to the human partner, format Step 1 using this concise delta ledger:

```markdown
### PROPOSED LIVING CONTEXT DELTA
* **Milestone:** {{milestone_or_feature_name}}
* **Target File:** `generated-documents/context/living_context.md`
* **Version Increment:** `v{{current_version}}` -> `v{{next_version}}`

| Section | Nature of Change | Details |
| :--- | :--- | :--- |
| 1. Current Dev State | State Advance | Stage set to `{{new_stage}}`; Feature Group: `{{group_name}}` |
| 3. Mock Registry | Mock Cleared | `MOCK-01` cleared; physical file deleted from `mocks/` |
| 4. Feature Status | Status Update | Group A marked `audited` (Verdict: PASS; 24/24 tests passing) |
| 7. Tradeoff History | New Approved Entry | Added entry for SQLite WAL synchronous mode compromise |

**Contract Parity Gate:** VERIFIED (Zero ad-hoc types; byte parity confirmed)  
**Agent State Sync:** `.agent-state.json` version and checkpoint synchronized.

*Awaiting human confirmation to apply changes to disk.*
```

---

## 3. RESUMPTION & POST-UPDATE INVARIANT

Once the human confirms the proposed changes:
1. Overwrite `generated-documents/context/living_context.md` with the verified content.
2. Overwrite `.agent-state.json` with the matching synchronized state.
3. Verify that the file encoding remains strictly UTF-8 without BOM.
4. If this update concludes a work session, proceed to the Session Closeout Protocol (`07_session_closeout_and_sync.md`).