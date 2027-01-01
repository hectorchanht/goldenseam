// Goldenseam 金縷玉甲 — duel-flow / repair-flow / bench pins (coverage burn 2026-12-14).
// core-logic.mjs pins the pure numbers (save/load, computeArmour, repairCost, base damage). Untested until today:
//
//   (f) the repair BUTTON: pays exactly repairCost, restores full hp, saves; unaffordable rows are disabled;
//       a broken plate cannot be repaired without a hide; "all good" when nothing is damaged
//   (g) planIntent: a broken horn / claw removes its move from the beast's pool; intent damage is floored per tier
//   (h) part breaks: claw −4 ATK (floored at 6), spine break makes every hit ×1.3, a broken part takes no part damage
//   (i) beastTurn: guard halves (ceil) and clears itself, the hit lands on a filled slot, last plate to 0 = loss
//   (j) bench: Duel button needs 3 plates, ▲▼ swap moves plate + hp and persists, difficulty persists / rejects junk
//   (k) tf() replaces every placeholder occurrence
//   (l) 404.html: noindex, links home
//   (n) KNOWN BUGS found today — print "BUG ", do not fail the run (--strict makes them fail), "XPASS" once fixed.
//
// Usage: node tests/duel-flow.mjs [--file other.html] [--url https://…] [--strict]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const strict = argv.includes("--strict");

const rootFile = path.resolve(opt("--file") || path.join(here, "..", "index.html"));
let url = opt("--url"), server = null;
if (!url) {
  const root = path.dirname(rootFile);
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const f = p === "/" ? rootFile : path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}

