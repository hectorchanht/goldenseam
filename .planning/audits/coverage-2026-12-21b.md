# Coverage burn — 2026-12-21, second pass

Follows `coverage-2026-12-21.md` (same day). No product code changed.

## Full suite result

`cd tests && npm install && npm test` — exit 0, 184 checks pass, 0 fail, 12 known bugs (reported, not failing).
Baseline before this pass: exit 0, 163 pass, 8 known bugs.

## Added: `tests/live-state.mjs` (21 checks, wired into `npm test`)

- **(aa) audio** — all 10 sounds schedule valid values; suspended context resumes; play works with no AudioContext.
- **(ab) bench** — tap-to-sew, next empty slot, chain arrows, one-time full-circuit ceremony.
- **(ac) live duel** — tier or language switch, repair and reload in the middle of a duel.
- **(ad) loot** — granted once; extra attacks, tab changes and reload add nothing.
- **(ae) coach glow** — each step glows its own control.
- **(af) effects** — effects layer empties itself; critical HUD threshold at 30%.
- **(ag) static files** — manifest icon sizes; `jlyj-*` storage keys declared in `platform-stores.json`.

Sensitivity check, one mutation per copy: 11 of 12 caught. The survivor (drop `saveGame()` in `beastTurn`) changes nothing
visible, because `renderBench()` at the end of the same function saves too. A copy with w1 fixed reported XPASS, exit 0.

## New bugs (confirmed by test) — not fixed

| # | Bug | Evidence |
|---|---|---|
| w1 | Wrong armour total stays on screen: a second bench change within 0.65 s of the first full-circuit change is overwritten by the ceremony count-up, which writes the old total into the new box | two quick swaps: shows 94, real 145 |
| w2 | Chain drawing disagrees with the total when a slot is empty: `computeArmour` links across the gap, the arrows do not | wood, empty, fire: +10 counted, 0 ▶ drawn |
| w3 | A save the game cannot read is overwritten with the default build at boot (listed as a risk in the first pass, now pinned) | `v:2` save with 999 shard is gone after one load |
| w4 | Repair coach glow is missing when the repair view opens: `renderRepair` rebuilds the buttons after the glow was set | 1 repair button, 0 glowing |

w2 needs a design choice: the core-logic suite pins the current rule that links skip empty slots, so either the arrows or the
rule should change. Fix w3 before any bump of the save version, or every player loses progress.

Still open from earlier passes: k1–k4, n1, v1–v3.

## Still untested

- Zero filled slots → duel never ends (the UI has no way to empty a slot).
- Real audio output and visual look of the effects; other browsers (all suites run Chromium only).
