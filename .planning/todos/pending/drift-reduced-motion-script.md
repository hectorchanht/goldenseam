---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 12)
repo: hectorchanht/goldenseam
---

# Honour reduced motion in script animations

The CSS rule does not reach `dot.animate()` in `renderBench()`, the count-ups, or the embers, scan line and beast sway in `drawStage()`.

## Done when

With reduced motion on, a bench swap starts no script animation and the duel canvas is still when nothing happens.
