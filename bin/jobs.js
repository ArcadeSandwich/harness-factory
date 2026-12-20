#!/usr/bin/env node
"use strict";
// node bin/jobs.js [--root <folder>] add <feature> <owner> "<job>" --files a,b --done "<check>"
//                                     move <id> <stage> [--force] [--imp IMP-nnn]
//                                     review <id> pass|fail "<note>" [--imp IMP-nnn]
//                                     next <feature> | list [feature]
// The harness folder is --root, or the current folder. Rewrites TRACKER.md after every change.
const fs = require("fs");
const path = require("path");
const J = require("../lib/jobs");
const { renderTracker } = require("../lib/tracker");
const { writeWhole } = require("../lib/write");

function flag(args, name) {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
}

const line = (j) => `${j.id} · ${j.feature} · ${j.stage}${j.rounds ? ` (fix rounds ${j.rounds})` : ""}${j.imp ? ` · ${j.imp}` : ""} · ${j.owner} · ${j.text}`;

function main(argv, out = console.log) {
  const args = argv.slice();
  const root = path.resolve(flag(args, "--root") || process.cwd());
  const JOBS = path.join(root, "jobs.json");
  if (!fs.existsSync(JOBS)) throw new Error(`no jobs.json in ${root}: run init first, or use --root`);
  const cmd = args.shift();
  const writeTracker = () => writeWhole(path.join(root, "TRACKER.md"), renderTracker(J.loadJobs(JOBS).jobs));
  if (cmd === "add") {
    const files = flag(args, "--files");
    const doneWhen = flag(args, "--done");
    const [feature, owner, text] = args;
    out(line(J.addJob(JOBS, { feature, owner, text, files: files ? files.split(",").map((s) => s.trim()).filter(Boolean) : [], doneWhen })));
  } else if (cmd === "move") {
    const imp = flag(args, "--imp");
    const force = args.includes("--force");
    const [id, stage] = args.filter((a) => a !== "--force");
    out(line(J.moveJob(JOBS, id, stage, { force, imp })));
  } else if (cmd === "review") {
    const imp = flag(args, "--imp");
    const [id, verdict, note] = args;
    out(line(J.reviewJob(JOBS, id, verdict, note || "", { imp })));
  } else if (cmd === "next") {
    const j = J.nextJob(J.loadJobs(JOBS).jobs, args[0]);
    out(j ? `${line(j)}\n  files: ${j.files.join(", ")}\n  done when: ${j.doneWhen}` : `nothing left in ${args[0]}`);
    return;
  } else if (cmd === "list") {
    const all = J.loadJobs(JOBS).jobs.filter((j) => !args[0] || j.feature === args[0]);
    for (const j of all) out(line(j));
    if (args[0]) out(`feature ${args[0]}: ${J.featureStatus(all, args[0])}`);
    return;
  } else {
    throw new Error("use add, move, review, next or list (see README.md)");
  }
  writeTracker();
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.log(e.message);
    process.exitCode = 1;
  }
}

module.exports = { main };
