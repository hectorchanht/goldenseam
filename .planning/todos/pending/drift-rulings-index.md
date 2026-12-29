---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 14)
repo: hectorchanht/goldenseam
---

# List the icon and button rules in rulings.md

`rulings.md` holds one line per ruling with its guard. Missing: conv-1771 (guard `tests/icon-law.mjs`) and conv-676 (guard `tests/buttons.mjs`). Check whether conv-678 (README defaults to Traditional Chinese) belongs there too; it has no guard named in the README.

## Done when

Both rules are listed with their guards.
