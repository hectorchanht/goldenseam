# Swallowed tap after a long press, turn count one too high, missing repair glow

Severity: low. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F3: x1, v1, w4).

**Problem:** x1: `held` (`index.html:1252-1259`) stays set when a long press slides or is cancelled. v1: `endDuel` stores `S.turn+1` after the turn was already counted (`:970`). w4: `renderRepair` rebuilds the buttons after the glow was set.

**Suggested fix:** Clear `held` shortly after the pointer ends; store `S.turn` for a win and check the loss path; repaint the coach after `renderRepair`.

**Done when:** x1, v1 and w4 print XPASS; move them to `check`.
