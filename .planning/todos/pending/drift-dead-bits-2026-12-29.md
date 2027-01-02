# Dead or stale bits in index.html

Severity: low. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F10).

**Problem:** Unused `youPill` and `SLOT_DEFS.sub`; `has-lock` and `pill` classes with no rule; tester text about paid surfaces the game lacks; 32px redeem buttons; glyph `?v=1.12.0` against 1.13.0; unlinked `logo.png`.

**Suggested fix:** Remove the unused code. Fix the redeem snippet at its shared source. Check who uses `logo.png` before unpublishing it.

**Done when:** Tests pass and each item is gone or has a stated reason.
