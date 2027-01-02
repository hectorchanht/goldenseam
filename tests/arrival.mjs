// Goldenseam 金縷玉甲 — what happens around the game when a player arrives (coverage burn 2027-01-01).
// The analytics, the language hop and the one-button first visit are new on main. first-visit.mjs pins the look of the
// bench; this suite pins what nobody would see break:
//
//   (ca) analytics run on the live host only: a local run or a preview sends nothing and stores no ID
//   (cb) live host: session_start / return_visit / session_end carry the right product, one random ID, no IP, no profile
//   (cc) Do-Not-Track and opt-out send nothing and keep no ID
//   (cd) error events carry no typed text, e-mail, long number or URL query; capped, each error once
//   (ce) analytics blocked or storage blocked: the game still plays
//   (da) ?lang= from another Dawn app decides the first render; without it the player's own choice stays
//   (ea) first visit by real play: leaving or reloading mid-duel keeps the one button, a LOSS opens the bench tools too,
//        then the lessons run sew → thread → duel on the real controls
//   (eb) element colours resolve in the effects (they are CSS variables now: a wrong name paints nothing, silently)
//
// No request leaves the machine: the live address is answered from the local file and PostHog is a recorder.
// Usage: node tests/arrival.mjs [--file other.html] [--url https://…]
import fs from "node:fs";
import { suite, check, watch, opt, pageFile, PHONE } from "./lib/harness.mjs";

const LIVE = "https://goldenseam.dawnstudio.app/", PREVIEW = "https://abc123.goldenseam.pages.dev/";
// Stand-in for dawn-lang.js with its documented contract: fill data-key from ?lang= before the app reads it.
const LANG_LIB = `(function(){var s=document.currentScript,l=new URLSearchParams(location.search).get("lang");if(l&&s.dataset.langs.split(",").indexOf(l)>=0)localStorage.setItem(s.dataset.key,l);})();`;

