# Move the copied test harness into one module

Severity: medium. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F6).

**Problem:** 18 clones / 300 lines, up from 14 / 250; all are between suites in `tests/`.

**Suggested fix:** Create `tests/lib/harness.mjs` (options, server, browser context, `check`, `knownBug`, settle wait, exit code) and use it in the browser suites. Keep `--file`, `--url` and `--strict`.

**Done when:** `sweep.js repo .` reports fewer than 14 clones, and check counts per suite are unchanged.
