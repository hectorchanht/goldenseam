// Goldenseam 金縷玉甲 — whole-campaign pins (coverage burn 2026-12-28, second pass).
// The other suites test one action at a time from a hand-set state. This one plays: seeded random campaigns through the
// real buttons (duel → loot → repair → re-thread → reload → next duel), checking after EVERY action that what the screen
// printed is what happened. It keeps its own account of the materials, so a leak anywhere in the loop shows.
//
//   (ca) attack = printed (or ×1.5 on a logged crit); part damage ×1.6; materials never move during a duel
//   (cb) the beast strikes once, one plate, for the printed amount (halved figure when guarding), never below 0
//   (cc) every duel ends, pays exactly the tier's loot, and the save equals the live state
//   (cd) repair takes exactly the price printed on the row; ▲▼ and reload change neither plates, hp nor materials
//   (ce) no dead end: everything broken + no materials → spare plates still get the player into a fair fight
//   (cf) KNOWN BUGS - print "BUG ", do not fail the run (--strict makes them fail), "XPASS" once fixed.
//
// Time is virtual (Playwright clock), so no check depends on how busy the machine is. Shared Dawn libs are blocked.
// Usage: node tests/campaign.mjs [--file other.html] [--url https://…] [--strict]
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
  server = http.createServer((req, res) => {
    if (new URL(req.url, "http://x").pathname !== "/") { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}

const fails = [], bugs = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };
const knownBug = (name, ok, detail = "") => { console.log(`${ok ? "XPASS" : "BUG "} ${name}${detail ? " — " + detail : ""}`); if (!ok) bugs.push(name); };

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const LOOT = { normal: [6, 3, 3], hard: [9, 5, 5], hell: [12, 6, 6] }, LOSS = [2, 0, 0], KEYS = ["shard", "thread", "hide"];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const browser = await chromium.launch();
const errors = [];
async function open(seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)|dawnstudio\.app\/lib\//, (r) => r.abort());
  // the page's own dice, seeded: a failure replays exactly
  await ctx.addInitScript(`{ const rng = ${rng}; Math.random = rng(${seed}); }`);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.install();
  await page.goto(url, { waitUntil: "load" });
  await page.clock.runFor(200);
  return page;
}
// What the player sees and what the game holds, read together.
const look = (page) => page.evaluate(() => {
  const n = (id) => parseInt(document.getElementById(id).textContent, 10), B = S.beast;
  const sign = [...document.querySelectorAll("#intent > .n")].map((e) => +(e.textContent.match(/\d+/) || [NaN])[0]); // a glyph may sit before the number
  const saved = JSON.parse(localStorage.getItem("jlyj-save-v1"));
  return { slots: S.slots.slice(), hp: [0, 1, 2, 3, 4].map((i) => (S.hp[i] == null ? slotMaxHp(i) : S.hp[i])), max: [0, 1, 2, 3, 4].map(slotMaxHp), mats: ["shard", "thread", "hide"].map((k) => S.mats[k]),
    beast: B && B.hp, tier: B && B.tier, part: B && B.parts[S.targetPart].hp, over: S.duelOver, win: S.lastResult && S.lastResult.win,
    light: n("atkLightSub"), heavy: n("atkHeavySub"), heavyOff: document.getElementById("atkHeavy").disabled, strike: sign[sign.length - 1],
    crits: document.querySelectorAll("#log .jp").length, log: [...document.querySelectorAll("#log > div")].map((d) => d.textContent), critWord: t("logCrit"),
    saved: saved && { slots: saved.slots, hp: [0, 1, 2, 3, 4].map((i) => saved.hp[i] ?? 0), mats: ["shard", "thread", "hide"].map((k) => saved.mats[k]) } };
});
const click = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);

const seen = { duels: 0, wins: 0, losses: 0, crits: 0, guards: 0, heavies: 0, strikes: 0, repairs: 0, breaks: 0 };
const bad = { ca: [], cb: [], cc: [], cd: [] };

