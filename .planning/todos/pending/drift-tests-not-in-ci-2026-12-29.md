# No test runs before a push to main goes live

Severity: high. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F2).

**Problem:** The only workflow is `dawn-publish.yml`. `tests/package.json:6` joins 13 suites with `&&`, so the first failure hides the rest.

**Suggested fix:** Add a workflow that runs the suites on push and pull request, and a runner that runs every suite and then reports all failures. Fix `drift-icon-law-flaky-measure` first. A workflow alone does not block the Pages deploy; decide whether work should reach `main` only after a green branch.

**Done when:** A branch with one broken suite shows red and still lists results for the other 12.
