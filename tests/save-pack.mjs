// Goldenseam — the armour is kept by the shared Dawn Save, and the starter pack gives what its card prints.
//   node tests/save-pack.mjs [--file other.html | --live]
// Fails if broken:
//   (a) a build saved by the old game (jlyj-save-v1) is lost, or its old key changes;
//   (b) a build is not the same after a reload, or a damaged save stops the game or resets it without a word;
//   (c) the card shows before the first duel is over, gives something without the tester unlock, gives other numbers than
//       it prints, comes back after a reload, or can be bought twice; the card does not fit 320px.
import path from "node:path";
import { chromium } from "playwright";

const opt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const file = path.resolve(opt("--file") || new URL("../index.html", import.meta.url).pathname), url = process.argv.includes("--live") ? "https://goldenseam.dawnstudio.app/" : "http://goldenseam.test/";
const KEY = "goldenseam.save", OLD = "jlyj-save-v1";
const old = { v: 1, slots: ["p-fire-j", "p-earth-j", null, "p-metal-j", "p-water-c"], mats: { shard: 21, thread: 4, hide: 7 }, hp: { 0: 30, 1: 42, 3: 11, 4: 22 }, selected: 3, lastResult: { win: true, turns: 9, loot: { shard: 6, thread: 3, hide: 3 } } };
let bad = 0;
const check = (name, ok, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
const same = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
const browser = await chromium.launch(), booted = (page) => page.waitForFunction(() => document.querySelector("#dgsSheet #dawnPack") && window.DawnGlyph);
async function open(seed, init) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://goldenseam.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
  await ctx.addInitScript((kv) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in kv) localStorage.setItem(k, kv[k]); } }, seed);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url); await booted(page);
  return { page, errors, done: () => ctx.close() };
}
const kept = (page) => page.evaluate(() => ({ slots: S.slots, mats: S.mats, hp: S.hp, selected: S.selected, lastResult: S.lastResult }));
const want = { slots: old.slots, mats: old.mats, hp: old.hp, selected: 3, lastResult: old.lastResult };
await Promise.all([
  (async () => {
    const { page, errors, done } = await open({ [OLD]: JSON.stringify(old) });
    same("(a) the old build moves over", await kept(page), want);
    check("(a) the old key is unchanged", await page.evaluate((k) => localStorage.getItem(k), OLD) === JSON.stringify(old));
    check("(b) a healthy save shows no notice", !(await page.$("#saveNotice")));
    await page.evaluate(() => { S.mats.hide = 12; saveGame(); }); await page.reload(); await booted(page);
    same("(b) a reload keeps the newer build, not the old one", await kept(page), { ...want, mats: { ...old.mats, hide: 12 } });
    // (c)
    await page.waitForSelector("#dgsSheet #dawnPack button", { state: "attached" }); await page.tap("#dgsGear");
    const card = await page.evaluate(() => { const b = document.querySelector("#dawnPack button"), r = b.getBoundingClientRect(), s = document.getElementById("dgsSheet");
      return { h: r.height, wide: s.scrollWidth <= s.clientWidth, list: [...document.querySelectorAll("#dawnPack li")].map((l) => l.innerText.replace(/\s+/g, "")) }; });
    check("(c) the card fits 320px with a 44px button", card.h >= 44 && card.wide, card);
    same("(c) the card prints the three items", card.list, ["玉屑×10", "金縷×20", "金縷紋甲片×1"]);
    const before = await kept(page), armour = await page.evaluate(() => computeArmour().total);
    await page.tap("#dawnPack button");
    same("(c) no unlock: nothing given", await kept(page), before);
    check("(c) no unlock: the card says so", /付款未開通/.test(await page.innerText("#dawnPack [role=status]")));
    await page.evaluate(() => localStorage.setItem("dawn-tester-unlock", "1")); await page.tap("#dawnPack button");
    const mats = { shard: 31, thread: 24, hide: 12 };
    same("(c) unlocked: exactly the printed items", (await kept(page)).mats, mats);
    check("(c) the card is gone, sewn plates wear the pattern, defence is unchanged", !(await page.$("#dawnPack button")) && await page.evaluate((n) => getComputedStyle(document.querySelector("#slots .tile:not(.empty)")).borderTopStyle === "double" && computeArmour().total === n, armour));
    await page.reload(); await booted(page); await page.waitForTimeout(1000);
    check("(c) after a reload: still owned, not for sale, items kept", !(await page.$("#dawnPack button")) && await page.evaluate((m) => S.pack && JSON.stringify(S.mats) === m, JSON.stringify(mats)));
    check("no page errors", !errors.length, errors); await done();
  })(),
  (async () => {
    const { page, done } = await open({}); await page.waitForTimeout(1000);
    check("(c) before the first duel there is no pack", !(await page.$("#dawnPack button"))); await done();
  })(),
  (async () => {
    const { v, ...data } = old, { page, errors, done } = await open({ [KEY]: "{broken", [KEY + ".bak"]: JSON.stringify({ v, data }) });
    same("(b) a damaged save falls back to the backup", await kept(page), want);
    check("(b) and says so", /備份/.test(await page.innerText("#saveNotice"))); check("no page errors", !errors.length, errors); await done();
  })(),
  (async () => {
    const { page, errors, done } = await open({}, () => { for (const k of ["getItem", "setItem"]) Storage.prototype[k] = () => { throw new Error("blocked"); }; });
    check("(b) blocked storage: playable, and said out loud", /儲唔到/.test(await page.innerText("#saveNotice")) && await page.evaluate(() => S.slots.filter(Boolean).length === 5));
    await page.evaluate(() => { window.dawnTesterUnlocked = () => true; S.lastResult = { win: false, turns: 1, loot: { shard: 2, thread: 0, hide: 0 } }; }); await page.waitForSelector("#dawnPack button", { state: "attached" });
    const n = await page.evaluate(() => { const was = S.mats.thread; document.querySelector("#dawnPack button").click(); return [S.mats.thread - was, S.pack]; });
    same("(c) a pack that cannot be saved is not given", n, [0, false]); check("no page errors", !errors.length, errors); await done();
  })(),
]).catch((e) => check("suite ran", false, String(e.stack || e)));
await browser.close();
console.log(bad ? `save-pack FAIL (${bad})` : "save-pack ok"); process.exit(bad ? 1 : 0);