await suite("arrival", async ({ browser }) => {
  const html = opt("--url") ? await (await fetch(opt("--url"))).text() : fs.readFileSync(pageFile, "utf8");

  /** A new visitor. init = script run before the page; beacon "ok" records, "down" makes every way out fail. */
  async function visitor({ init, beacon = "ok" } = {}) {
    const ctx = await browser.newContext(PHONE), posts = [];
    await ctx.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.hostname.endsWith("posthog.com")) { posts.push({ url: u.href, body: r.request().postData() }); return beacon === "down" ? r.abort() : r.fulfill({ status: 200, body: "{}", headers: { "access-control-allow-origin": "*" } }); }
      if (u.pathname.endsWith("/dawn-lang.js")) return r.fulfill({ contentType: "text/javascript", body: LANG_LIB });
      if (u.pathname === "/" && (u.href.startsWith(LIVE) || u.href.startsWith(PREVIEW) || u.hostname === "localhost")) return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
      return u.pathname === "/lib/dawn-save/v1/dawn-save.js" ? r.continue() : r.abort(); // the save is part of the game
    });
    await ctx.addInitScript((mode) => {
      window.__sent = [];
      navigator.sendBeacon = (url, blob) => { if (mode === "down") throw new Error("blocked"); if (mode === "refuse") return false; window.__sent.push({ url, blob }); return true; };
    }, beacon);
    if (init) await ctx.addInitScript(init);
    const page = watch(await ctx.newPage());
    return { ctx, page, posts,
      go: async (url) => { await page.goto(url, { waitUntil: "load" }); await page.waitForTimeout(150); },
      /** Everything sent since the page loaded, as { url, event, distinct_id, properties }. */
      sent: () => page.evaluate(async () => { DA.flush(); const out = []; for (const s of window.__sent) { const b = JSON.parse(await s.blob.text()); for (const e of b.batch) out.push({ url: s.url, ...e }); } return out; }),
      ids: () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("dawn-"))) };
  }
  const names = (ev) => ev.map((e) => e.event).join();

  // ---------- (ca) live host only
  for (const [where, url] of [["a local run", "http://localhost/"], ["a Pages preview", PREVIEW]]) {
    const v = await visitor(); await v.go(url);
    const sent = await v.sent(), ids = await v.ids();
    check(`(ca) ${where} sends nothing and stores no analytics ID`, (await v.page.evaluate(() => !!window.DA)) && !sent.length && !v.posts.length && !ids.length, JSON.stringify([names(sent), v.posts.length, ids]));
    await v.ctx.close();
  }

  // ---------- (cb) live host
  const v = await visitor();
  await v.go(LIVE);
  const first = await v.sent(), id = await v.page.evaluate(() => localStorage.getItem("dawn-anon-id"));
  check("(cb) a first visit sends one session_start as goldenseam / game", names(first) === "session_start" && first[0].properties.game === "goldenseam" && first[0].properties.product_type === "game" && !!first[0].properties.game_version && first[0].properties.is_returning === false, JSON.stringify(first));
  check("(cb) it goes to the PostHog batch address under a random UUID kept in storage", first[0]?.url === "https://us.i.posthog.com/batch/" && /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id) && first[0].distinct_id === id, JSON.stringify([first[0]?.url, id]));
  await v.page.evaluate(() => { document.getElementById("toDuelBtn").click(); document.getElementById("atkLight").click(); DA.track("probe", { $ip: "1.2.3.4", $set: { email: "a@b.co" }, note: "kept" }); dispatchEvent(new Event("pagehide")); dispatchEvent(new Event("pagehide")); });
  const all = await v.sent(), end = all.filter((e) => e.event === "session_end");
  check("(cb) leaving sends session_end once, with a coarse duration", end.length === 1 && end[0].properties.duration_s === "<60", names(all));
  const KNOWN = ["game", "product_type", "game_version", "lang", "session_id", "is_returning", "platform", "$lib", "$lib_version", "$ip", "$geoip_disable", "$process_person_profile", "duration_s", "note"];
  const leaks = all.flatMap((e) => [e.properties.$ip !== "0.0.0.0" && "ip", e.properties.$geoip_disable !== true && "geoip", e.properties.$process_person_profile !== false && "profile", ...Object.keys(e.properties).filter((k) => !KNOWN.includes(k))].filter(Boolean));
  check("(cb) no event carries an IP, a person profile or a property nobody declared, even when a caller tries", all.some((e) => e.properties.note === "kept") && !leaks.length, leaks.join());
  await v.page.evaluate(() => localStorage.setItem("dawn-last-visit", String(Date.now() - 3.5 * 86400000)));
  await v.go(LIVE);
  const back = await v.sent();
  check("(cb) a visit three days later keeps the ID and reports return_visit 3", names(back) === "session_start,return_visit" && back.every((e) => e.distinct_id === id && e.properties.is_returning) && back[1].properties.days_since_last === 3, JSON.stringify(back.map((e) => e.properties)).slice(0, 200));

  // ---------- (cc) opting out
  await v.page.evaluate(() => DA.setOptOut(true));
  const out = await v.sent();
  await v.page.evaluate(() => { DA.track("after", {}); dispatchEvent(new ErrorEvent("error", { message: "after opt-out" })); dispatchEvent(new Event("pagehide")); });
  await v.page.waitForTimeout(50);
  const silent = names(await v.sent()) === names(out) && out.at(-1).event === "analytics_optout";
  await v.go(LIVE);
  check("(cc) opt-out: its own event is the last one, the ID is deleted, and it holds after a reload", silent && !(await v.sent()).length && !(await v.ids()).includes("dawn-anon-id"), JSON.stringify([names(out), await v.ids()]));
  await v.ctx.close();
  const dnt = await visitor({ init: () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" }) });
  await dnt.go(LIVE);
  check("(cc) Do-Not-Track: nothing is sent, no ID is stored", !(await dnt.sent()).length && !dnt.posts.length && !(await dnt.ids()).length, JSON.stringify(await dnt.ids()));
  await dnt.ctx.close();

  // ---------- (cd) error events. Handlers are driven with events, so the suite's own page-error watch stays clean.
  const er = await visitor(); await er.go(LIVE);
  await er.page.evaluate(() => {
    const boom = (message, filename = location.origin + "/?token=abc#x") => dispatchEvent(new ErrorEvent("error", { message, error: new Error(message), filename, lineno: 7, colno: 3 }));
    boom(`bad input "my secret words" from jo@example.com card 4111222233334444 at https://x.test/p?token=abc`);
    boom("same"); boom("same");
    dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason: "promise 'typed' 99999" }));
    for (let i = 0; i < 9; i++) boom("flood " + "abcdefghi"[i]);
    dispatchEvent(new Event("error")); // a failed resource is not a script error
  });
  const errs = (await er.sent()).filter((e) => e.event === "error").map((e) => e.properties), text = JSON.stringify(errs);
  check("(cd) an error event drops quoted text, e-mail, long numbers and URL queries", errs.length > 0 && /bad input/.test(text) && !/secret|typed|example\.com|4111|99999|token/.test(text), text.slice(0, 260));
  check("(cd) it says where: path, line, column", errs[0]?.source === "/" && errs[0].line === 7 && errs[0].col === 3 && errs[0].page_path === "/", JSON.stringify(errs[0]));
  check("(cd) the same error is sent once and a flood stops at five", errs.length === 5 && errs.filter((e) => /same/.test(e.message)).length === 1 && errs.filter((e) => e.error_kind === "rejection").length === 1, String(errs.length));
  await er.ctx.close();

  // ---------- (ce) blocked
  const plays = (page) => page.evaluate(() => { Math.random = () => 0.99; document.getElementById("toDuelBtn").click(); const hp = S.beast.hp; document.getElementById("atkLight").click(); DA.flush(); return hp - S.beast.hp; });
  const fb = await visitor({ beacon: "refuse" }); await fb.go(LIVE); await fb.page.evaluate(() => DA.flush()); await fb.page.waitForTimeout(200);
  check("(ce) a refused beacon falls back to one fetch with the same events", fb.posts.length === 1 && JSON.parse(fb.posts[0].body).batch[0].event === "session_start", JSON.stringify(fb.posts).slice(0, 160));
  await fb.ctx.close();
  const down = await visitor({ beacon: "down" }); await down.go(LIVE);
  check("(ce) PostHog blocked: the duel plays", (await plays(down.page)) === 22);
  await down.page.waitForTimeout(200); await down.ctx.close();
  const priv = await visitor({ init: () => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } }) });
  // The stand-in language file needs storage; the real one catches this itself.
  await priv.ctx.route("**/dawn-lang.js", (r) => r.abort());
  await priv.go(LIVE);
  check("(ce) storage blocked on the live host: the duel plays", (await plays(priv.page)) === 22);
  await priv.ctx.close();

  // ---------- (da) language hop
  const hop = await visitor();
  await hop.go("http://localhost/");
  const tag = await hop.page.evaluate(() => { const s = document.querySelector('script[src*="dawn-lang.js"]'), game = [...document.scripts].find((x) => x.textContent.includes('localStorage.getItem("jlyj-lang")'));
    return { sync: !s.async && !s.defer && s.type !== "module", before: !!(s.compareDocumentPosition(game) & Node.DOCUMENT_POSITION_FOLLOWING), key: s.dataset.key, langs: s.dataset.langs.split(",").sort().join(), game: Object.keys(T).sort().join() }; });
  check("(da) the language file blocks, runs before the game, and lists the game's four languages", tag.sync && tag.before && tag.key === "jlyj-lang" && tag.langs === tag.game, JSON.stringify(tag));
  const shown = () => hop.page.evaluate(() => `${S.lang} ${document.documentElement.lang} ${document.getElementById("langSel").value} ${document.querySelector('[data-i18n="tabBench"]').textContent === T[S.lang].tabBench}`);
  for (const l of ["en", "ja", "ko", "zh"]) { await hop.go(`http://localhost/?lang=${l}`); const s = await shown(); check(`(da) arriving with ?lang=${l} shows ${l} from the first render`, s === `${l} ${l === "zh" ? "zh-Hant" : l} ${l} true`, s); }
  await hop.page.selectOption("#langSel", "ko");
  await hop.go("http://localhost/"); const own = await shown();
  await hop.go("http://localhost/?lang=xx"); const junk = await shown();
  check("(da) without ?lang=, or with an unknown one, the player's own choice stays", own.startsWith("ko ") && junk.startsWith("ko "), JSON.stringify([own, junk]));
  await hop.ctx.close();

  // ---------- (ea) first visit by real play
  const nu = await visitor(); await nu.go("http://localhost/");
  const p = nu.page;
  const bench = () => p.evaluate(() => { const seen = (e) => !!e && e.getBoundingClientRect().width > 0; return { view: document.querySelector(".view.active").id, tools: ["#segbar", ".swap", "#chainviz"].filter((q) => seen(document.querySelector(q))).length, glow: [...document.querySelectorAll("#view-bench .coach-glow")].filter(seen).map((e) => e.id || e.className.split(" ")[0]).join() }; });
  await p.evaluate(() => { Math.random = () => 0.99; });
  await p.tap("#toDuelBtn"); await p.tap("#atkLight"); await p.waitForTimeout(900);
  await p.tap('.tab[data-view="bench"]');
  const mid = await bench(); await nu.go("http://localhost/"); const re = await bench();
  check("(ea) leaving or reloading in the middle of the first duel keeps the one-button bench", [mid, re].every((b) => b.view === "view-bench" && b.tools === 0 && b.glow === "toDuelBtn"), JSON.stringify([mid, re]));
  await p.evaluate(() => { Math.random = () => 0.99; });
  await p.tap("#toDuelBtn");
  await p.evaluate(() => { S.hp = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 1 }; renderDuel(); });
  await p.tap("#atkLight"); await p.waitForFunction(() => S.duelOver); await p.waitForSelector("#view-repair.active");
  await p.tap('.tab[data-view="bench"]');
  const lost = { ...(await bench()), win: await p.evaluate(() => S.lastResult.win) };
  check("(ea) a lost first duel opens the bench tools and starts the lessons at the stock", lost.win === false && lost.tools > 0 && lost.glow !== "" && !lost.glow.includes("toDuelBtn"), JSON.stringify(lost));
  await nu.go("http://localhost/");
  check("(ea) and a reload does not take them away", (await bench()).tools > 0);
  const lessons = [];
  const lesson = async () => lessons.push(await p.evaluate(() => ["#plates", ".slots", "#toDuelBtn"].filter((q) => document.querySelector(q).classList.contains("coach-glow")).join()));
  await lesson();
  await p.evaluate(() => __showPanel("plates")); await p.click('#plates [data-plate="p-wood-c"]'); await lesson();
  await p.evaluate(() => __showPanel("slots")); await p.click('#slots [data-move="1"][data-idx="0"]'); await lesson();
  await p.click("#toDuelBtn"); await lesson();
  check("(ea) the lessons then follow the real controls: stock → thread → duel → done", lessons.join("|") === "#plates|.slots|#toDuelBtn|", lessons.join("|"));

  // ---------- (eb) element colours in the effects
  const fx = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), rgb = (css) => { const i = document.createElement("i"); i.style.color = css; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; };
    const root = getComputedStyle(document.documentElement), bad = [], els = [];
    Math.random = () => 0.99;
    for (const pl of PLATES.filter((x) => x.tier === "high")) {
      document.getElementById("pops").innerHTML = "";
      S.slots = [pl.id, null, null, null, null]; S.hp = { 0: 1 }; startDuel(); S.guarding = false; beastTurn();
      const want = rgb(root.getPropertyValue("--el-" + pl.el)), got = [...document.querySelectorAll("#pops .shard")].map((s) => getComputedStyle(s).backgroundColor); els.push(pl.el);
      if (!got.length || got.some((c) => c === "rgba(0, 0, 0, 0)")) bad.push(pl.el + " shard unpainted");
      // the third of four colours is the plate's own element
      document.getElementById("pops").innerHTML = ""; Math.random = () => 0.6; S.hp = { 0: 1 }; startDuel(); beastTurn(); Math.random = () => 0.99;
      if (![...document.querySelectorAll("#pops .shard")].some((s) => getComputedStyle(s).backgroundColor === want)) bad.push(pl.el + " shard not in its element colour");
      S.duelOver = true;
    }
    await wait(1500);
    switchView("bench"); __showPanel("slots"); S.slots = ["p-wood-j", "p-fire-c", "p-earth-j", "p-metal-c", "p-water-j"]; S.hp = {};
    const seen = []; new MutationObserver((rs) => rs.forEach((r) => r.addedNodes.forEach((n) => { if (n.className === "flowdot") seen.push(getComputedStyle(n).backgroundColor); }))).observe(document.getElementById("chainviz"), { childList: true });
    renderBench(); await wait(700);
    const want = ["fire", "earth", "metal", "water"].map((e) => rgb(root.getPropertyValue("--el-" + e)));
    return { els: [...new Set(els)].length, bad, flow: seen.join() === want.join(), seen };
  });
  check("(eb) a breaking plate bursts in its element's colour, for all five", fx.els === 5 && !fx.bad.length, JSON.stringify(fx));
  check("(eb) the light along the chain takes the next element's colour", fx.flow, JSON.stringify(fx.seen));
  await nu.ctx.close();
});
