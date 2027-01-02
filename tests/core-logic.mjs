// Goldenseam 金縷玉甲 — core game-logic pins (coverage burn 2026-12-09).
// The two other suites pin layout / focus lock / settings sheet; nothing pinned the game's numbers or its save.
// This one drives the real index.html in Chromium and calls the page's own globals.
//
//   (a) save / load (goldenseam.save): round trip, reload restore, and every rejection / clamp path in loadGame
//   (b) computeArmour: base + GEN / CTL / SAME / LOOP bonuses, resonance ("printed = computed")
//   (c) repairCost: price table, broken plate needs a hide, empty / full slot costs nothing
//   (d) duel numbers: light / heavy damage incl. resonance, part damage ×1.6, horn break ATK −5,
//       guard halves the beast hit, win / loss loot
//   (e) i18n: every zh key exists in en / ja / ko
//   (k) KNOWN BUGS (from .planning/audits/coverage-2026-12-07.md): each asserts the correct behaviour.
//       Today they print "BUG " and do NOT fail the run; once one is fixed it prints "XPASS" — then move it up.
//       --strict makes known bugs fail the run too.
//
// Usage: node tests/core-logic.mjs [--file other.html] [--url https://…] [--strict]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const strict = argv.includes("--strict");

let url = opt("--url"), server = null;
if (!url) {
  const file = path.resolve(opt("--file") || path.join(here, "..", "index.html"));
  const root = path.dirname(file);
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const f = p === "/" ? file : path.join(root, p);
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

// fresh page, empty storage, default build (wood-j / fire-c / earth-j / metal-c / water-j), deterministic Math.random
const fresh = async () => {
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(200);
  await page.evaluate(() => { Math.random = () => 0.99; }); // no crit (needs < 0.18); beast hits the last filled slot
};
const DEFAULT = ["p-wood-j", "p-fire-c", "p-earth-j", "p-metal-c", "p-water-j"];

try {
  await fresh();

  // ---------- (a) save / load
  const defaults = await page.evaluate(() => ({ slots: S.slots.slice(), hp: { ...S.hp }, mats: { ...S.mats } }));
  check("(a) no save → default build, full hp", JSON.stringify(defaults.slots) === JSON.stringify(DEFAULT) && defaults.hp[0] === 36 && defaults.hp[2] === 42, JSON.stringify(defaults));

  const rt = await page.evaluate(() => {
    S.slots = ["p-earth-j", null, "p-metal-c", "p-water-c", "p-fire-j"]; S.hp = { 0: 7, 2: 24, 3: 0, 4: 38 };
    S.mats = { shard: 3, thread: 11, hide: 0 }; S.selected = 1; S.lastResult = { win: false, turns: 4, loot: { shard: 2, thread: 0, hide: 0 } };
    saveGame();
    S.slots = [null, null, null, null, null]; S.hp = {}; S.mats = { shard: 0, thread: 0, hide: 0 }; S.selected = 0; S.lastResult = null;
    const ok = loadGame();
    return { ok, slots: S.slots, hp: S.hp, mats: S.mats, sel: S.selected, lr: S.lastResult };
  });
  check("(a) saveGame → loadGame round trip keeps slots / hp / mats / selected / lastResult",
    rt.ok && JSON.stringify(rt.slots) === '["p-earth-j",null,"p-metal-c","p-water-c","p-fire-j"]' && rt.hp[0] === 7 && rt.hp[2] === 24 && rt.hp[3] === 0 && rt.hp[4] === 38 && rt.hp[1] === undefined &&
    rt.mats.shard === 3 && rt.mats.thread === 11 && rt.mats.hide === 0 && rt.sel === 1 && rt.lr && rt.lr.win === false && rt.lr.turns === 4 && rt.lr.loot.shard === 2, JSON.stringify(rt));

  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => ({ slots: S.slots, hp: S.hp, mats: S.mats }));
  check("(a) a page reload restores the saved game (not the default build)", after.slots[0] === "p-earth-j" && after.slots[1] === null && after.hp[3] === 0 && after.mats.thread === 11, JSON.stringify(after));

  const rejects = await page.evaluate(() => {
    const K = "goldenseam.save", good = localStorage.getItem(K), out = {}; localStorage.removeItem(K + ".bak");
    const tryRaw = (name, raw) => {
      S.slots = ["X", "X", "X", "X", "X"]; S.mats = { shard: 99, thread: 99, hide: 99 };
      localStorage.setItem(K, raw); const ok = loadGame();
      out[name] = { ok, untouched: S.slots[0] === "X" && S.mats.shard === 99 };
    };
    const g = JSON.parse(good).data, wrap = (data) => JSON.stringify({ v: 1, data });
    tryRaw("corruptJson", "{not json");
    tryRaw("fourSlots", wrap({ ...g, slots: g.slots.slice(0, 4) }));
    tryRaw("noMats", wrap({ ...g, mats: undefined }));
    tryRaw("nanMats", wrap({ ...g, mats: { shard: "x", thread: 1, hide: 1 } }));
    localStorage.removeItem(K); S.slots = ["X", "X", "X", "X", "X"];
    out.missing = { ok: loadGame(), untouched: S.slots[0] === "X" };
    localStorage.setItem(K, good);
    return out;
  });
  for (const [k, v] of Object.entries(rejects)) check(`(a) loadGame rejects ${k} and leaves state alone`, v.ok === false && v.untouched, JSON.stringify(v));

  const clamp = await page.evaluate(() => {
    localStorage.setItem("goldenseam.save", JSON.stringify({ v: 1, data: { slots: ["p-wood-j", "nope", "p-earth-c", null, "p-fire-j"],
      mats: { shard: -5, thread: "7", hide: 2 }, hp: { 0: 999, 1: 10, 2: -3, "4": "12" }, selected: 9, lastResult: { win: 1, turns: "x", loot: {} } } }));
    const ok = loadGame();
    return { ok, slots: S.slots, hp: S.hp, mats: S.mats, sel: S.selected, lr: S.lastResult };
  });
  check("(a) loadGame drops unknown plate ids to empty slots", clamp.ok && clamp.slots[1] === null && clamp.slots[0] === "p-wood-j", JSON.stringify(clamp.slots));
  check("(a) loadGame clamps hp into [0, def×2] (999→36, −3→0, empty slot→0)", clamp.hp[0] === 36 && clamp.hp[2] === 0 && clamp.hp[1] === 0 && clamp.hp[4] === 12, JSON.stringify(clamp.hp));
  check("(a) loadGame clamps negative mats to 0 and parses numeric strings", clamp.mats.shard === 0 && clamp.mats.thread === 7 && clamp.mats.hide === 2, JSON.stringify(clamp.mats));
  check("(a) loadGame resets an out-of-range selected slot to 0", clamp.sel === 0, String(clamp.sel));
  check("(a) loadGame sanitises lastResult (turns→1, missing loot→0)", clamp.lr && clamp.lr.win === true && clamp.lr.turns === 1 && clamp.lr.loot.shard === 0, JSON.stringify(clamp.lr));

  await fresh();

  // ---------- (b) computeArmour
  const arm = await page.evaluate((DEFAULT) => {
    const run = (slots) => { S.slots = slots; return computeArmour(); };
    return {
      loop: run(DEFAULT),
      ctl: run(["p-wood-j", "p-earth-j", null, null, null]),
      same: run(["p-wood-j", "p-wood-c", null, null, null]),
      gap: run(["p-wood-j", null, "p-fire-j", null, null]),
      empty: run([null, null, null, null, null]),
      chain4: run(["p-wood-j", "p-fire-j", "p-earth-j", "p-metal-j", null]),
    };
  }, DEFAULT);
  check("(b) default 5-plate generating loop: base 80 + 4×GEN 10 + LOOP 25 = 145, resonance 8",
    arm.loop.base === 80 && arm.loop.gens === 4 && arm.loop.loop === 1 && arm.loop.total === 145 && arm.loop.resonance === 8, JSON.stringify(arm.loop));
  check("(b) controlling pair (wood→earth) costs 6: 39 → 33", arm.ctl.ctls === 1 && arm.ctl.total === 33 && arm.ctl.resonance === 0, JSON.stringify(arm.ctl));
  check("(b) same element pair adds 3: 28 → 31", arm.same.sames === 1 && arm.same.total === 31, JSON.stringify(arm.same));
  check("(b) adjacency follows filled order, skipping empty slots (wood _ fire still generates)", arm.gap.gens === 1 && arm.gap.total === 47, JSON.stringify(arm.gap));
  check("(b) 4-plate chain gets no LOOP bonus", arm.chain4.gens === 3 && arm.chain4.loop === 0 && arm.chain4.total === 108 && arm.chain4.resonance === 4, JSON.stringify(arm.chain4));
  check("(b) empty build is 0, never negative", arm.empty.total === 0 && arm.empty.resonance === 0 && arm.empty.filled === 0, JSON.stringify(arm.empty));
  const printed = await page.evaluate((DEFAULT) => { S.slots = DEFAULT.slice(); renderBench(); return { c: computeArmour().total, txt: document.getElementById("view-bench").textContent }; }, DEFAULT);
  check("(b) printed = computed: the bench shows the computed total", printed.txt.includes(String(printed.c)), String(printed.c));

  // ---------- (c) repairCost
  const rc = await page.evaluate((DEFAULT) => {
    S.slots = DEFAULT.slice(); S.slots[1] = null; // slot 0 wood-j max 36
    const at = (hp) => { S.hp[0] = hp; return repairCost(0); };
    return { full: at(36), m1: at(35), m10: at(26), m11: at(25), zero: at(0), nullHp: at(null), empty: repairCost(1) };
  }, DEFAULT);
  check("(c) full plate / untouched (null) hp → no repair", rc.full === null && rc.nullHp === null, JSON.stringify([rc.full, rc.nullHp]));
  check("(c) empty slot → no repair", rc.empty === null);
  check("(c) 1 missing → 1 shard + 1 thread", rc.m1 && rc.m1.shard === 1 && rc.m1.thread === 1 && rc.m1.hide === 0, JSON.stringify(rc.m1));
  check("(c) 10 missing → 1 each, 11 missing → 2 each (ceil per 10)", rc.m10.shard === 1 && rc.m11.shard === 2 && rc.m11.thread === 2, JSON.stringify([rc.m10, rc.m11]));
  check("(c) broken plate (0 hp): ceil(36/10)=4 each + 1 hide", rc.zero.shard === 4 && rc.zero.thread === 4 && rc.zero.hide === 1 && rc.zero.missing === 36, JSON.stringify(rc.zero));

  // ---------- (d) duel numbers (normal tier, default build → resonance 8)
  await fresh();
  const light = await page.evaluate(() => {
    startDuel(); Math.random = () => 0.99; S.targetPart = 1;
    const B = S.beast, hp0 = B.hp, p0 = B.parts[1].hp;
    playerAttack("light");
    return { dmg: hp0 - B.hp, part: p0 - B.parts[1].hp, turn: S.turn };
  });
  check("(d) light = 14 + resonance 8 = 22; part damage round(22×1.6) = 35", light.dmg === 22 && light.part === 35 && light.turn === 1, JSON.stringify(light));
  await page.waitForTimeout(800); // let the queued beast turn land
  const heavy = await page.evaluate(() => {
    startDuel(); Math.random = () => 0.99; S.targetPart = 0;
    const B = S.beast, hp0 = B.hp, atk0 = B.atk;
    playerAttack("heavy"); // 34 → part 54 ≥ horn 42 → breaks
    return { dmg: hp0 - B.hp, horn: B.parts[0], atk0, atk: B.atk, cd: S.heavyCd };
  });
  check("(d) heavy = 26 + 8 = 34 and sets the heavy cooldown", heavy.dmg === 34 && heavy.cd === 1, JSON.stringify(heavy));
  check("(d) breaking the horn drops beast ATK by 5 (16 → 11)", heavy.horn.broken && heavy.horn.hp === 0 && heavy.atk0 === 16 && heavy.atk === 11, JSON.stringify(heavy));
  await page.waitForTimeout(800);

  const guard = await page.evaluate(() => {
    startDuel(); Math.random = () => 0.99;
    const B = S.beast; B.intentDmg = 15; const slot = 4; S.hp[slot] = slotMaxHp(slot); const hp0 = S.hp[slot];
    S.guarding = true; beastTurn();
    const guarded = hp0 - S.hp[slot];
    const hp1 = S.hp[slot]; B.intentDmg = 15; beastTurn();
    return { guarded, open: hp1 - S.hp[slot], guardCleared: S.guarding === false };
  });
  check("(d) guard halves the next beast hit (15 → ceil 7.5 = 8) and is spent after one hit", guard.guarded === 8 && guard.open === 15 && guard.guardCleared, JSON.stringify(guard));

  const loot = await page.evaluate(() => {
    startDuel(); const m0 = { ...S.mats }; endDuel(true); const win = S.lastResult.loot, m1 = { ...S.mats };
    startDuel(); endDuel(false); const lose = S.lastResult.loot;
    return { win, lose, added: m1.shard - m0.shard, saved: JSON.parse(localStorage.getItem("goldenseam.save")).data.mats.shard === S.mats.shard };
  });
  check("(d) normal win loot 6 shard / 3 thread / 3 hide, added to mats", loot.win.shard === 6 && loot.win.thread === 3 && loot.win.hide === 3 && loot.added === 6, JSON.stringify(loot));
  check("(d) loss consolation 2 shard only, and the result is saved", loot.lose.shard === 2 && loot.lose.thread === 0 && loot.lose.hide === 0 && loot.saved, JSON.stringify(loot));

  // ---------- (e) i18n completeness
  const i18n = await page.evaluate(() => { const z = Object.keys(T.zh), out = {}; for (const l of ["en", "ja", "ko"]) out[l] = z.filter((k) => T[l][k] == null); return out; });
  for (const l of ["en", "ja", "ko"]) check(`(e) every zh UI key has a ${l} string`, i18n[l].length === 0, i18n[l].join(","));

  // ---------- (k) known bugs — assert the correct behaviour
  await fresh();
  const dbl = await page.evaluate(async () => {
    startDuel(); Math.random = () => 0.99;
    let turns = 0; const orig = beastTurn; window.beastTurn = function () { turns++; return orig.apply(this, arguments); };
    const hp0 = S.beast.hp;
    document.getElementById("atkLight").click(); document.getElementById("atkLight").click();
    await new Promise((r) => setTimeout(r, 900));
    window.beastTurn = orig;
    return { playerHits: Math.round((hp0 - S.beast.hp) / 22), beastTurns: turns };
  });
  knownBug("(k1) two taps inside the beast's 700 ms delay = one player attack + one beast turn", dbl.playerHits === 1 && dbl.beastTurns === 1, JSON.stringify(dbl));

  await fresh();
  const leak = await page.evaluate(async () => {
    startDuel(); Math.random = () => 0.99;
    playerAttack("light");
    startDuel(); // restart while the beast turn is still queued
    const yt0 = youTotalHp().cur;
    await new Promise((r) => setTimeout(r, 900));
    return { before: yt0, after: youTotalHp().cur, newDuelTurn: S.turn };
  });
  knownBug("(k2) restart cancels the old duel's queued beast turn (new duel untouched before your first move)", leak.after === leak.before, JSON.stringify(leak));

  await fresh();
  const sew = await page.evaluate(() => {
    switchView("bench"); S.hp[0] = 0; S.selected = 0; renderBench();
    const m0 = JSON.stringify(S.mats);
    const btn = [...document.querySelectorAll("#plates button")].find((b) => b.textContent.includes(pname(plateById(S.slots[0]))));
    btn.click();
    return { hp: S.hp[0], max: slotMaxHp(0), matsSame: JSON.stringify(S.mats) === m0 };
  });
  knownBug("(k3) re-sewing the same plate onto a broken slot does not heal it for free", !(sew.hp === sew.max && sew.matsSame), JSON.stringify(sew));

  await fresh();
  const farm = await page.evaluate(() => {
    for (let i = 0; i < 5; i++) S.hp[i] = 0;
    const m0 = S.mats.shard; startDuel(); Math.random = () => 0.99;
    const canFight = !S.duelOver && youTotalHp().cur <= 0;
    S.beast.intentDmg = 1; beastTurn(); // the first beast hit on a fully broken build
    return { canFight, lost: S.duelOver && S.lastResult && !S.lastResult.win, gained: S.mats.shard - m0 };
  });
  knownBug("(k4) a fully broken build cannot start a duel and farm the 2-shard loss loot", !(farm.canFight && farm.lost && farm.gained > 0), JSON.stringify(farm));

  check("no page errors", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close();
  if (server) server.close();
}

console.log(`\n${fails.length ? "core-logic FAIL: " + fails.length : "core-logic ok"}${bugs.length ? ` (known bugs still open: ${bugs.length})` : ""}`);
process.exit(fails.length || (strict && bugs.length) ? 1 : 0);
