---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 10)
repo: hectorchanht/goldenseam
---

# Fix three bench and repair display bugs

- w1: the ceremony count-up writes the old total over a newer one.
- w2: `computeArmour()` links across an empty slot, the arrows do not. Decide which rule is right; `core-logic.mjs` pins the current one.
- w4: `renderRepair()` rebuilds the buttons after the coach glow was set.

## Done when

w1, w2 and w4 (`live-state.mjs`) print XPASS and are moved to `check`.
