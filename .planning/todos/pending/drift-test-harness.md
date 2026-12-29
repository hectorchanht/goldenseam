---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 15)
repo: hectorchanht/goldenseam
---

# Share the test set-up

Baseline 2026-12-29: 14 clones, 250 duplicated lines, all in `tests/`. Move the static server, `opt()`, `check()` / `knownBug()` and the browser set-up into one module, for example `tests/harness.mjs`, and use it in the seven Playwright suites.

## Done when

`node ~/agent-board/tools/dup-sweep/sweep.js repo .` reports clearly fewer than 14 clones, and `npm test` passes.
