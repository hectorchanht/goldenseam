# icon-law.mjs measures during the view animation

Severity: high. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F1).

**Problem:** `tests/icon-law.mjs:75` waits a fixed 400 ms, then `:101` samples the duel while `viewin` (`index.html:235`) may still be sliding. Failed 1 of 4 runs alone and 10 of 12 under load.

**Suggested fix:** Wait for finite animations to finish, as `tests/focus-lock.mjs:66-68` does, before `judge()` and `field()` measure. Do not lower the 70% limit.

**Done when:** 20 runs in a row pass, including 4 at once; a copy with a real layout breach still fails.
