# Relay Workspace Operating Rules

This repository uses **Relay** for cross-tool agent memory, contracts, and deterministic verification. These rules are universal and role-neutral; they coexist cleanly with Superpowers and any IDE or CLI agent harness.

## Start-of-Session Protocol

1. Read `.relay/memory/context.md` for project goals, stack, entry points, and non-goals.
2. Read `.relay/state/snapshot.json` (if present) for the latest workspace status and verification state.
3. Check `.relay/memory/learnings.md` for recent pitfalls and architectural decisions before editing.
4. For role-scoped work (`prod`, `auditor`, `tester`, `sandbox`), generate a fresh brief:
   - `relay brief <role>` (for example, `relay brief prod` or `relay brief auditor`)

## Contracts & Code Hygiene

- Treat `.relay/memory/contracts/data_shapes.ts` as the single source of truth for shared data schemas; keep mirrors in sync.
- Keep `.relay/memory/context.md` concise and under 150 lines; update it when architecture or focus shifts.
- Do not commit runtime artifacts under `.relay/state/`, `.relay/handoffs/`, or `.relay/local.md`.

## Verification Before Handoff

Before finishing any task or opening a handoff, run deterministic verification:

- `relay verify --role <role>` (defaults to `prod` for implementation work)
- Fix all blocking check failures (scanner, contract sync, role ACL guard, tests) before claiming completion.
- Record concise handoff notes in `.relay/handoffs/<role>.md` when handing work to another role.

## Role Isolation

- Never bypass role ACL boundaries defined in `.relay/roles.json`.
- Blind Auditors review only code, contracts, and verification output—never rely on unverified claims.
