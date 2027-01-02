// Goldenseam 金縷玉甲 — session-flow pins (coverage burn 2026-12-21).
// core-logic.mjs / duel-flow.mjs call the functions directly with crits pinned off. This suite covers what was left:
//
//   (m) crits: x1.5 on beast and part damage, 18% threshold
//   (o) the real buttons: heavy cooldown, guard -> halved beast hit, printed intent = damage taken
//   (p) win flow: killing blow -> loot per tier -> repair view ceremony (count-up, best-plate finale)
//   (q) language: switch, persist, junk fallback
//   (r) tester redeem code: wrong code, lower-case + Enter, pack labels swap and restore, clear
//   (s) coach: steps only advance in order
//   (t) resilience: boots and plays with localStorage blocked and with both shared Dawn libs down
//   (u) stage canvas: a broken part changes the drawing
//   (v) KNOWN BUGS found today - print "BUG ", do not fail the run (--strict makes them fail), "XPASS" once fixed.
//
// The shared libs (dawnstudio.app/lib) are blocked on purpose: this suite runs offline and doubles as (t).
// Usage: node tests/session-flow.mjs [--file other.html] [--url https://…] [--strict]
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
await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)|dawnstudio\.app\/lib\/(?!dawn-save\/)/, (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

const fresh = async () => {
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(200);
  await page.evaluate(() => { Math.random = () => 0.99; });
};
const view = () => page.evaluate(() => document.querySelector(".view.active").id);

try {
  // ---------- (m) crits
  await fresh();
  const crit = await page.evaluate(() => {
    const hit = (kind, rnd) => {
      startDuel(); S.targetPart = 1; const B = S.beast; Math.random = () => rnd;
      playerAttack(kind); S.duelOver = true; Math.random = () => 0.99; // duelOver: the queued beastTurn is a no-op
      return { dmg: 230 - B.hp, part: 64 - B.parts[1].hp };
    };
    return { light: hit("light", 0.17), edge: hit("light", 0.18), heavy: hit("heavy", 0.17), log: document.getElementById("log").textContent.includes(t("logCrit")) };
  });
  check("(m) light crit: 22 → 33 on the beast, 35 → 53 on the part", crit.light.dmg === 33 && crit.light.part === 53, JSON.stringify(crit.light));
  check("(m) crit chance is < 0.18 (a 0.18 roll is a normal hit)", crit.edge.dmg === 22 && crit.edge.part === 35, JSON.stringify(crit.edge));
  check("(m) heavy crit: 34 → 51, part damage stops at 0 hp", crit.heavy.dmg === 51 && crit.heavy.part === 64, JSON.stringify(crit.heavy));
  check("(m) the log names the crit", crit.log);
  await page.waitForTimeout(900);

  // ---------- (o) real buttons
  await fresh();
  await page.click('.tab[data-view="duel"]');
  await page.evaluate(() => { S.beast.intent = MOVES[0]; S.beast.intentDmg = 15; renderDuel(); });
  await page.click("#atkGuard");
  const g1 = await page.evaluate(() => ({ guarding: S.guarding, banner: document.getElementById("intent").textContent, want: tf("guardedTo", { d: 8 }), hp: youTotalHp().cur }));
  check("(o) guard button: banner prints the halved hit (15 → 8)", g1.guarding && g1.banner.includes(g1.want), g1.banner);
  await page.waitForTimeout(800);
  const g2 = await page.evaluate(() => ({ guarding: S.guarding, hp: youTotalHp().cur, turn: S.turn }));
  check("(o) the beast then hits for exactly the printed 8, guard spent, one turn used", g1.hp - g2.hp === 8 && !g2.guarding && g2.turn === 1, JSON.stringify([g1.hp, g2]));
  await page.click("#atkHeavy");
  const h1 = await page.evaluate(() => { const b = document.getElementById("atkHeavy"), hp = S.beast.hp; b.click(); return { dis: b.disabled, cd: S.heavyCd, hp, after: S.beast.hp }; });
  check("(o) heavy: button disabled on cooldown, a second click does nothing", h1.dis && h1.cd === 1 && h1.hp === 196 && h1.after === 196, JSON.stringify(h1));
  await page.waitForTimeout(900);
  await page.click("#atkLight");
  const h2 = await page.evaluate(() => ({ dis: document.getElementById("atkHeavy").disabled, cd: S.heavyCd }));
  check("(o) one other action clears the heavy cooldown", !h2.dis && h2.cd === 0, JSON.stringify(h2));
  await page.waitForTimeout(900);
  await page.click("#partchips .partchip:nth-child(3)");
  check("(o) tapping a part chip aims at it", (await page.evaluate(() => S.targetPart === 2 && document.querySelectorAll(".partchip.targeted").length === 1)));
  const kept = await page.evaluate(() => { const B = S.beast, hp = B.hp; switchView("bench"); switchView("duel"); return S.beast === B && B.hp === hp; });
  check("(o) leaving the duel tab and coming back keeps the same live duel", kept);

  // ---------- (p) win flow, middle tier (1.5x loot is the only tier with rounding)
  await fresh();
  await page.click('#diffseg button[data-diff="hard"]');
  await page.click("#toDuelBtn");
  const m0 = await page.evaluate(() => { S.beast.hp = 1; return { ...S.mats }; });
  await page.click("#atkLight");
  const win = await page.evaluate(() => ({ over: S.duelOver, mats: { ...S.mats }, r: S.lastResult, pill: document.getElementById("beastHpPill").textContent, dis: ["atkLight", "atkHeavy", "atkGuard"].every((i) => document.getElementById(i).disabled), hp: youTotalHp().cur }));
  check("(p) killing blow ends the duel as a win, HP pill never goes negative, attacks disabled", win.over && win.r.win && /\b0\/300$/.test(win.pill) && win.dis, JSON.stringify(win));
  check("(p) 猛獸 win loot ×1.5 = 9 shard / 5 thread / 5 hide", win.mats.shard - m0.shard === 9 && win.mats.thread - m0.thread === 5 && win.mats.hide - m0.hide === 5, JSON.stringify(win.r.loot));
  await page.waitForTimeout(2200);
  check("(p) the win moves to the repair view", (await view()) === "view-repair");
  const cer = await page.evaluate(() => ({ hp: youTotalHp().cur, win: !!document.querySelector("#resultSlot .result-banner.win"), cnt: [...document.querySelectorAll("#resultSlot .cnt")].map((e) => e.textContent).join(), fin: (document.querySelector("#resultSlot .finale") || {}).textContent, best: pname(plateById("p-earth-j")) }));
  check("(p) a dead beast does not strike back", cer.hp === win.hp, `${win.hp} → ${cer.hp}`);
  check("(p) ceremony counts up to the real loot (9,5,5)", cer.win && cer.cnt === "9,5,5", cer.cnt);
  check("(p) finale names the highest-def plate sewn", !!cer.fin && cer.fin.includes(cer.best), cer.fin);
  const lose = await page.evaluate(() => { S.lastResult = { win: false, turns: 3, loot: { shard: 2, thread: 0, hide: 0 } }; renderRepair(); return { l: !!document.querySelector("#resultSlot .result-banner.lose"), fin: !!document.querySelector("#resultSlot .finale"), n: document.querySelectorAll("#resultSlot .cnt").length }; });
  check("(p) a loss banner has no finale and only the shard line", lose.l && !lose.fin && lose.n === 1, JSON.stringify(lose));

  // ---------- (q) language
  await fresh();
  for (const l of ["en", "ja", "ko", "zh"]) {
    const r = await page.evaluate((l) => { const s = document.getElementById("langSel"); s.value = l; s.dispatchEvent(new Event("change")); return { key: localStorage.getItem("jlyj-lang"), html: document.documentElement.lang, tab: document.querySelector('[data-i18n="tabBench"]').textContent, want: T[l].tabBench, bad: /undefined|\{[a-z]\}/.test(document.querySelector("main").textContent) }; }, l);
    check(`(q) ${l}: saved, html lang set, tabs translated, no undefined / unfilled placeholder`, r.key === l && r.html === (l === "zh" ? "zh-Hant" : l) && r.tab === r.want && !r.bad, JSON.stringify(r));
  }
  await page.evaluate(() => setLang("ja"));
  await page.reload({ waitUntil: "load" });
  check("(q) language survives a reload", (await page.evaluate(() => S.lang + document.getElementById("langSel").value)) === "jaja");
  await page.evaluate(() => localStorage.setItem("jlyj-lang", "xx"));
  await page.reload({ waitUntil: "load" });
  check("(q) a junk saved language falls back to zh", (await page.evaluate(() => S.lang)) === "zh");

  // ---------- (r) redeem code
  await fresh();
  await page.evaluate(() => { const b = document.createElement("button"); b.id = "probePack"; b.setAttribute("data-pack-buy", ""); b.textContent = "HK$8"; document.body.appendChild(b); });
  const redeem = async (code) => { await page.fill("#dawnRedeemInput", code); await page.press("#dawnRedeemInput", "Enter"); await page.waitForTimeout(50); return page.evaluate(() => ({ on: window.dawnTesterUnlocked(), flag: localStorage.getItem("dawn-tester-unlock"), cls: document.getElementById("dawnRedeemMsg").className, pack: document.getElementById("probePack").textContent })); };
  const bad = await redeem("DAWN223");
  check("(r) a wrong code unlocks nothing and says so", !bad.on && bad.flag === null && /bad/.test(bad.cls) && bad.pack === "HK$8", JSON.stringify(bad));
  const good = await redeem(" dawn222 ");
  check("(r) the code works lower-case, padded, by Enter; pack buttons read test purchase", good.on && good.flag === "1" && /ok/.test(good.cls) && good.pack === "測試購買", JSON.stringify(good));
  const cleared = await page.evaluate(() => { document.getElementById("dawnRedeemClear").click(); return { on: window.dawnTesterUnlocked(), pack: document.getElementById("probePack").textContent, input: !!document.getElementById("dawnRedeemInput") }; });
  check("(r) clear re-locks and restores the original pack label", !cleared.on && cleared.pack === "HK$8" && cleared.input, JSON.stringify(cleared));

  // ---------- (s) coach order
  await fresh();
  const coach = await page.evaluate(() => {
    const txt = (id) => document.querySelector(`#${id} .ctext`).textContent, idx = (id, k) => { const i = COACH_TXT[k].findIndex((o) => o.zh === txt(id)); return i < 0 ? "done" : i; };
    const run = (id, k, acts) => acts.map((a) => { window.__coach(a); return idx(id, k); }).join();
    const bench = run("coachBench", "bench", ["enter", "thread", "sew", "enter", "thread", "enter"]);
    const duel = run("coachDuel", "duel", ["guard", "break", "aim", "break", "guard", "break"]);
    const before = document.getElementById("coachRepair").classList.contains("gone"); window.__coach("repair");
    return { bench, duel, before, after: document.getElementById("coachRepair").classList.contains("gone") };
  });
  check("(s) bench coach only advances sew → thread → enter", coach.bench === "0,0,1,1,2,done", coach.bench);
  check("(s) duel coach only advances aim → guard → break", coach.duel === "0,0,1,1,2,done", coach.duel);
  check("(s) repair coach leaves after the first repair", !coach.before && coach.after);

  // ---------- (u) stage canvas
  await fresh();
  const cv = await page.evaluate(() => {
    startDuel(); const now = Date.now; Date.now = () => 1e12; // freeze the ambient animation
    const shot = () => { drawStage(); return document.getElementById("stage").toDataURL(); };
    try { const base = shot(), again = shot(); return { stable: base === again, diff: [0, 1, 2].map((i) => { S.beast.parts[i].broken = true; const d = shot() !== base; S.beast.parts[i].broken = false; return d; }) }; } finally { Date.now = now; }
  });
  check("(u) breaking horn / spine / claw each changes the drawn beast", cv.stable && cv.diff.every(Boolean), JSON.stringify(cv));

  // ---------- (t) resilience
  await fresh();
  check("(t) shared focus-lock + settings libs down: bench renders and a duel starts", (await page.evaluate(() => { document.getElementById("toDuelBtn").click(); return !window.DawnFocusLock && !window.DawnGameSettings && !!S.beast && !S.duelOver && document.querySelectorAll("#partchips .partchip").length === 3; })));
  const p2 = await ctx.newPage(), err2 = [];
  p2.on("pageerror", (e) => err2.push(String(e)));
  await p2.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } }));
  await p2.goto(url, { waitUntil: "load" });
  const priv = await p2.evaluate(() => { const plates = S.slots.filter(Boolean).length; setLang("en"); setDiff("hell"); document.getElementById("toDuelBtn").click(); playerAttack("light"); return { plates, lang: S.lang, atk: S.beast.atk, hit: S.beast.hp < 380 }; });
  check("(t) localStorage blocked: default build, language, tier and attack all still work", priv.plates === 5 && priv.lang === "en" && priv.atk === 23 && priv.hit && err2.length === 0, JSON.stringify([priv, err2]));
  await p2.close();

  // ---------- (v) KNOWN BUGS found 2026-12-21 — assert the correct behaviour
  // v1: playerAttack does S.turn++ before endDuel, which stores S.turn+1.
  knownBug("(v1) a duel won on the first action reports 1 turn", win.r.turns === 1, JSON.stringify({ turns: win.r.turns }));
  // v2: endDuel's delayed switchView("repair") is never cancelled, and Restart stays clickable during the delay.
  await fresh();
  await page.click('.tab[data-view="duel"]');
  await page.evaluate(() => { S.beast.hp = 1; });
  await page.click("#atkLight");
  await page.click("#restartBtn");
  await page.waitForTimeout(1400);
  const yank = { live: await page.evaluate(() => !S.duelOver && S.beast.hp === 230), view: await view() };
  check("(v2 pre) restart right after a win started a new duel", yank.live, JSON.stringify(yank));
  knownBug("(v2) restarting right after a win stays in the new duel (not pulled to repair)", yank.view === "view-duel", JSON.stringify(yank));
  // v3 (fixed 2026-12-25): with the spine broken both attack buttons print the damage they really deal.
  await fresh();
  const pr = await page.evaluate(() => {
    startDuel(); const B = S.beast; B.parts[1].broken = true; S.targetPart = 0; renderDuel();
    const label = document.getElementById("atkLightSub").textContent, heavy = document.getElementById("atkHeavySub").textContent, note = t("vulnNote").trim(), h0 = B.hp;
    playerAttack("light"); S.duelOver = true; return { label, heavyHasNote: heavy.includes(note), dealt: h0 - B.hp, note };
  });
  check("(v3) spine broken: both attacks carry the ×1.3 note", pr.heavyHasNote && pr.label.includes(pr.note) && pr.dealt === 29, JSON.stringify(pr));
  check("(v3) spine broken: the light button prints the damage it deals", pr.label.startsWith(String(pr.dealt)), JSON.stringify({ label: pr.label, dealt: pr.dealt }));

  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} catch (e) {
  check("suite ran without throwing", false, String(e && e.stack || e));
} finally {
  await browser.close();
  if (server) server.close();
}

if (bugs.length) console.log(`\nknown bugs still open: ${bugs.length}`);
if (fails.length || (strict && bugs.length)) { console.log(`\nsession-flow FAIL (${fails.length} fail${strict ? `, ${bugs.length} known bug` : ""})`); process.exit(1); }
console.log(`\nsession-flow ok${bugs.length ? ` (known bugs still open: ${bugs.length})` : ""}`);
