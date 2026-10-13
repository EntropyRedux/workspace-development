# LocalActive Verification & Automation Scripts

This directory contains executable scripts and automated harnesses for LocalActive v3.0 projects.

## Automation & Tooling

| Script | Purpose |
| :--- | :--- |
| `init_localactive.mjs` | Automated project scaffolder. Deploys LocalActive v3.0 contracts, state, and verification harness to any project under `Repo/Active/<app>`. |

## Verification Harness (`scripts/verification/`)

| Script | Platform | Purpose |
| :--- | :--- | :--- |
| `run_all_tests.sh` | Linux / macOS / WSL | One-click runner executing linter, typechecker, and test suites. Logs telemetry to `generated-documents/test-reports/test_run_latest.log`. |
| `run_all_tests.bat` | Windows | Native Windows batch runner for linter, typecheck, and test suites. |
| `check_contract_sync.mjs` | Cross-Platform (Node.js) | Verifies canonical data shape integrity in `contracts/data_shapes.ts` and ensures SHA-256 byte parity across operational mirrors. |
| `localactive_scan.mjs` | Cross-Platform (Node.js) | Phase 3 deterministic scanner searching for anti-patterns across the 9 Audit Pillars. Outputs to `generated-documents/audits/.telemetry.json`. |

## CLI Usage

```bash
# Run one-click test harness
./scripts/verification/run_all_tests.sh
# or on Windows:
scripts\verification\run_all_tests.bat

# Check canonical contract parity
node scripts/verification/check_contract_sync.mjs

# Run deterministic audit scanner
node scripts/verification/localactive_scan.mjs
# Only scan git diff:
node scripts/verification/localactive_scan.mjs --diff
# Strict mode:
node scripts/verification/localactive_scan.mjs --strict
```
