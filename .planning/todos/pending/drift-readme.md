---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 9)
repo: hectorchanht/goldenseam
---

# Bring the README back in line with the repo

In both `README.md` and `README.en.md`:

- Release steps: `gh-push-dist.py` and its Python are not on this machine, and recent work was committed here directly. Confirm the current route and describe that.
- The duel coach is a 30px strip of signs, not a "2-line slot".
- `DIFFS` is also read by `renderDiff()`, `diffName()`, `endDuel()` and the details sheet. The comment at `index.html:750` says the same wrong thing.
- Pins: add `npm test` and the six missing suites (core-logic, duel-flow, session-flow, live-state, indexing, favicon), plus publish-gate and details-stage once `893a387` is merged.

Consider a short AGENTS.md: the repo has no agent instructions, and a push to `main` goes live.

## Done when

Each README claim above matches the code, in both languages, and `series-label.mjs` still passes.
