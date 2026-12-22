# Goldenseam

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

Pins (Playwright, `cd tests && npm i`):
- `node series-label.mjs [--url …]` — JadeFall series name first in title / og / twitter / manifest / README (ruling 2026-11-30; no browser needed)
- `node focus-lock.mjs [--url https://goldenseam.dawnstudio.app/]` — lock toggle, no mid-round shift, round start locks, 地獄 numbers
- `node screen-first.mjs [--url …]` — first screen belongs to play (⚙ settings)
