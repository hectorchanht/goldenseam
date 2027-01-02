# A save the game cannot read is overwritten at boot

Severity: high. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F3: w3).

**Problem:** `loadGame()` (`index.html:544-547`) returns false for any version other than 1; `applyLang()` then renders the bench, which saves the default build over it.

**Suggested fix:** Copy the unreadable value to a backup key before the first save, and declare that key in `platform-stores.json`. Must land before any change of the save version.

**Done when:** w3 prints XPASS; move it to `check`.
