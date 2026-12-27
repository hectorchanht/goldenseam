// Ruling guard (Hector 2026-11-30, 系列總名定案, commit e58f08e): the JadeFall series name comes first, the game name after,
// in <title>, og:title, twitter:title, the manifest name / description, and the README intro.
//   node series-label.mjs [--url https://goldenseam.dawnstudio.app/]   (no browser, no dependencies)
// With --url the page and manifest are read from the site; the README is always read from this repo.
import fs from "node:fs";

const LABEL = "JadeFall 系列 — 金縷玉甲 Goldenseam";
const at = process.argv.indexOf("--url");
const site = at > 0 ? process.argv[at + 1] : null;
const local = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const load = async (f) => {
  if (!site) return local(f);
  const res = await fetch(new URL(f === "index.html" ? "./" : f, site));
  if (!res.ok) throw new Error(`${res.url} answered ${res.status}`);
  return res.text();
};

const fails = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fails.push(name); };
// Exactly one tag may carry each title, so a second (older) one cannot slip in beside it.
const only = (name, values) => check(`${name} is "${LABEL}"`, values.length === 1 && values[0] === LABEL, JSON.stringify(values));

const html = (await load("index.html")).replace(/<!--[\s\S]*?-->/g, "");
const head = html.slice(0, html.search(/<\/head>/i));
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`, "i"))?.[2];
const metas = (key) => (head.match(/<meta\b[^>]*>/gi) || []).filter((t) => (attr(t, "property") || attr(t, "name")) === key).map((t) => attr(t, "content"));

only("<title>", [...head.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => m[1].trim()));
only("og:title", metas("og:title"));
only("twitter:title", metas("twitter:title"));
check("no script rewrites document.title", !/document\.title\s*=(?!=)/.test(html));

const man = JSON.parse(await load("manifest.webmanifest"));
only("manifest name", [man.name]);
check("manifest description starts with the series name", /^JadeFall 系列/.test(man.description || ""), man.description);

// README.md is the Traditional Chinese default, README.en.md the English text beside it; the language switcher sits above the intro.
for (const f of ["README.md", "README.en.md"]) {
  const intro = local(f).split("\n").slice(1).find((l) => l.trim() && !l.startsWith("**[繁體中文](README.md)")) || "";
  check(`${f} intro (first line under the heading and the language switcher) opens with the series and spells the label`, intro.startsWith("**JadeFall series (玉降系列)**") && intro.includes(LABEL), intro.slice(0, 80));
}

console.log(fails.length ? `\n${fails.length} FAILED` : "\nall passed");
process.exit(fails.length ? 1 : 0);
