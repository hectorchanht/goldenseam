# Rulings and their guards

One line per Hector ruling: what was ruled, and the test or written rule that fails if it regresses.

- **JadeFall series name first, game name after** (Hector 2026-11-30, commit e58f08e): `JadeFall 系列 — 金縷玉甲 Goldenseam` in title, og:title, twitter:title and manifest name; series name leads the manifest description and README intro. Guard: `tests/series-label.mjs` (also runs first in `cd tests && npm test`).