async function campaign(tier, seed) {
  const page = await open(seed), dice = rng(seed * 7919), at = (d) => `${tier}/${seed}/duel ${d}`;
  let mats = (await look(page)).mats; // from here on the test does its own sums
  await click(page, `#diffseg [data-diff="${tier}"]`);

  for (let duel = 1; duel <= 4; duel++) {
    const say = (k, m) => bad[k].push(`${at(duel)}: ${m}`);
    await click(page, "#toDuelBtn");
    seen.duels++;
    let s = await look(page), turns = 0;
    if (s.tier !== tier) say("cc", `fights ${s.tier}`);
    while (!s.over && turns++ < 80) {
      if (dice() < 0.4) { await click(page, `.partchip[data-part="${Math.floor(dice() * 3)}"]`); s = await look(page); }
      const act = dice() < 0.25 ? "Guard" : s.heavyOff ? "Light" : "Heavy";
      await click(page, `#atk${act}`);
      const a = await look(page), dealt = s.beast - a.beast, printed = act === "Heavy" ? s.heavy : s.light;
      if (act === "Guard") {
        seen.guards++;
        if (dealt) say("ca", `guard dealt ${dealt}`);
        if (a.strike !== Math.ceil(s.strike / 2)) say("cb", `guard prints ${a.strike}, beast plans ${s.strike}`);
      } else {
        const crit = a.log.slice(s.log.length).some((l) => l.includes(a.critWord));
        if (crit) seen.crits++;
        if (act === "Heavy") seen.heavies++;
        const want = crit ? Math.round(printed * 1.5) : printed, p = Math.round(printed * 1.6), partWant = Math.min(s.part, s.part ? (crit ? Math.round(p * 1.5) : p) : 0);
        if (dealt !== want) say("ca", `${act} printed ${printed}${crit ? " crit" : ""}, dealt ${dealt}`);
        if (s.part - a.part !== partWant) say("ca", `${act} part lost ${s.part - a.part}, want ${partWant}`);
      }
      if (!same(a.hp, s.hp)) say("cb", "armour changed before the strike");
      if (a.over) { s = a; break; }
      if (!same(a.mats, mats)) say("ca", `materials moved mid-duel: ${mats} → ${a.mats}`);

      await page.clock.runFor(720);
      const b = await look(page), hit = [0, 1, 2, 3, 4].filter((i) => b.hp[i] !== a.hp[i]);
      seen.strikes++;
      if (hit.length > 1) say("cb", `${hit.length} plates hit at once`);
      if (hit.length === 1 && a.hp[hit[0]] - b.hp[hit[0]] !== Math.min(a.strike, a.hp[hit[0]])) say("cb", `printed ${a.strike}, plate ${a.hp[hit[0]]} → ${b.hp[hit[0]]}`);
      if (!hit.length && a.hp.every((h, i) => !a.slots[i] || h > 0)) say("cb", "the beast did not strike");
      if (hit.length && b.hp[hit[0]] === 0) seen.breaks++;
      if (b.beast !== a.beast) say("cb", "beast hp changed on its own turn");
      s = b;
    }
    if (!s.over) { say("cc", "still running after 80 turns"); break; }
    if (s.win !== (s.beast <= 0) || (!s.win && s.hp.some((h) => h > 0))) say("cc", `win=${s.win} at beast ${s.beast}, armour ${s.hp}`);
    seen[s.win ? "wins" : "losses"]++;
    mats = mats.map((m, i) => m + (s.win ? LOOT[tier] : LOSS)[i]);
    if (!same(s.mats, mats)) say("cc", `loot: have ${s.mats}, want ${mats}`);
    if (!same(s.saved, { slots: s.slots, hp: s.hp, mats: s.mats })) say("cc", "save differs from the live state");
    await page.clock.runFor(1400);

    // ---------- between duels: repair what the player can pay for, at the price on the row
    for (let i = 0; i < 6; i++) {
      const before = await look(page);
      const row = await page.evaluate(() => { const r = [...document.querySelectorAll("#repairList .repairrow")].find((x) => !x.querySelector("button").disabled); if (!r) return null;
        const nums = [...r.querySelectorAll(".rcost > *")].map((e) => (e.textContent.match(/\d+/) || [])[0]).map(Number); r.querySelector("button").click(); return nums; });
      if (!row) break;
      const after = await look(page), fixed = [0, 1, 2, 3, 4].filter((k) => after.hp[k] !== before.hp[k]);
      seen.repairs++;
      const price = [row[0], row[1], row[2] || 0]; // hide is only printed for a broken plate
      mats = mats.map((m, k) => m - price[k]);
      if (!same(after.mats, mats) || mats.some((m) => m < 0)) say("cd", `row printed ${price}, materials ${before.mats} → ${after.mats}`);
      if (fixed.length !== 1 || after.hp[fixed[0]] !== after.max[fixed[0]]) say("cd", `repair changed plates ${fixed}`);
      if ((before.hp[fixed[0]] === 0) !== (price[2] === 1)) say("cd", `hide price ${price[2]} for a plate at ${before.hp[fixed[0]]}`);
    }
    // re-thread, then come back another day
    const pairs = (x) => x.slots.map((id, i) => `${id}:${x.hp[i]}`).sort();
    const k0 = await look(page);
    await click(page, '.tab[data-view="bench"]');
    await click(page, `#slots [data-move="1"][data-idx="${Math.floor(dice() * 4)}"]`);
    const k1 = await look(page);
    if (!same(pairs(k0), pairs(k1)) || !same(k1.mats, mats)) say("cd", "▲▼ changed plates, hp or materials");
    await page.reload({ waitUntil: "load" });
    await page.clock.runFor(200);
    const k2 = await look(page);
    if (!same([k1.slots, k1.hp, k1.mats], [k2.slots, k2.hp, k2.mats])) say("cd", `reload: ${JSON.stringify([k1.hp, k1.mats])} → ${JSON.stringify([k2.hp, k2.mats])}`);
    // armour spent and unaffordable: sew spares through the inventory, as a player would
    if (k2.hp.reduce((x, y) => x + y) < 60) await page.evaluate(() => { for (let i = 0; i < 5; i++) { document.querySelector(`#slots [data-slot="${i}"]`).click(); document.querySelector("#plates .plate:not(.placed)").click(); } });
  }
  await page.context().close();
}

