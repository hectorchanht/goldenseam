---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 13)
repo: hectorchanht/goldenseam
---

# Refresh the line numbers in platform-stores.json

It names lines 609, 705 and 848; the keys are now at 541, 637 and 761. Re-draft with `node tools/platform-separation/gate.js declare <repo>` in agent-board, or drop the line numbers if the gate allows it.

## Done when

Each entry points at its key, and the platform-separation gate and `live-state.mjs` pass.
