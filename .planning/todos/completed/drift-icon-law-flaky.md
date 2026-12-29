---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 1)
repo: hectorchanht/goldenseam
---

# Make icon-law.mjs wait for the duel view to settle

`judge()` waits a fixed 400 ms, then (d) measures the battlefield. On a busy machine the 300 ms `viewin` fade is still running, and the share reads under 70%.

Reuse the wait in `tests/focus-lock.mjs:67` (all finite animations finished) before measuring.

## Done when

The suite passes 10 times in a row, also with the four languages running under CPU load.
