---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 4)
repo: hectorchanht/goldenseam
---

# Close the free heal, the duplicate plate and the loss-loot loop

Known bugs k3, n1, k4. The plate click handler always sets full HP and does not check whether the plate is already sewn (only CSS blocks it). `startDuel()` accepts a build with 0 HP.

How a removed, damaged plate keeps its damage is a design choice: decide it before the fix.

## Done when

k3, k4 (`core-logic.mjs`) and n1 (`duel-flow.mjs`) print XPASS and are moved to `check`.

Keep one way back: with everything broken and no materials, sewing spare plates is the only way into a fair fight, because a loss pays no thread and every repair needs thread. `campaign.mjs` (ce) fails if a fix closes it.
