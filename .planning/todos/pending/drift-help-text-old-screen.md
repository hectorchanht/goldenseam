---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 7)
repo: hectorchanht/goldenseam
---

# Update the help text to the icon-only screen

Since `577a970` the repair price sits in the row, not on the button, and a part chip shows a sign and HP, not the break effect. `repLede`, `COACH_TXT.duel[2]` and `COACH_TXT.repair` still say otherwise, in all four languages. Read the other coach lines at the same time: they name buttons that now show only a sign.

## Done when

Every place the help text names matches the screen in zh, en, ja and ko.
