---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 11)
repo: hectorchanht/goldenseam
---

# Use printedHit() inside playerAttack()

`playerAttack()` repeats the formula of `printedHit()`. A change to one would break the README promise that the printed number is the damage dealt.

## Done when

`playerAttack()` takes its damage before a critical hit from `printedHit()`, and `npm test` passes.
