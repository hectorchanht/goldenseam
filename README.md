# Goldenseam

**[繁體中文](README.md) | [English](README.en.md)**

**JadeFall series (玉降系列)** — Goldenseam 是 JadeFall 系列其中一作（系列名在前，遊戲名在後：`JadeFall 系列 — 金縷玉甲 Goldenseam`）。共用 canon、核心怪物／元素、art bible 及 pixel-fx 均置於系列層面，不在此 repo。

此為 https://goldenseam.dawnstudio.app/ 的線上網站檔案，此 repo 即 deploy 來源。

**Pipeline（自 2026-11-30 起，G1）：** Cloudflare Pages 已透過 git 連接此 repo；每次 push 到 `main` 均自動 deploy。推出新 build 的方法：匯出 artifact，將檔案寫入本機 dist mirror，然後以下列指令 push：

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py goldenseam <dist-dir> "<message>"

切勿直接上載（direct upload）此項目（連接 git 的項目會拒絕 pages-deploy-dir.py）。
Baseline commit = 2026-11-30 線上網站的 snapshot，每個 byte 均相同。

**Focus lock 及難度（2026-12-07）：** 決鬥 cockpit 設有共用的 Dawn Focus Lock
（`https://dawnstudio.app/lib/dawn-focus-lock/v1/`，右上角，44px）：進入／重新開始決鬥即上鎖，
決鬥結束或離開決鬥即解鎖，按一下可切換。決鬥教練佔用一個固定的 2 行位置，
只在回合結束時離開，故回合途中不會有任何東西令 cockpit 移位。難度在工作台選擇
（試煉 / 猛獸 / 地獄，存於 `jlyj-diff-v1`）；只有一個表 `DIFFS`，且只由 `newBeast()` 讀取。
地獄 = 獸 HP 230→380、ATK 16→23、部位 HP ×1.4、最低傷害 4→9、勝利戰利品 ×2。

## 圖示規則（canon conv-1771）

每個畫面（工作台、決鬥、修補）只顯示**圖示 + 數字**。文字置於每個標誌旁的 `.sr`（供 screen reader 使用），並
印在詳情之中：ⓘ 解釋目前畫面，長按或右鍵點擊甲片則解釋該甲片。

- 圖形只取自共用的 Dawn Glyph Lib（`dawnstudio.app/lib/dawn-glyph/v1`，`glyph(id, size)`）。欠缺圖形時，先加入
  該 lib，永不在此繪製。若 lib 被封鎖，`glyph()` 會顯示文字並記錄 warning。
- 甲片 = 其元素、以角標顯示的來源獸、以框表示的 tier（金縫玉框 / 虛線石框）。
- 決鬥 canvas 在任何形狀下均填滿 cockpit（`stageGeo()`）；獸的部位直接在獸身上點選。每個畫面均有一條 56px 的 bar。
- `printedHit()` 即攻擊按鈕上及詳情內的數字，亦是一擊在計算暴擊之前的傷害。

## 按鈕（canon conv-676）

單一來源：`index.html` 內的 `.btn` 區塊。`.btn` 為金色主按鈕；加一個顏色（`-jade`、`-dark`、`-veil`、`-ghost`）及一個
尺寸（`-wide`、`-act`、`-square`、`-icon`）。畫面只負責放置按鈕，永不自行繪製樣式。

Pins（Playwright，`cd tests && npm i`）：
- `node buttons.mjs [--url …]` — 每個操作按鈕均套用 `.btn`，且沒有其他地方另行繪製按鈕樣式（無須瀏覽器）
- `node icon-law.mjs [--url …] [--shots dir]` — 在 320x640 下，四種語言均只有標誌及數字，文字留給 screen reader，戰場 >= 70%，詳情有解釋，lib 被封鎖時退回文字
- `node first-visit.mjs [--url …|--file …]` — 首戰前工房只有現成玉甲與金色出戰掣，兩撳出首招；首戰後工具全部返回；五行色、危險紅、主掣金兩兩色差 >= 25（火 = 橙，金 = 銀）
- `node series-label.mjs [--url …]` — title / og / twitter / manifest / README 均以 JadeFall 系列名為先（2026-11-30 裁定；無須瀏覽器）
- `node focus-lock.mjs [--url https://goldenseam.dawnstudio.app/]` — 鎖的切換、回合途中不移位、回合開始即上鎖、地獄的數值
- `node screen-first.mjs [--url …]` — 首個畫面屬於遊戲（⚙ 設定）

## 存檔與新手禮包

甲冑存於 `goldenseam.save`（共用 Dawn Save，另有 `.bak` 及 `.corrupt`）；舊鍵 `jlyj-save-v1` 只讀一次，不改動。新手禮包用共用 Dawn Pack，位於 ⚙，首場決鬥後出現。`tests/save-pack.mjs` 守住：舊進度保留、壞檔有備份、印出等於實發、只可買一次。
