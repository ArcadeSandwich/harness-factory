"use strict";
// TRACKER.md, written from jobs.json after every change (never by hand): the list the lead reads, with the one-job-at-a-time
// rule at the top.
const { featureStatus, nextJob } = require("./jobs");

const ONE_AT_A_TIME = "**One job at a time.** Finish the current job, get it confirmed by its reviewer, mark it, then start the next one down the list. Never two at once.";

function renderTracker(jobs) {
  const features = [...new Set(jobs.map((j) => j.feature))];
  const order = { halted: 0, open: 1, ready: 2 };
  features.sort((a, b) => order[featureStatus(jobs, a)] - order[featureStatus(jobs, b)]);
  const out = ["# Tracker", "", ONE_AT_A_TIME, "", "Written by `node harness/bin/jobs.js` from jobs.json; never edit by hand. Stages: planned, building, review, ready, shipped, halted.", ""];
  if (!features.length) out.push("(no jobs yet)", "");
  for (const f of features) {
    const mine = jobs.filter((j) => j.feature === f);
    const current = nextJob(jobs, f);
    out.push(`## ${f} · ${featureStatus(jobs, f)}`, "");
    for (const j of mine) {
      const ticked = j.stage === "ready" || j.stage === "shipped" ? "x" : " ";
      const mark = current && current.id === j.id ? " ◀ current" : "";
      const imp = j.imp ? ` · ${j.imp}` : "";
      const rounds = j.rounds ? ` · fix rounds ${j.rounds}` : "";
      out.push(`- [${ticked}] ${j.id} · ${j.text} · ${j.owner} · ${j.stage}${rounds}${imp}${mark}`);
      out.push(`  files: ${j.files.join(", ")} · done when: ${j.doneWhen}`);
    }
    out.push("");
  }
  return out.join("\n");
}

module.exports = { renderTracker, ONE_AT_A_TIME };
