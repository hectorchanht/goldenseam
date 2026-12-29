---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 16)
repo: hectorchanht/goldenseam
---

# Remove dead code

Unused: string `youPill` (four languages), CSS `.n.danger`, `SLOT_DEFS[].sub`, `window.__pf`. `ELCOL2` repeats `ELCOL`; keep one.

The tester unlock is a shared snippet that relabels `[data-pack-buy]` buttons. This game has none, so its message about paid surfaces is untrue here. Raise that where the snippet is maintained; do not fork it.

## Done when

The unused items are gone and `npm test` passes.
