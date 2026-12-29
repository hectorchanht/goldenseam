---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 19)
repo: hectorchanht/goldenseam
---

# Do not swallow the tap after a long press

Known bug x1. A long press on a plate sets `held`, and only a click clears it. If the finger slides first or the system cancels the touch,
no click comes, so the player's next tap (often ✕) does nothing.

The test is in `tests/details-stage.mjs` on branch `worktree-coverage-audit-2026-12-28` (`893a387`); merge that first.

## Done when

x1 prints XPASS and is moved to `check`.
