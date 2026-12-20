#!/usr/bin/env node
"use strict";
// node bin/init.js <folder> [--agents claude,codex,gemini,cursor,copilot,windsurf,aider|all] [--force] [--dry-run]
//     sets a harness up in <folder>: the rules, the job list, the role files, the handbook, the tools (in <folder>/harness) and each chosen
//     agent's own instruction file (a marked block; your own text is never touched). Without --agents it asks, or (with no terminal) uses
//     claude and codex. It never overwrites: it stops if a file exists, unless --force (the old copy is kept).
// node bin/init.js --undo <folder>     takes out exactly what init made; a file that someone changed since stays.
const fs = require("fs");
const path = require("path");
const A = require("../lib/agents");
const S = require("../lib/scaffold");

const kit = path.join(__dirname, "..");

// One line from the terminal, read directly so that init stays one plain, synchronous program.
function askLine(question) {
  process.stdout.write(question);
  const buf = Buffer.alloc(1);
  let line = "";
  for (;;) {
    let n = 0;
    try { n = fs.readSync(0, buf, 0, 1, null); } catch { break; }
    if (!n || buf[0] === 10) break;
    if (buf[0] !== 13) line += String.fromCharCode(buf[0]);
  }
  return line.trim();
}

function main(argv, out = console.log, ask = askLine) {
  const args = argv.slice();
  const take = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
  const agentsArg = take("--agents");
  const flags = new Set(args.filter((a) => a.startsWith("--")));
  const folder = args.find((a) => !a.startsWith("--"));
  if (!folder) throw new Error("use: node bin/init.js <folder> [--agents claude,codex,...] [--force] [--dry-run]   or   node bin/init.js --undo <folder>");
  for (const f of flags) if (!["--force", "--dry-run", "--undo"].includes(f)) throw new Error(`I don't know ${f}`);
  if (flags.has("--undo")) {
    const r = S.undo(folder);
    out(`removed ${r.removed.length} files, restored ${r.restored.length}.`);
    for (const f of r.left) out(`left, changed since: ${f}`);
    return 0;
  }
  let agents = agentsArg;
  if (agentsArg === undefined) {
    if (process.stdin.isTTY && process.stdout.isTTY && !flags.has("--dry-run")) {
      out(`Which agents do you use? ${A.NAMES.map((n) => `${n} (${A.AGENTS[n].label})`).join(", ")}`);
      agents = ask(`Names with commas, or "all" [${A.DEFAULT.join(",")}]: `) || A.DEFAULT.join(",");
    } else agents = A.DEFAULT.join(",");
  }
  const r = S.init(kit, folder, { force: flags.has("--force"), dryRun: flags.has("--dry-run"), agents });
  if (r.dryRun) {
    out(`would write ${r.written.length} files and the instruction files of ${r.agents.join(", ")} (${r.blocks.join(", ")})${r.backedUp.length ? `; would keep a copy of ${r.backedUp.length} existing files` : ""}.`);
    if (r.hasHarness) out("This folder already has a harness: a real run stops unless you give --force (or --undo first).");
    if (r.inTheWay.length) out(`in the way: ${r.inTheWay.join(", ")}. A real run stops unless you give --force (a copy of each is kept in .harness/backup).`);
    return 0;
  }
  out(`Harness set up in ${r.target}: ${r.written.length} files, and the instruction files of ${r.agents.join(", ")} (${r.blocks.join(", ")}).`);
  for (const f of r.backedUp) out(`kept a copy of the old ${f} in .harness/backup`);
  for (const m of r.manual) out(`note: ${m}`);
  out("Next: read PROTOCOL.md, fill in FOCUS.md, then `node harness/bin/jobs.js add <feature> <role> \"<job>\" --files a,b --done \"<check>\"`.");
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.log(e.message);
    process.exitCode = 1;
  }
}

module.exports = { main };
