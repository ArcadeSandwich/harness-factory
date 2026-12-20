#!/usr/bin/env node
"use strict";
// node bin/agents.js build [--root <folder>] [--agents claude,codex,gemini,cursor,copilot,windsurf,aider|all]
//     writes each chosen agent's own instruction file from <root>/agents/rules.md (the one source). A person's own text in a file is never touched.
// node bin/agents.js check [--root <folder>] [--agents ...]
//     fails (exit 1) when a file the kit made differs from agents/rules.md, or an agent you use has no file.
// node bin/agents.js list       the agents, their files and what they are called
// The agents are --agents, else "instructionFiles" in harness.config.json, else claude and codex.
const fs = require("fs");
const path = require("path");
const A = require("../lib/agents");

function flag(args, name) {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
}

function chosen(root, given) {
  if (given) return A.parseAgents(given);
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(root, "harness.config.json"), "utf8"));
    if (Array.isArray(cfg.instructionFiles) && cfg.instructionFiles.length) return A.parseAgents(cfg.instructionFiles);
  } catch {}
  return A.DEFAULT.slice();
}

function main(argv, out = console.log) {
  const args = argv.slice();
  const root = path.resolve(flag(args, "--root") || process.cwd());
  const given = flag(args, "--agents");
  const cmd = args.shift();
  if (cmd === "build") {
    const r = A.build(root, chosen(root, given));
    for (const f of r.wrote) out(`wrote ${f}`);
    for (const m of r.manual) out(`note: ${m}`);
    return 0;
  }
  if (cmd === "check") {
    const problems = A.check(root, chosen(root, given));
    for (const p of problems) out(p);
    out(problems.length ? `${problems.length} problem(s)` : "every instruction file matches agents/rules.md");
    return problems.length ? 1 : 0;
  }
  if (cmd === "list") {
    for (const [name, a] of Object.entries(A.AGENTS)) out(`${name.padEnd(9)} ${a.label.padEnd(15)} ${a.files.map((f) => f.path).join(", ")}`);
    return 0;
  }
  throw new Error("use build, check or list (see README.md)");
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.log(e.message);
    process.exitCode = 1;
  }
}

module.exports = { main, chosen };
