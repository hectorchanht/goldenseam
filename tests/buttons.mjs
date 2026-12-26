// One button source (canon conv-676, design lint T36). No browser, no dependencies.
//   node buttons.mjs [--file other.html] [--url https://goldenseam.dawnstudio.app/]
// Fails if broken:
//   (a) an action button (in the markup, or built by a script) does not wear .btn
//   (b) a button wears a .btn-* class that has no rule, so it would show without its look
//   (c) a rule outside the .btn family paints an action button, by its class or by its id
// Tabs, plates, armour slots, beast parts and the segmented bars are their own components, listed in OTHER / GROUPS.
import fs from "node:fs";

const opt = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const url = opt("--url");
let html;
if (url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  html = await res.text();
} else html = fs.readFileSync(opt("--file") || new URL("../index.html", import.meta.url), "utf8");

const OTHER = new Set(["tab", "plate", "slotmain", "partchip"]);
const GROUPS = /\sdata-(p|diff|move)=/; // .segbar, .diffseg, .swap: styled as one group
const VENDOR = /^dawnRedeem/; // shared redeem snippet, styled by its own block
const fails = [];
const check = (name, bad) => { console.log(`${bad.length ? "FAIL" : "ok  "} ${name}${bad.length ? " — " + bad.join("; ") : ""}`); if (bad.length) fails.push(name); };

const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
const buttons = [];
for (const m of html.matchAll(/<button\b[^>]*>/g)) {
  if (GROUPS.test(m[0])) continue;
  buttons.push({ id: m[0].match(/\sid="([^"]+)"/)?.[1] || "", classes: (m[0].match(/\sclass="([^"]*)"/)?.[1] || "").split(/\s+/).filter(Boolean) });
}
for (const m of html.matchAll(/(\w+)\s*=\s*document\.createElement\("button"\)/g)) {
  const after = html.slice(m.index, m.index + 300);
  buttons.push({ id: after.match(new RegExp(`\\b${m[1]}\\.id="([^"]+)"`))?.[1] || "", classes: (after.match(new RegExp(`\\b${m[1]}\\.className="([^"]*)"`))?.[1] || "").split(/\s+/).filter(Boolean) });
}
const action = buttons.filter((b) => !VENDOR.test(b.id) && !b.classes.some((c) => OTHER.has(c)));
const name = (b) => (b.id ? "#" + b.id : "") + b.classes.map((c) => "." + c).join("") || "a button with no class";

check(`(a) all ${action.length} action buttons wear .btn`, action.length < 9 ? [`only ${action.length} found, the scan is broken`] : action.filter((b) => !b.classes.includes("btn")).map(name));

const family = (c) => /^btn(-|$)/.test(c);
const ruled = new Set([...css.matchAll(/\.(btn[\w-]*)/g)].map((m) => m[1]));
check("(b) every .btn class in use has a rule", [...new Set(action.flatMap((b) => b.classes))].filter((c) => family(c) && !ruled.has(c)));

const PAINT = /(^|;)\s*(background(-color|-image)?|border(-(top|right|bottom|left))?(-color|-width|-style)?|box-shadow)\s*:/;
const worn = new Set(action.flatMap((b) => b.classes).filter((c) => !family(c))), ids = new Set(action.map((b) => b.id).filter(Boolean));
const stray = [];
for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  if (!PAINT.test(m[2])) continue;
  for (const sel of m[1].split(",")) {
    const last = sel.trim().split(/[\s>+~]+/).pop(), own = [...last.matchAll(/\.([\w-]+)/g)].map((x) => x[1]), id = last.match(/#([\w-]+)/)?.[1];
    const base = own.some(family) && (sel.trim() !== last || own.some((c) => !family(c)) || id);
    if (base || ids.has(id) || own.some((c) => worn.has(c)) || /^button(?![\w-])/.test(last) && sel.trim() === last) stray.push(sel.trim());
  }
}
check("(c) only the .btn family paints an action button", stray);

console.log(fails.length ? `\n${fails.length} FAILING` : "\none button source");
process.exit(fails.length ? 1 : 0);
