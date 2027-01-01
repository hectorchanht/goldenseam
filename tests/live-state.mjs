// Goldenseam 金縷玉甲 — live-state pins (coverage burn 2026-12-21, second pass).
// Covers what the other four suites and session-flow.mjs left open:
//
//   (aa) audio: every SFX schedules valid sound; no AudioContext at all must not break play
//   (ab) bench: clicking a plate sews it, chain arrows, one-time full-circuit ceremony
//   (ac) live duel state: tier switch, language switch, repair and reload in the middle of a duel
//   (ad) a finished duel's loot is not granted again by reload / tab changes
//   (ae) coach glow points at the control of the current step
//   (af) effects layer: #pops empties itself; critical HUD state below 30%
//   (ag) static files: manifest icons exist at the declared size, localStorage keys are declared in platform-stores.json
//   (ah) KNOWN BUGS - print "BUG ", do not fail the run (--strict makes them fail), "XPASS" once fixed.
//
// Shared Dawn libs are blocked, so the suite runs offline.
// Usage: node tests/live-state.mjs [--file other.html] [--url https://…] [--strict]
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
await ctx.route(/cloudflareinsights|fonts\.(googleapis|gstatic)|dawnstudio\.app\/lib\//, (r) => r.abort());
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
const DEFAULT = "p-wood-j,p-fire-c,p-earth-j,p-metal-c,p-water-j";

try {
  // ---------- (aa) audio
  await fresh();
  const audio = await page.evaluate(async () => {
    let osc = 0, noise = 0; const bad = [];
    const num = (w, v) => { if (!(Number.isFinite(v) && v > 0)) bad.push(`${w}=${v}`); };
    const param = (w) => ({ setValueAtTime: (v) => num(w, v), exponentialRampToValueAtTime: (v) => num(w, v), value: 0 });
    const node = (o) => Object.assign({ connect() {} }, o);
    AC = { state: "running", currentTime: 0, sampleRate: 8000, destination: {},
      createOscillator: () => { osc++; return node({ frequency: param("freq"), start() {}, stop: (v) => num("stop", v) }); },
      createGain: () => node({ gain: param("gain") }),
      createBuffer: (c, len) => { num("len", len); return { getChannelData: () => new Float32Array(Math.floor(len)) }; },
      createBufferSource: () => { noise++; return node({ start() {} }); },
      createBiquadFilter: () => node({ frequency: { value: 0 } }) };
    const silent = [];
    for (const k of Object.keys(SFX)) { const n = osc + noise; SFX[k](); await new Promise((r) => setTimeout(r, 450)); if (osc + noise === n) silent.push(k); }
    let resumed = 0; AC.state = "suspended"; AC.resume = () => { resumed++; }; blip(440, 0.1);
    return { n: Object.keys(SFX).length, bad, silent, resumed };
  });
  check("(aa) all 10 sounds schedule something, every frequency / gain / length is valid (> 0)", audio.n === 10 && !audio.bad.length && !audio.silent.length, JSON.stringify(audio));
  check("(aa) a suspended audio context is resumed on the next sound", audio.resumed === 1, String(audio.resumed));
  const mute = await ctx.newPage(), errM = [];
  mute.on("pageerror", (e) => errM.push(String(e)));
  await mute.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
  await mute.goto(url, { waitUntil: "load" });
  const muted = await mute.evaluate(async () => { document.getElementById("toDuelBtn").click(); document.getElementById("atkHeavy").click(); await new Promise((r) => setTimeout(r, 900)); return { has: "AudioContext" in window, turn: S.turn, hit: S.beast.hp < 230, struck: youTotalHp().cur < youTotalHp().max }; });
  check("(aa) no AudioContext: attack and beast turn still run", !muted.has && muted.turn === 1 && muted.hit && muted.struck && !errM.length, JSON.stringify([muted, errM]));
  await mute.close();

  // ---------- (ab) bench
  await fresh();
  const slot = (n) => page.click(`.slotmain[data-slot="${n}"]`);
  await slot(1);
  await page.click('#segbar button[data-p="1"]');
  await page.click('#plates .plate:not(.placed):has-text("緋玉")');
  const sewn = await page.evaluate(() => ({ id: S.slots[1], hp: S.hp[1], saved: JSON.parse(localStorage.getItem("jlyj-save-v1")).slots[1], back: document.querySelector('#segbar button[data-p="0"]').classList.contains("on"), free: !document.querySelectorAll("#plates .plate")[6].classList.contains("placed") }));
  check("(ab) tapping a plate sews it into the selected slot at full hp (19×2), saved, slots panel returns, old plate is free", sewn.id === "p-fire-j" && sewn.hp === 38 && sewn.saved === "p-fire-j" && sewn.back && sewn.free, JSON.stringify(sewn));
  const next = await page.evaluate(() => { S.slots[3] = null; S.selected = 0; renderBench(); [...document.querySelectorAll("#plates .plate")].find((b) => !b.classList.contains("placed")).click(); return S.selected; });
  check("(ab) after sewing, selection jumps to the first empty slot", next === 3, String(next));
  const arrows = await page.evaluate(() => {
    const read = (slots) => { S.slots = slots; S.hp = {}; renderBench(); return [...document.querySelectorAll("#chainviz .arr")].map((a) => a.textContent).join(""); };
    return { gen: read(["p-wood-j", "p-fire-j", "p-earth-j", "p-metal-j", "p-water-j"]), mix: read(["p-wood-j", "p-earth-j", "p-earth-c", "p-metal-j", "p-wood-c"]), rev: read(["p-fire-j", "p-wood-j", null, null, null]) };
  });
  check("(ab) chain arrows: ▶ generates, ✕ controls, ＝ same, → neutral / empty", arrows.gen === "▶▶▶▶" && arrows.mix === "✕＝▶✕" && arrows.rev === "→→→→", JSON.stringify(arrows));

  await fresh();
  const total = () => page.evaluate(() => ({ shown: document.querySelector("#totalbox .big b").textContent, real: String(computeArmour().total) }));
  await page.click('[data-move="1"][data-idx="0"]');
  const pop1 = await page.evaluate(() => document.querySelectorAll(".slot.ceremony-pop").length);
  await page.waitForTimeout(900);
  const settled = await total();
  await page.click('[data-move="1"][data-idx="1"]');
  const pop2 = await page.evaluate(() => document.querySelectorAll(".slot.ceremony-pop").length);
  check("(ab) full-circuit ceremony plays on the first change only", pop1 === 5 && pop2 === 0, JSON.stringify([pop1, pop2]));
  check("(ab) the ceremony count-up settles on the real total", settled.shown === settled.real, JSON.stringify(settled));

  // ---------- (ac) live duel state
  await fresh();
  await page.click("#toDuelBtn");
  const tier = await page.evaluate(() => {
    const B = S.beast; setDiff("hell"); renderDuel();
    const r = { same: S.beast === B && B.maxHp === 230 && B.atk === 16, hud: document.getElementById("duelTier").textContent };
    const m = S.mats.shard; endDuel(true); r.loot = S.mats.shard - m; startDuel(); r.next = S.beast.maxHp; return r;
  });
  check("(ac) picking 地獄 mid-duel leaves the live beast and its loot at 試煉 (6), next duel is 地獄 (380)", tier.same && tier.hud.startsWith("試煉") && tier.loot === 6 && tier.next === 380, JSON.stringify(tier));
  await fresh();
  await page.click("#toDuelBtn");
  const live = await page.evaluate(() => {
    playerAttack("heavy"); beastTurn();
    const snap = () => JSON.stringify([S.beast, S.turn, S.heavyCd, S.targetPart, S.hp, S.mats]);
    const a = snap(), zh = document.getElementById("intent").textContent; setLang("en");
    const r = { same: a === snap(), changed: document.getElementById("intent").textContent !== zh, name: document.getElementById("intent").textContent.includes(S.beast.intent.name.en) };
    S.duelOver = true; return r;
  });
  check("(ac) switching language mid-duel changes text only, never the duel", live.same && live.changed && live.name, JSON.stringify(live));
  await page.waitForTimeout(800);
  await fresh();
  await page.click("#toDuelBtn");
  await page.evaluate(() => { S.hp[2] = 0; renderDuel(); saveGame(); });
  await page.click('.tab[data-view="repair"]');
  await page.click("#repairList .btn");
  await page.click('.tab[data-view="duel"]');
  const mid = await page.evaluate(() => ({ live: !S.duelOver, hp: S.beast.hp, cur: youTotalHp().cur, max: youTotalHp().max, pill: document.getElementById("youHpPill").textContent, broken: document.querySelectorAll(".armourrow.broken").length }));
  check("(ac) repairing mid-duel shows on the cockpit when you return, same duel", mid.live && mid.hp === 230 && mid.cur === mid.max && mid.pill.includes(`${mid.max}/${mid.max}`) && mid.broken === 0, JSON.stringify(mid));
  await page.evaluate(() => { S.beast.intentDmg = 10; beastTurn(); });
  const dmgd = await page.evaluate(() => ({ cur: youTotalHp().cur, max: youTotalHp().max, shard: S.mats.shard }));
  await page.reload({ waitUntil: "load" });
  const rl = await page.evaluate(() => ({ cur: youTotalHp().cur, shard: S.mats.shard, beast: S.beast }));
  check("(ac) reloading mid-duel keeps the armour damage (no free heal) and drops the duel", dmgd.max - dmgd.cur === 10 && rl.cur === dmgd.cur && rl.shard === dmgd.shard && rl.beast === null, JSON.stringify([dmgd, rl]));

  // ---------- (ad) loot once
  await fresh();
  await page.click("#toDuelBtn");
  await page.evaluate(() => { S.beast.hp = 1; });
  await page.click("#atkLight");
  const got = await page.evaluate(() => JSON.stringify(S.mats));
  await page.evaluate(() => { playerAttack("light"); beastTurn(); document.getElementById("atkGuard").click(); });
  await page.waitForTimeout(1300);
  for (const v of ["bench", "duel", "repair"]) await page.click(`.tab[data-view="${v}"]`);
  const again = await page.evaluate(() => JSON.stringify(S.mats));
  await page.reload({ waitUntil: "load" });
  const re = await page.evaluate(() => ({ mats: JSON.stringify(S.mats), win: S.lastResult && S.lastResult.win }));
  check("(ad) win loot is granted once: extra attacks, tab changes and reload add nothing", got === '{"shard":20,"thread":12,"hide":8}' && again === got && re.mats === got && re.win === true, JSON.stringify([got, again, re]));

  // ---------- (ae) coach glow
  await fresh();
  const glow = await page.evaluate(() => {
    const on = () => ["#plates", ".slots", "#toDuelBtn", "#atkLight", "#atkGuard", "#partchips"].filter((s) => document.querySelector(s).classList.contains("coach-glow")).join(" ");
    const seq = [on()]; for (const a of ["sew", "thread", "enter", "aim", "guard", "break"]) { window.__coach(a); seq.push(on()); } return seq;
  });
  const wantGlow = ["#plates #atkLight #partchips", ".slots #atkLight #partchips", "#toDuelBtn #atkLight #partchips", "#atkLight #partchips", "#atkGuard", "#partchips", ""];
  check("(ae) each coach step glows its own control, and nothing glows at the end", JSON.stringify(glow) === JSON.stringify(wantGlow), JSON.stringify(glow));

  // ---------- (af) effects + critical
  await fresh();
  const fx = await page.evaluate(async () => {
    startDuel(); S.beast.parts[1].hp = 1; playerAttack("heavy"); beastTurn(); S.duelOver = true;
    const n = document.getElementById("pops").childElementCount; await new Promise((r) => setTimeout(r, 1200));
    return { n, left: document.getElementById("pops").childElementCount, freeze: document.getElementById("freeze").classList.contains("on") };
  });
  check("(af) a heavy part-break spawns effects and all of them are removed; the freeze frame lifts", fx.n > 10 && fx.left === 0 && !fx.freeze, JSON.stringify(fx));
  const cr = await page.evaluate(() => {
    startDuel(); const max = youTotalHp().max, is = () => { renderDuel(); return document.getElementById("cockpit").classList.contains("critical"); };
    const set = (n) => { S.hp = { 0: n, 1: 0, 2: 0, 3: 0, 4: 0 }; return is(); };
    const r = { at: set(max * 0.3), below: set(max * 0.3 - 1) }; S.duelOver = true; r.over = is(); return r;
  });
  check("(af) critical HUD: off at 30%, on below it, off once the duel is over", !cr.at && cr.below && !cr.over, JSON.stringify(cr));

  // ---------- (ag) static files (local checkout only)
  if (!opt("--url") && !opt("--file")) {
    const root = path.dirname(rootFile), man = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
    const wrong = man.icons.filter((i) => { const f = path.join(root, i.src); if (!fs.existsSync(f)) return true; const b = fs.readFileSync(f); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` !== i.sizes; }).map((i) => i.src);
    check("(ag) every manifest icon exists at its declared size", man.icons.length > 0 && !wrong.length, wrong.join());
    const html = fs.readFileSync(rootFile, "utf8"), declared = JSON.parse(fs.readFileSync(path.join(root, "platform-stores.json"), "utf8")).stores.map((s) => s.name);
    const keys = [...new Set(html.match(/"jlyj-[a-z0-9-]+"/g).map((k) => k.slice(1, -1)))];
    check("(ag) every jlyj-* localStorage key is declared in platform-stores.json", keys.length >= 3 && keys.every((k) => declared.includes(k)), JSON.stringify([keys, declared]));
  }

  // ---------- (ah) KNOWN BUGS — assert the correct behaviour
  // w1: the ceremony's requestAnimationFrame loop looks up "#totalbox .big" afresh, so it overwrites a later render.
  await fresh();
  await page.evaluate(() => { document.querySelector('[data-move="1"][data-idx="0"]').click(); document.querySelector('[data-move="-1"][data-idx="1"]').click(); });
  await page.waitForTimeout(1000);
  const clob = await total();
  check("(w1 pre) two quick swaps put the default build back (145)", clob.real === "145" && (await page.evaluate(() => S.slots.join())) === DEFAULT, JSON.stringify(clob));
  knownBug("(w1) a second swap during the full-circuit ceremony still ends on the real total", clob.shown === clob.real, JSON.stringify(clob));
  // w2: computeArmour links across an empty slot, the chain drawing does not.
  await fresh();
  const gap = await page.evaluate(() => { S.slots = ["p-wood-j", null, "p-fire-c", null, null]; S.hp = {}; renderBench(); return { gens: computeArmour().gens, drawn: document.querySelectorAll("#chainviz .arr.good").length }; });
  knownBug("(w2) the chain drawing shows as many generating links as the total counts (wood, empty, fire)", gap.gens === gap.drawn, JSON.stringify(gap));
  // w3: a save this version cannot read is replaced by the default build during boot.
  await fresh();
  const future = JSON.stringify({ v: 2, slots: DEFAULT.split(","), mats: { shard: 999, thread: 9, hide: 5 }, hp: {}, selected: 0 });
  await page.evaluate((s) => localStorage.setItem("jlyj-save-v1", s), future);
  await page.reload({ waitUntil: "load" });
  const kept = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)));
  knownBug("(w3) an unreadable (newer) save is kept somewhere, not wiped at boot", kept.some((v) => v.includes("999")), JSON.stringify(kept).slice(0, 120));
  // w4: paint() adds the glow, then renderRepair() rebuilds the buttons without it.
  await fresh();
  await page.evaluate(() => { startDuel(); S.hp[0] = 1; endDuel(true); });
  await page.waitForTimeout(1300);
  const rg = await page.evaluate(() => ({ view: document.querySelector(".view.active").id, coach: !document.getElementById("coachRepair").classList.contains("gone"), btn: document.querySelectorAll("#repairList .btn").length, glow: document.querySelectorAll("#repairList .btn.coach-glow").length }));
  check("(w4 pre) after a win the repair view shows its coach and a repair button", rg.view === "view-repair" && rg.coach && rg.btn === 1, JSON.stringify(rg));
  knownBug("(w4) the repair coach's glow is on the repair button when the view opens", rg.glow === 1, JSON.stringify(rg));

  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} catch (e) {
  check("suite ran without throwing", false, String(e && e.stack || e));
} finally {
  await browser.close();
  if (server) server.close();
}

if (bugs.length) console.log(`\nknown bugs still open: ${bugs.length}`);
if (fails.length || (strict && bugs.length)) { console.log(`\nlive-state FAIL (${fails.length} fail${strict ? `, ${bugs.length} known bug` : ""})`); process.exit(1); }
console.log(`\nlive-state ok${bugs.length ? ` (known bugs still open: ${bugs.length})` : ""}`);
