#!/usr/bin/env node
"use strict";
// node bin/watch.js [--root <folder>] [--home <agent home>] [--adapter claude-code|codex]
//     (no more)            print who is working or waiting, once
//     --json               print the state as JSON
//     --serve [--port N]   serve the state at http://127.0.0.1:<port>/state.json (this computer only; default port 3040)
//     --wake [--max-minutes N]   end, and so wake the lead, when something needs it: an agent stuck or waiting, a feature ready or halted;
//                          with improve.on in harness.config.json it also adds self-improvement jobs and ends with IMPROVE lines
// Read-only on the agents' logs. The adapters are in lib/watch: claude-code, and codex (experimental).
const path = require("path");
const W = require("../lib/watch");
const { wakeLoop, parseMinutes, wakeText } = require("../lib/wake");
const improve = require("../lib/improve");
const { serve } = require("../lib/watch/serve");

const args = process.argv.slice(2);
const value = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const root = path.resolve(value("--root") || process.cwd());
const options = () => ({ root, home: value("--home"), adapter: value("--adapter"), now: Date.now() });

async function main() {
  if (args.includes("--wake")) {
    let minutes;
    try { minutes = parseMinutes(args); } catch (e) { console.log(wakeText(root, e.message)); process.exitCode = 1; return; }
    const cfg = () => W.loadConfig(root);
    const reason = await wakeLoop({
      take: () => W.snapshot(options()),
      extra: (s) => improve.run(root, s, Date.now(), cfg().improve),
      leadName: ((cfg().lead || {}).names || ["lead"])[0],
      maxMs: minutes * 60000,
    });
    console.log(wakeText(root, reason));
  } else if (args.includes("--serve")) {
    let latest = null;
    const tick = () => { try { latest = W.snapshot(options()); } catch (e) { console.log(`watch: ${e.message}`); } };
    tick();
    setInterval(tick, 3000).unref();
    const server = await serve({ getState: () => latest, port: Number(value("--port")) || 3040 });
    console.log(`Serving http://127.0.0.1:${server.address().port}/state.json (this computer only). Stop with Ctrl+C.`);
    setInterval(() => {}, 1 << 30); // stay alive
  } else if (args.includes("--json")) {
    console.log(JSON.stringify(W.snapshot(options()), null, 1));
  } else {
    console.log(W.table(W.snapshot(options())));
  }
}

main().catch((e) => { console.log(e.message); process.exitCode = 1; });
