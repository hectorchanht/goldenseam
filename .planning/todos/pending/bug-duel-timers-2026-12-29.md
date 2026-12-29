# Duel timers have no turn lock and survive a restart

Severity: high. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F3: k1, k2, v2).

**Problem:** Two quick taps give two attacks and two beast turns (k1). Restart lets the old beast turn hit the new duel (k2), and the old result pulls the player to repair (v2). Timers: `index.html:961`, `:976`, `:1121`.

**Suggested fix:** Keep the pending timer ids, cancel them in `startDuel()`, and block actions while a beast turn is pending.

**Done when:** k1, k2 and v2 print XPASS; move them from `knownBug` to `check`.