try {
  await Promise.all(["normal", "hard", "hell"].flatMap((tier) => [11, 22].map((seed) => campaign(tier, seed))));
  const show = (l) => `${l.length} wrong: ${l.slice(0, 3).join("; ")}`;
  check("(ca) every attack does what its button printed, crits are logged, materials stay put in a duel", !bad.ca.length, bad.ca.length ? show(bad.ca) : "");
  check("(cb) every beast turn is one strike on one plate for the printed amount", !bad.cb.length, bad.cb.length ? show(bad.cb) : "");
  check("(cc) every duel ends, pays the tier's exact loot and is saved as it stands", !bad.cc.length, bad.cc.length ? show(bad.cc) : "");
  check("(cd) repair costs what the row prints; ▲▼ and reload keep plates, hp and materials", !bad.cd.length, bad.cd.length ? show(bad.cd) : "");
  // The checks above are only worth something if the campaigns reached these paths.
  check("(ca–cd pre) the campaigns reached wins, losses, crits, guards, heavies, broken plates and repairs", seen.duels === 24 && Object.values(seen).every((n) => n > 0), JSON.stringify(seen));

  // ---------- (ce) no dead end
  const poor = await open(5);
  const dead = await poor.evaluate(() => { for (let i = 0; i < 5; i++) S.hp[i] = 0; S.mats = { shard: 0, thread: 0, hide: 0 }; saveGame(); switchView("repair");
    const pay = [...document.querySelectorAll("#repairList button")].filter((b) => !b.disabled).length; switchView("bench");
    for (let i = 0; i < 5; i++) { document.querySelector(`#slots [data-slot="${i}"]`).click(); document.querySelector("#plates .plate:not(.placed)").click(); }
    document.getElementById("toDuelBtn").click(); const y = youTotalHp(); return { pay, cur: y.cur, max: y.max, unique: new Set(S.slots).size, live: roundLive(), mats: S.mats.shard + S.mats.thread + S.mats.hide }; });
  check("(ce) all plates broken, no materials: nothing is repairable, but spare plates start a duel at full armour", dead.pay === 0 && dead.live && dead.cur === dead.max && dead.unique === 5 && dead.mats === 0, JSON.stringify(dead));
  await poor.context().close();

  // ---------- (cf) known bugs
  const tap = async (first, second) => { const page = await open(3);
    await page.evaluate(() => { document.getElementById("toDuelBtn").click(); S.beast.intent = MOVES[0]; S.beast.intentDmg = 16; Math.random = () => 0.99; renderDuel(); });
    const a = await look(page);
    await page.evaluate(([x, y]) => { document.getElementById(x).click(); if (y) document.getElementById(y).click(); }, [first, second]);
    await page.clock.runFor(1500);
    const b = await look(page); await page.context().close(); return a.hp.reduce((x, y) => x + y) - b.hp.reduce((x, y) => x + y); };
  const once = await tap("atkGuard"), twice = await tap("atkGuard", "atkGuard");
  check("(k1b pre) one guard tap: one strike of 16 is halved to 8", once === 8, String(once));
  knownBug("(k1b) a double tap on guard costs no more armour than a single tap", twice === once, JSON.stringify({ once, twice }));

  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} catch (e) {
  check("suite ran without throwing", false, String(e && e.stack || e));
} finally {
  await browser.close();
  if (server) server.close();
}

if (bugs.length) console.log(`\nknown bugs still open: ${bugs.length}`);
if (fails.length || (strict && bugs.length)) { console.log(`\ncampaign FAIL (${fails.length} fail${strict ? `, ${bugs.length} known bug` : ""})`); process.exit(1); }
console.log(`\ncampaign ok${bugs.length ? ` (known bugs still open: ${bugs.length})` : ""}`);
