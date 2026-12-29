---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 5)
repo: hectorchanht/goldenseam
---

# Keep a save the game cannot read

Known bug w3. `loadGame()` returns false, then the first `renderBench()` saves the default build over the old data. Copy the raw value to a backup key first, and declare that key in `platform-stores.json`.

Do this before any change of the save version.

## Done when

w3 (`live-state.mjs`) prints XPASS and is moved to `check`.
