# Rulings and their guards

One line per Hector ruling: what was ruled, and the test or written rule that fails if it regresses.

- **JadeFall series name first, game name after** (Hector 2026-11-30, commit e58f08e): `JadeFall 系列 — 金縷玉甲 Goldenseam` in title, og:title, twitter:title and manifest name; series name leads the manifest description and README intro. Guard: `tests/series-label.mjs` (also runs first in `cd tests && npm test`). Proven to fail 2026-12-28: old wording put back in each of the 7 places (3 titles, manifest name and description, both READMEs), one at a time, exits 1 every time; repo and live site pass. Gap: no CI runs it, so it only catches a regression when someone runs it (`.planning/todos/pending/drift-ci-runs-tests.md`).
