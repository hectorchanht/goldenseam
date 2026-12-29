---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 3)
repo: hectorchanht/goldenseam
---

# Cancel duel timers when the duel changes, and lock the turn

Known bugs k1, k1b, k2, v1, v2. `playerAttack()` and guard queue `beastTurn` with `setTimeout`, and `endDuel()` queues the move to the repair view. Nothing cancels them or blocks a second tap.

Keep the timer ids, clear them in `startDuel()`, and disable the actions while a beast turn is pending. `endDuel()` should store `S.turn`, checking the loss path too.

## Done when

k1, k2 (`core-logic.mjs`), k1b (`campaign.mjs`) and v1, v2 (`session-flow.mjs`) print XPASS and are moved from `knownBug` to `check`.
