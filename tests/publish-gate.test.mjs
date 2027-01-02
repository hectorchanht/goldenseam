// Goldenseam — publish gate: functions/_middleware.js + _routes.json decide what the live site serves.
// CI runs the shared dawn-publish tool from the network; this pins the same gate offline, before a push.
// Fails if broken:
//   (a) a file the site needs (linked by index.html, 404.html, the manifest or robots.txt) is not on the allowlist
//   (b) an allowlist entry points at nothing
//   (c) any other tracked file (README, tests, .planning, functions, config) gets past the middleware
//   (d) the refusal is not a real 404 page (status, headers, HEAD without a body, the site's own page)
//   (e) a spelling Pages redirects (/index.html, /404.html, a trailing slash) is refused
// No browser, no dependencies: node tests/publish-gate.test.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const fails = [];
const check = (name, bad) => { console.log(`${bad.length ? "FAIL" : "ok  "} ${name}${bad.length ? " — " + bad.join("; ") : ""}`); if (bad.length) fails.push(name); };

// The Pages bundler accepts bare JSON imports, Node does not: inline them, run the rest of the file as shipped.
let src = read("functions/_middleware.js"), inlined = 0;
src = src.replace(/^import (\w+) from '\.\.\/([\w.-]+\.json)';$/gm, (_, name, file) => { inlined++; return `const ${name} = ${read(file)};`; });
if (inlined !== 2) throw new Error(`expected 2 JSON imports in _middleware.js, found ${inlined}`);
const { onRequest } = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));

const host = "https://goldenseam.dawnstudio.app";
async function ask(p, method = "GET") {
  let assetPath = null;
  const res = await onRequest({
    request: new Request(host + p, { method }),
    env: { ASSETS: { fetch: async (u) => { assetPath = new URL(u).pathname; return new Response("SITE 404 PAGE"); } } },
    next: async () => new Response("SERVED"),
  });
  return { status: res.status, body: await res.text(), headers: res.headers, assetPath };
}
const served = async (p) => (await ask(p)).body === "SERVED";
const those = async (list, want) => { const out = []; for (const p of list) if ((await served(p)) !== want) out.push(p); return out; };

const allow = JSON.parse(read("_routes.json")).exclude;
const fileOf = (p) => (p === "/" ? "index.html" : p === "/404" ? "404.html" : p.slice(1));

const needed = new Set(["/", "/404", "/robots.txt"]);
for (const f of ["index.html", "404.html"]) for (const m of read(f).matchAll(/<(?:link|script|img|meta|a)\b[^>]*?\s(?:href|src|content)="([^"]+)"/g)) {
  const v = m[1];
  if (/^(data:|#|mailto:)/.test(v)) continue;
  if (v.startsWith(host + "/")) needed.add(new URL(v).pathname);
  else if (/^\/(?!\/)/.test(v)) needed.add(new URL(v, host).pathname);
}
for (const i of JSON.parse(read("manifest.webmanifest")).icons) needed.add(new URL(i.src, host).pathname);
for (const m of read("robots.txt").matchAll(/^Sitemap:\s*(\S+)/gm)) needed.add(new URL(m[1]).pathname);
check(`(a) the ${needed.size} paths the site links to are on the allowlist`, needed.size < 10 ? [`only ${needed.size} found, the scan is broken`] : [...needed].filter((p) => !allow.includes(p)));
check("(b) every allowlist entry is a real file", allow.filter((p) => !fs.existsSync(path.join(root, fileOf(p)))));

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
const publicFiles = new Set(allow.map(fileOf));
const hidden = tracked.filter((f) => !publicFiles.has(f)).map((f) => "/" + f.split("/").map(encodeURIComponent).join("/"));
check(`(c) the ${hidden.length} repo-only files answer 404`, hidden.length < 10 ? ["too few tracked files, the scan is broken"] : await those(hidden, false));
check("(c) nor do other spellings of them", await those(["/README", "/README.md/", "/readme.md", "/%52EADME.md", "/tests/", "/tests/index.html", "/.git/config", "/functions/_middleware", "/_routes.json?x=/", "//README.md"], false));

const no = await ask("/README.md"), head = await ask("/README.md", "HEAD");
check("(d) refusal: HTTP 404, the site's own page, html, not cached, nosniff", [
  no.status !== 404 && `status ${no.status}`, no.body !== "SITE 404 PAGE" && `body ${no.body}`, no.assetPath !== "/404" && `asset ${no.assetPath}`,
  !/^text\/html/.test(no.headers.get("content-type")) && "content-type", no.headers.get("cache-control") !== "no-store" && "cache-control", no.headers.get("x-content-type-options") !== "nosniff" && "nosniff",
].filter(Boolean));
check("(d) refusal of HEAD: 404 with no body", [head.status !== 404 && `status ${head.status}`, head.body && `body ${head.body}`].filter(Boolean));
check("(e) spellings Pages redirects still pass", await those(["/", "/index.html", "/index", "/404.html", "/404/", "/?utm=x", "/og.png?v=2"], true));

console.log(fails.length ? `\n${fails.length} FAILING` : "\npublish gate holds");
process.exit(fails.length ? 1 : 0);
