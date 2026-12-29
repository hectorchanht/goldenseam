# Commit a lockfile for tests/

Severity: low. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F8).

**Problem:** `^1.57.0` resolves to whatever is newest (1.66.1 today), which then wants its own browser build.

**Suggested fix:** Commit `tests/package-lock.json` and use `npm ci`. Dawn Publish already treats lockfiles as repo-only.

**Done when:** Two fresh installs give the same Playwright version.