const fails = [], bugs = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };
const knownBug = (name, ok, detail = "") => { console.log(`${ok ? "XPASS" : "BUG "} ${name}${detail ? " — " + detail : ""}`); if (!ok) bugs.push(name); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)/, (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

const fresh = async () => {
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(200);
  // past the first duel, so the bench tools are out (the first visit itself is first-visit.mjs)
  await page.evaluate(() => { Math.random = () => 0.99; S.lastResult = { win: true, turns: 1, loot: { shard: 0, thread: 0, hide: 0 } }; renderBench(); __coachUpdate(); });
};
const DEFAULT = ["p-wood-j", "p-fire-c", "p-earth-j", "p-metal-c", "p-water-j"];

try {
  await fresh();

  // ---------- (f) repair button
  await page.evaluate(() => {
    S.slots = ["p-wood-j", "p-fire-c", "p-earth-j", "p-metal-c", "p-water-j"];
    S.hp = { 0: 15, 1: 22, 2: 42, 3: 24, 4: 36 }; // wood 21 missing → 3 units, others full
    S.mats = { shard: 5, thread: 5, hide: 0 }; S.lastResult = null; saveGame(); switchView("repair");
  });
  const rows1 = await page.evaluate(() => [...document.querySelectorAll("#repairList .repairrow")].map((r) => ({ txt: r.textContent, dis: r.querySelector("button").disabled })));
  check("(f) only the damaged slot gets a repair row", rows1.length === 1, JSON.stringify(rows1));
  await page.click("#repairList .repairrow button");
  const paid = await page.evaluate(() => ({ hp: S.hp[0], mats: { ...S.mats }, saved: JSON.parse(localStorage.getItem("jlyj-save-v1")), allGood: document.getElementById("repairList").textContent, want: t("allGood") }));
  check("(f) repair pays exactly ceil(21/10)=3 shard + 3 thread, restores hp 15→36", paid.hp === 36 && paid.mats.shard === 2 && paid.mats.thread === 2 && paid.mats.hide === 0, JSON.stringify(paid.mats));
  check("(f) repair is saved (hp 36, mats 2/2 in jlyj-save-v1)", paid.saved.hp[0] === 36 && paid.saved.mats.shard === 2 && paid.saved.mats.thread === 2, JSON.stringify(paid.saved.hp));
  check("(f) nothing damaged → the list shows the all-good line, no buttons", paid.allGood.trim() === paid.want, paid.allGood.slice(0, 40));
  const noBtn = await page.evaluate(() => document.querySelectorAll("#repairList button").length);
  check("(f) no repair buttons once everything is whole", noBtn === 0, String(noBtn));

  const poor = await page.evaluate(() => {
    S.hp[2] = 0; S.mats = { shard: 9, thread: 9, hide: 0 }; renderRepair(); // broken earth jade: 42 missing → 5/5/1 hide
    const b = document.querySelector("#repairList .repairrow button");
    const out = { dis: b.disabled, label: b.textContent, notEnough: t("notEnough") };
    S.mats.hide = 1; renderRepair(); out.disWithHide = document.querySelector("#repairList .repairrow button").disabled;
    return out;
  });
  check("(f) broken plate with no hide: repair disabled and labelled not-enough", poor.dis && poor.label.startsWith(poor.notEnough), JSON.stringify(poor));
  check("(f) one hide makes the broken plate repairable", poor.disWithHide === false, JSON.stringify(poor));
  await page.click("#repairList .repairrow button");
  const paid2 = await page.evaluate(() => ({ hp: S.hp[2], mats: { ...S.mats } }));
  check("(f) broken repair costs 5 shard + 5 thread + 1 hide, hp 0→42", paid2.hp === 42 && paid2.mats.shard === 4 && paid2.mats.thread === 4 && paid2.mats.hide === 0, JSON.stringify(paid2));

  // ---------- (g) planIntent
  const intents = await page.evaluate(() => {
    const pool = (hornBroken, clawBroken) => {
      S.beast = newBeast(); S.beast.parts[0].broken = hornBroken; S.beast.parts[2].broken = clawBroken;
      const seen = new Set(); for (let i = 0; i < 40; i++) { Math.random = () => i / 40; planIntent(); seen.add(S.beast.intent.jp); }
      Math.random = () => 0.99; return [...seen].sort();
    };
    const floor = () => { S.beast = newBeast(); S.beast.atk = 1; Math.random = () => 0.5; planIntent(); /* index 2 = ヒッカキ −3 */
      const r = { jp: S.beast.intent.jp, dmg: S.beast.intentDmg, floor: S.beast.floor }; Math.random = () => 0.99; return r; };
    setDiff("normal"); const fN = floor(); setDiff("hell"); const fH = floor(); setDiff("normal");
    return { all: pool(false, false), noHorn: pool(true, false), noClaw: pool(false, true), none: pool(true, true), fN, fH };
  });
  check("(g) intact beast can use all 4 moves", intents.all.length === 4, JSON.stringify(intents.all));
  check("(g) broken horn removes ツノ from the pool", !intents.noHorn.includes("ツノ") && intents.noHorn.length === 3, JSON.stringify(intents.noHorn));
  check("(g) broken claw removes ヒッカキ from the pool", !intents.noClaw.includes("ヒッカキ") && intents.noClaw.length === 3, JSON.stringify(intents.noClaw));
  check("(g) both broken leaves カミツキ + タックル", JSON.stringify(intents.none) === JSON.stringify(["カミツキ", "タックル"].sort()), JSON.stringify(intents.none));
  check("(g) intent damage floored per tier (試煉 4, 地獄 9) when ATK+move < floor", intents.fN.dmg === 4 && intents.fH.dmg === 9, JSON.stringify([intents.fN, intents.fH]));

  // ---------- (h) part breaks
  await fresh();
  const parts = await page.evaluate(() => {
    startDuel(); const B = S.beast;
    // claw break: ATK 16 → 12
    S.targetPart = 2; B.parts[2].hp = 1; playerAttack("light"); S.duelOver = true;
    const claw = { atk: B.atk, broken: B.parts[2].broken };
    // claw floor: ATK 8 − 4 → 6 (not 4)
    S.duelOver = false; B.atk = 8; B.parts[2].broken = false; B.parts[2].hp = 1; playerAttack("light"); S.duelOver = true;
    const clawFloor = B.atk;
    // broken part takes no part damage, but the beast body still does
    S.duelOver = false; const php = B.parts[2].hp, bhp = B.hp; playerAttack("light"); S.duelOver = true;
    const noPart = { partHp: B.parts[2].hp, partBefore: php, bodyDmg: bhp - B.hp };
    // spine broken → ×1.3 (light 14 + resonance 8 = 22 → 29)
    S.duelOver = false; B.parts[1].broken = true; S.targetPart = 0; const h0 = B.hp; playerAttack("light"); S.duelOver = true;
    return { claw, clawFloor, noPart, spine: h0 - B.hp };
  });
  await page.waitForTimeout(900); // let the queued beastTurn timers fire harmlessly (duelOver)
  check("(h) breaking the claw drops beast ATK 16 → 12", parts.claw.broken && parts.claw.atk === 12, JSON.stringify(parts.claw));
  check("(h) claw break never drops ATK below 6", parts.clawFloor === 6, String(parts.clawFloor));
  check("(h) a broken part takes no more part damage; the hit still lands on the beast (22)", parts.noPart.partHp === parts.noPart.partBefore && parts.noPart.bodyDmg === 22, JSON.stringify(parts.noPart));
  check("(h) broken spine: every hit ×1.3 (light 22 → 29)", parts.spine === 29, String(parts.spine));

  // ---------- (i) beastTurn
  await fresh();
  const bt = await page.evaluate(() => {
    startDuel(); const B = S.beast; B.intentDmg = 15; B.intent = MOVES[3];
    S.guarding = true; const before = S.hp[4]; beastTurn(); // random 0.99 → last filled slot (4, water jade 36)
    const guarded = { lost: before - S.hp[4], guardingAfter: S.guarding };
    B.intentDmg = 15; B.intent = MOVES[3]; const b2 = S.hp[4]; beastTurn();
    const open = b2 - S.hp[4];
    return { guarded, open };
  });
  check("(i) guard takes ceil(15×0.5)=8 off the struck plate, then guard ends", bt.guarded.lost === 8 && bt.guarded.guardingAfter === false, JSON.stringify(bt.guarded));
  check("(i) unguarded hit takes the full 15", bt.open === 15, String(bt.open));
  const loss = await page.evaluate(() => {
    const m0 = S.mats.shard; S.hp = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 3 }; S.beast.intentDmg = 10; S.beast.intent = MOVES[0]; beastTurn();
    return { over: S.duelOver, win: S.lastResult && S.lastResult.win, gained: S.mats.shard - m0, hp4: S.hp[4] };
  });
  check("(i) the last plate breaking ends the duel as a loss (+2 shard)", loss.over && loss.win === false && loss.gained === 2 && loss.hp4 === 0, JSON.stringify(loss));
  const overTurn = await page.evaluate(() => { const h = JSON.stringify(S.hp); beastTurn(); return h === JSON.stringify(S.hp); });
  check("(i) beastTurn after the duel is over does nothing", overTurn);
  await page.waitForTimeout(1500); // endDuel switches to the repair view after 1.3 s
  const view = await page.evaluate(() => document.querySelector(".view.active").id);
  check("(i) a loss moves to the repair view", view === "view-repair", view);

  // ---------- (j) bench
  await fresh();
  const gate = await page.evaluate(() => {
    switchView("bench"); const b = () => document.getElementById("toDuelBtn");
    S.slots = ["p-wood-j", "p-fire-j", null, null, null]; renderBench(); const two = { dis: b().disabled, txt: b().textContent };
    S.slots = ["p-wood-j", "p-fire-j", "p-earth-j", null, null]; renderBench(); const three = { dis: b().disabled };
    return { two, three };
  });
  check("(j) Duel button disabled with 2 plates, enabled at 3", gate.two.dis && gate.three.dis === false, JSON.stringify(gate));
  await fresh();
  await page.evaluate(() => { S.hp[0] = 5; switchView("bench"); });
  await page.click('[data-move="1"][data-idx="0"]');
  const swap = await page.evaluate(() => ({ slots: S.slots.slice(0, 2), hp: [S.hp[0], S.hp[1]], sel: S.selected, saved: JSON.parse(localStorage.getItem("jlyj-save-v1")) }));
  check("(j) ▼ swaps plate AND its hp with the slot below, selection follows", swap.slots[0] === "p-fire-c" && swap.slots[1] === "p-wood-j" && swap.hp[0] === 22 && swap.hp[1] === 5 && swap.sel === 1, JSON.stringify(swap));
  check("(j) the swap is saved", swap.saved.slots[1] === "p-wood-j" && swap.saved.hp[1] === 5, JSON.stringify(swap.saved.slots));
  const edge = await page.evaluate(() => { const s = S.slots.join(); document.querySelector('[data-move="-1"][data-idx="0"]').click(); return s === S.slots.join(); });
  check("(j) ▲ on the top slot does nothing", edge);
  const dp = await page.evaluate(() => { setDiff("bogus"); const a = DIFF; setDiff("hard"); return { a, key: localStorage.getItem("jlyj-diff-v1") }; });
  check("(j) setDiff ignores an unknown tier, saves a real one", dp.a === "normal" && dp.key === "hard", JSON.stringify(dp));
  await page.reload({ waitUntil: "load" });
  const dp2 = await page.evaluate(() => { const d = DIFF; localStorage.setItem("jlyj-diff-v1", "junk"); return d; });
  check("(j) difficulty survives a reload", dp2 === "hard", dp2);
  await page.reload({ waitUntil: "load" });
  const dp3 = await page.evaluate(() => DIFF);
  check("(j) a junk saved difficulty falls back to 試煉 (normal)", dp3 === "normal", dp3);

  // ---------- (k) tf
  const tfHit = await page.evaluate(() => tf("logHit", { m: "MM", s: "SS", d: 7 }));
  check("(k) tf fills every placeholder in logHit", tfHit === "窮奇 MM 打中「SS」−7 耐久", tfHit);
  const tfRepeat = await page.evaluate(() => { T.zh.__probe = "{d}+{d}={x}"; try { return tf("__probe", { d: 2 }); } finally { delete T.zh.__probe; } });
  check("(k) tf replaces a repeated placeholder everywhere and leaves unknown ones", tfRepeat === "2+2={x}", tfRepeat);

  // ---------- (l) 404.html
  const f404 = path.join(path.dirname(rootFile), "404.html");
  if (fs.existsSync(f404)) {
    const html = fs.readFileSync(f404, "utf8");
    check("(l) 404.html is noindex and links back home", /<meta name="robots" content="noindex">/.test(html) && /href="\/"/.test(html));
  } else check("(l) 404.html exists next to index.html", false, f404);

  // ---------- (n) KNOWN BUGS found 2026-12-14
  await fresh();
  // n1: placed plates are blocked only by CSS pointer-events:none; the <button> is still focusable, so keyboard
  //     Enter sews the same plate into a second slot (one plate, two slots).
  await page.evaluate(() => { switchView("bench"); S.slots[1] = null; S.selected = 1; renderBench(); if (window.__showPanel) window.__showPanel("plates"); });
  // guard against a false XPASS: the keyboard path must work for a free plate first
  const free = await page.$("#plates .plate:not(.placed)");
  await free.focus(); await page.keyboard.press("Enter");
  const kbOk = await page.evaluate(() => S.slots[1] !== null);
  check("(n1 pre) keyboard Enter on a free plate sews it (the path the bug uses is live)", kbOk);
  await page.evaluate(() => { S.slots[1] = null; S.selected = 1; renderBench(); if (window.__showPanel) window.__showPanel("plates"); });
  const placed = await page.$$("#plates .plate.placed");
  if (placed.length) {
    await placed[0].focus();
    await page.keyboard.press("Enter");
    const d = await page.evaluate(() => { const ids = S.slots.filter(Boolean); return { slots: S.slots, dupes: ids.length - new Set(ids).size }; });
    knownBug("(n1) a placed plate cannot be sewn into a second slot (keyboard Enter on a .placed plate)", d.dupes === 0, JSON.stringify(d));
  } else check("(n1) placed plates exist on the bench", false);

  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} catch (e) {
  check("suite ran without throwing", false, String(e && e.stack || e));
} finally {
  await browser.close();
  if (server) server.close();
}

if (bugs.length) console.log(`\nknown bugs still open: ${bugs.length}`);
if (fails.length || (strict && bugs.length)) { console.log(`\nduel-flow FAIL (${fails.length} fail${strict ? `, ${bugs.length} known bug` : ""})`); process.exit(1); }
console.log(`\nduel-flow ok${bugs.length ? ` (known bugs still open: ${bugs.length})` : ""}`);
