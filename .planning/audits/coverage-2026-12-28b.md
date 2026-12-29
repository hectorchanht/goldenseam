# Coverage burn — 2026-12-28, second pass

No product code changed. An earlier pass the same day is on `origin/worktree-coverage-audit-2026-12-28` (`893a387`): publish gate
and details sheet, not merged yet. This pass left those two areas to it.

## Full suite result

`cd tests && npm install && npm test`, Playwright 1.66.1, Chromium.

- **Before:** exit 1. `icon-law.mjs` failed 2 checks, and `npm test` stops at the first failing suite, so the six after it never ran.
  Run one by one, all 11 suites passed; `icon-law` then failed 1 of 3 reruns.
- **After** (merged with local `main`): exit 0, 378 checks pass, 0 fail, 12 known bugs (reported, not failing).

## Changed in tests

- **`campaign.mjs`** (new, wired into `npm test`): every other suite tests one action from a hand-set state. This one plays 24 seeded
  duels on the three tiers through the real buttons (duel, loot, repair, re-thread, reload, next duel) and checks after each action
  that the printed number is what happened, while keeping its own account of the materials. Time is virtual, so load cannot make it flaky.
  Mutation check: 14 of 14 altered copies caught; a copy with k1b fixed reports XPASS.
- **`icon-law.mjs`**: waits for the view's own fade-in instead of trusting a fixed 400 ms. 10 passes in a row at load average 24-36.

## New bug (confirmed by test) — not fixed

| # | Bug | Evidence |
|---|---|---|
| k1b | A double tap on guard costs more armour than a single tap. Each tap queues a beast turn, and the first one uses up the guard, so the second lands in full. | hit of 16: one tap loses 8, two taps lose 26 |

Same cause as k1 (`drift-duel-timers`).

Still open: k1-k4, n1, v1, v2, w1-w4, and x1 (pinned on the unmerged branch only).

## Still untested

- Publish gate and details numbers on `main`, until `893a387` is merged. Both branches edit the `test` line in `tests/package.json`:
  keep both additions.
- Other browsers and real devices. No suite runs in CI (`drift-ci-runs-tests`).
