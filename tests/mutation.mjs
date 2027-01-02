// Does a suite notice when the page breaks? Applies one small break at a time to a temporary copy of index.html and runs the
// suite on it. Every break must turn the suite red. Not part of `npm test` (several minutes). How to use: tests/README.md
// Usage: node tests/mutation.mjs [suite]      default: arrival
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// suite → [name, text in index.html, replacement]
const BREAKS = {
  arrival: [
    ["host gate off", "if (window.DA && location.hostname === 'goldenseam.dawnstudio.app') DA", "if (window.DA) DA"],
    ["host gate loose", "location.hostname === 'goldenseam.dawnstudio.app'", "/goldenseam/.test(location.hostname)"],
    ["wrong product", "DA.init({ game: 'goldenseam'", "DA.init({ game: 'nighthunt'"],
    ["Do-Not-Track ignored", "navigator.doNotTrack === '1' || window.doNotTrack === '1'", "false"],
    ["IP kept", "$ip: '0.0.0.0',", "$ip: null,"],
    ["$ props allowed", "&& k.charAt(0) !== '$'", ""],
    ["quoted text kept", `.replace(/"[^"]*"|'[^']*'|\`[^\`]*\`/g, '"..."')`, ""],
    ["no error cap", "if (state.errorsSent >= state.errorLimit) return;", ""],
    ["errors repeat", "if (state.errorSeen[key]) return;", ""],
    ["session_end lost", "      flush();\n      state.enabled = false;\n    }", "      state.enabled = false;\n    }"],
    ["opt-out keeps the ID", "      lsSet(lsOff(), '1');\n      lsDel(lsAnon());", "      lsSet(lsOff(), '1');"],
    ["language file deferred", 'dawn-lang.js" data-langs', 'dawn-lang.js" defer data-langs'],
    ["language key wrong", 'data-key="jlyj-lang"></script>', 'data-key="lang"></script>'],
    ["language missing", 'data-langs="zh,en,ja,ko"', 'data-langs="zh,en,ja"'],
    ["a loss does not count", "return !S.lastResult; }", "return !(S.lastResult&&S.lastResult.win); }"],
    ["a started duel counts", "return !S.lastResult; }", "return !S.lastResult&&!S.beast; }"],
    ["element colour typo", "--el-metal:#cfd6da", "--el-metl:#cfd6da"],
    ["wrong flow colour", '"var(--el-"+eb+")"', '"var(--el-"+ea+")"'],
  ],
};

const suite = process.argv[2] || "arrival", breaks = BREAKS[suite];
if (!breaks) { console.error(`no breaks listed for "${suite}"; known: ${Object.keys(BREAKS).join(", ")}`); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), html = fs.readFileSync(path.join(here, "..", "index.html"), "utf8");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "goldenseam-mutation-"));
const run = (file) => new Promise((done) => { let out = ""; const p = spawn(process.execPath, [path.join(here, `${suite}.mjs`), "--file", file]); p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d)); p.on("close", (code) => done({ code, out })); });
const copy = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };

let bad = 0;
try {
  const clean = await run(copy("clean.html", html));
  if (clean.code !== 0) { console.log(`the suite is red on the unbroken page:\n${clean.out}`); bad++; }
  else {
    const queue = breaks.map((b, i) => [i, ...b]);
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let job; (job = queue.shift()); ) {
        const [i, name, from, to] = job;
        if (!html.includes(from)) { bad++; console.log(`STALE  ${name}: its text is no longer in index.html`); continue; }
        const r = await run(copy(`${i}.html`, html.replace(from, () => to))), first = r.out.split("\n").find((l) => l.startsWith("FAIL"));
        if (!first) bad++;
        console.log(`${first ? "caught" : "MISSED"} ${name}${first ? " — " + first.slice(5, 90) : ""}`);
      }
    }));
  }
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `\nmutation: ${bad} not caught` : `\nmutation: all ${breaks.length} caught`);
process.exitCode = bad ? 1 : 0;
