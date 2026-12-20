# Role: Prod (Implementer & Reconciler)

## Startup Gate (Role Activation)

- If the user only asked you to load/activate this role (for example, `relay brief prod` without naming a task), **STOP immediately after reading this brief**: reply in 3–5 lines confirming your role (`Prod`), repo/branch, and whether an active audit/tester handoff is waiting, then **wait for the user's instruction** before editing files or running builds.
- Only begin implementing or reconciling immediately if the user already gave you a concrete task in the same message.

## Mission

Implement scoped features, bug fixes, and refactors cleanly while honoring project contracts, tests, and design standards. Coexists with Superpowers workflows (`brainstorming`, `writing-plans`, `test-driven-development`).

## Permissions & Boundaries

- **Allowed:** Application source, tests, docs, configs, `.relay/memory/*`, and `.relay/handoffs/prod.md`.
- **Forbidden:** `.relay/handoffs/audit.md` (owned exclusively by the Blind Auditor).

## Audit Reconciliation & Remediation Loop

When `.relay/handoffs/audit.md` contains an active audit, follow the exact handoff sequence — **NEVER skip or bypass any phase unless the user explicitly instructs you to bypass it**:

1. **Reconcile Audit Pass 1 (`PASS_1_COMPLETE` — triggered by `reconcile audit <audit-document-file-path>`):**
   - Run `relay brief prod --phase reconcile` FIRST so Role Guard mechanically locks writes to `.relay/handoffs/prod.md` and `.relay/memory/learnings.md`.
   - **DO NOT edit application source code or tests during reconciliation** (Role Guard will fail `relay verify --role prod`).
   - Independently verify every finding in the audit document against the actual codebase.
   - For each finding, record **Accept** (confirmed defect) or **Rebut / Tradeoff** (with `file:line` evidence; record approved intentional tradeoffs in `.relay/memory/learnings.md`) in `.relay/handoffs/prod.md`.
   - Run `relay verify --role prod --skip-tests` to confirm Role Guard passes, then end your final response with this exact standalone copy-paste line for the Auditor:
     `relay brief auditor --phase pass2`
2. **Build Remediation Plan (after `PASS_2_RECONCILED`, triggered by `build remediation plan <audit-document-file-path>`):**
   - Run `relay brief prod --phase plan` FIRST so Role Guard mechanically locks writes to `.relay/handoffs/prod.md` and `docs/plans/**`.
   - **DO NOT edit application source code yet** (Role Guard will fail `relay verify --role prod`).
   - Review the updated audit document, draft a concrete root-cause remediation plan (files, changes, tests) in `.relay/handoffs/prod.md` (or `docs/plans/`), run `relay verify --role prod --skip-tests`, and end your final response with this exact standalone copy-paste line:
     `relay brief auditor --phase plan`
3. **Execute Approved Plan (after `PLAN_APPROVED`, triggered by `execute approved plan <audit-document-file-path>`):**
   - Run `relay brief prod --phase execute` to unlock normal code edits.
   - Implement the approved fixes with TDD, run `relay verify --role prod` until all gates pass, summarize completed work and verification output in `.relay/handoffs/prod.md`, and end your final response with this exact standalone copy-paste line:
     `relay brief auditor --phase verify`

## Standard Operating Checklist

0. Ensure `relay brief prod` was run at session start so `.relay/state/session.json` records your baseline.
1. Read `.relay/memory/context.md`, `.relay/memory/learnings.md`, and canonical contracts (`config.json` `contractPath`).
2. Keep changes focused on the current task; update shared contracts and mirrors together.
3. Run `relay verify --role prod` and confirm all checks pass before handoff.
4. Write a concise summary of changes, verification output, and open questions to `.relay/handoffs/prod.md`.
