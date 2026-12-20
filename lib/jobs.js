"use strict";
// The jobs list (jobs.json): every job of every feature, its stage, and the review gate.
// One job at a time per feature. A fix loop stops after two fix rounds. A self-improvement job becomes ready only with the id
// of its improvement record (IMP gate).
const fs = require("fs");
const path = require("path");
const { writeWhole } = require("./write");
const R = require("./records");

const STAGES = ["planned", "building", "review", "ready", "shipped", "halted"];
const DONE = ["ready", "shipped"];
const OPEN = ["planned", "building", "review"];
const MAX_FIX_ROUNDS = 2;
const SELF_IMPROVE = "self-improve"; // the feature that self-improvement jobs belong to
const IMP = /^IMP-\d+$/;

const now = () => new Date().toISOString();

function loadJobs(file) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  return { jobs: Array.isArray(data.jobs) ? data.jobs : [] };
}

function saveJobs(file, data) {
  writeWhole(file, JSON.stringify(data, null, 1) + "\n");
}

function find(data, id) {
  const j = data.jobs.find((x) => x.id === id);
  if (!j) throw new Error(`no job ${id}`);
  return j;
}

function note(j, line) {
  j.updated = now();
  j.notes.push(`${j.updated.slice(0, 16).replace("T", " ")} ${line}`);
}

// allowNoFiles: self-improvement jobs name no files (the agent picks its own small target).
function addJob(file, { feature, owner, text, files, doneWhen, allowNoFiles = false }) {
  if (!feature || !owner || !text) throw new Error("a job needs a feature, an owner and what to do");
  if (!Array.isArray(files) || (files.length === 0 && !allowNoFiles)) throw new Error("a job needs its files: the only files it may change");
  if (!doneWhen || !String(doneWhen).trim()) throw new Error("a job needs its done-when check");
  const data = loadJobs(file);
  const n = data.jobs.reduce((m, j) => Math.max(m, Number(String(j.id).slice(1)) || 0), 0) + 1;
  const j = { id: `J${n}`, feature, owner, text, files, doneWhen: String(doneWhen), stage: "planned", rounds: 0, notes: [], updated: "" };
  note(j, "added");
  data.jobs.push(j);
  saveJobs(file, data);
  return j;
}

// The gate checks the record itself, not only its name: handbook/records/IMP-nnn-*.md beside the job file must exist and pass `improve check`.
function requireImp(file, j, imp) {
  if (imp && !IMP.test(imp)) throw new Error(`${imp} is not an improvement record id; use IMP-nnn`);
  if (imp) {
    const dir = path.join(path.dirname(file), "handbook", "records");
    const rec = R.loadAll(dir).find((r) => r.data.id === imp);
    if (!rec) throw new Error(`no improvement record ${imp} in handbook/records: write it first (improve add)`);
    const problems = R.checkAll(dir).filter((m) => m.startsWith(`${rec.file}:`) || m.startsWith(`${imp} `));
    if (problems.length) throw new Error(`${imp} does not pass improve check: ${problems.join("; ")}`);
  }
  if (j.feature === SELF_IMPROVE && !imp) throw new Error(`${j.id} is a self-improvement job: it becomes ready only with its improvement record (--imp IMP-nnn)`);
}

// The one-job-at-a-time rule: a job may not start building while another job of its feature is building or in review.
function moveJob(file, id, stage, { force, imp } = {}) {
  if (!STAGES.includes(stage)) throw new Error(`no stage ${stage}; use ${STAGES.join(", ")}`);
  const data = loadJobs(file);
  const j = find(data, id);
  if (stage === "ready") requireImp(file, j, imp);
  if (!force) {
    // Ready only through a passed review, shipped only from ready.
    if (stage === "ready") throw new Error(`${id} becomes ready only through a passed review (review ${id} pass), or use --force.`);
    if (stage === "shipped" && j.stage !== "ready") throw new Error(`${id} is ${j.stage}; only a ready job ships.`);
    if (stage === "building" || stage === "review") {
      const busy = data.jobs.find((x) => x.id !== id && x.feature === j.feature && (x.stage === "building" || x.stage === "review"));
      if (busy) throw new Error(`One job at a time: ${busy.id} is still ${busy.stage}. Finish it first, or use --force.`);
    }
  }
  j.stage = stage;
  if (imp) j.imp = imp;
  note(j, `moved to ${stage}${force ? " (forced)" : ""}${imp ? ` (${imp})` : ""}`);
  saveJobs(file, data);
  return j;
}

// A pass makes the job ready; a fail sends it back for a fix round; the third fail halts it for the lead.
function reviewJob(file, id, verdict, noteText = "", { imp } = {}) {
  if (verdict !== "pass" && verdict !== "fail") throw new Error("a review is pass or fail");
  const data = loadJobs(file);
  const j = find(data, id);
  if (j.stage !== "review") throw new Error(`${id} is ${j.stage}, not in review`);
  if (verdict === "pass") { requireImp(file, j, imp); j.stage = "ready"; if (imp) j.imp = imp; }
  else if (j.rounds >= MAX_FIX_ROUNDS) j.stage = "halted";
  else { j.rounds += 1; j.stage = "building"; }
  note(j, `review ${verdict}${noteText ? `: ${noteText}` : ""}`);
  saveJobs(file, data);
  return j;
}

function featureStatus(jobs, feature) {
  const mine = jobs.filter((j) => j.feature === feature);
  if (mine.some((j) => j.stage === "halted")) return "halted";
  if (mine.length && mine.every((j) => DONE.includes(j.stage))) return "ready";
  return "open";
}

function nextJob(jobs, feature) {
  return jobs.find((j) => j.feature === feature && !DONE.includes(j.stage)) || null;
}

module.exports = { STAGES, OPEN, SELF_IMPROVE, loadJobs, saveJobs, addJob, moveJob, reviewJob, featureStatus, nextJob };
