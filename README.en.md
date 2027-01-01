# Goldenseam

**[繁體中文](README.md) | [English](README.en.md)**

**JadeFall series (玉降系列)** — Goldenseam is one entry in the JadeFall series (series name first, game name after: `JadeFall 系列 — 金縷玉甲 Goldenseam`). Shared canon, core monsters/elements, art bible and pixel-fx live at series level, not in this repo.

Live site files for https://goldenseam.dawnstudio.app/ — this repo is the deploy source.

**Pipeline (since 2026-11-30, G1):** Cloudflare Pages is git-connected to this repo; every push to `main` auto-deploys. To ship a new build: export the artifact, write the files into the local dist mirror, then push with

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py goldenseam <dist-dir> "<message>"

Do NOT direct-upload this project (pages-deploy-dir.py is rejected on git-connected projects).
Baseline commit = byte-identical snapshot of the live site on 2026-11-30.

**Focus lock + difficulty (2026-12-07):** the duel cockpit carries the shared Dawn Focus Lock
(`https://dawnstudio.app/lib/dawn-focus-lock/v1/`, top-right, 44px): entering / restarting a duel locks it,
the duel's end or leaving the duel releases it, one tap toggles. The duel coach keeps one fixed 2-line slot
and only leaves at round end, so nothing moves the cockpit mid-round. Difficulty is chosen on the bench
(試煉 / 猛獸 / 地獄, saved in `jlyj-diff-v1`); one table `DIFFS`, read only by `newBeast()`.
地獄 = beast HP 230→380, ATK 16→23, part HP ×1.4, minimum hit 4→9, win loot ×2.

## Icon law (canon conv-1771)

Every view (bench, duel, repair) shows **icon + number only**. The words sit beside each sign in `.sr` (screen readers) and are
printed in the details: ⓘ explains the view you are on, a long press or right click on a plate explains that plate.

- Shapes come only from the shared Dawn Glyph Lib (`dawnstudio.app/lib/dawn-glyph/v1`, `glyph(id, size)`). A missing shape is added
  to the lib first, never drawn here. If the lib is blocked, `glyph()` shows the word and logs a warning.
- A plate = its element, the beast it came from as corner badge, tier = frame (jade with gold stitches / dashed stone).
- The duel canvas fills the cockpit at any shape (`stageGeo()`); beast parts are tapped on the beast. One 56px bar on every view.
- `printedHit()` is the number on the attack buttons, in the details, and what a blow deals before a critical hit.

## Buttons (canon conv-676)

One source: the `.btn` block in `index.html`. `.btn` is the gold primary; add one colour (`-jade`, `-dark`, `-veil`, `-ghost`) and one
size (`-wide`, `-act`, `-square`, `-icon`). A view places a button, it never paints one.

Pins (Playwright, `cd tests && npm i`):
- `node buttons.mjs [--url …]` — every action button wears `.btn`, and nothing else paints one (no browser needed)
- `node icon-law.mjs [--url …] [--shots dir]` — signs and numbers only in four languages at 320x640, words kept for screen readers, battlefield >= 70%, details explain, blocked lib falls back to words
- `node first-visit.mjs [--url …|--file …]` — before the first duel the bench is a ready-made armour and one gold button, two taps to the first blow; the tools come back after it; the five element colours, danger red and main-button gold stay 25 or more apart (fire = orange, metal = silver)
- `node series-label.mjs [--url …]` — JadeFall series name first in title / og / twitter / manifest / README (ruling 2026-11-30; no browser needed)
- `node focus-lock.mjs [--url https://goldenseam.dawnstudio.app/]` — lock toggle, no mid-round shift, round start locks, 地獄 numbers
- `node screen-first.mjs [--url …]` — first screen belongs to play (⚙ settings)
