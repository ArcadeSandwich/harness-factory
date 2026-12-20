"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const J = require("../lib/jobs");
const R = require("../lib/records");
const { renderTracker, ONE_AT_A_TIME } = require("../lib/tracker");

const fresh = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-jobs-")); const f = path.join(d, "jobs.json"); fs.writeFileSync(f, JSON.stringify({ jobs: [] })); return f; };
const job = (feature = "f", text = "do a thing") => ({ feature, owner: "builder", text, files: ["a.js"], doneWhen: "node --test a.test.js passes" });
const toReview = (f, id) => { J.moveJob(f, id, "building"); J.moveJob(f, id, "review"); };

test("adds a job as planned with id J1, then J2", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  const b = J.addJob(f, job("f", "another"));
  assert.deepEqual([a.id, b.id, a.stage, a.rounds], ["J1", "J2", "planned", 0]);
  assert.equal(J.loadJobs(f).jobs.length, 2);
});

test("review pass moves review to ready; review fail goes back to building and counts a round", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  toReview(f, a.id);
  const r = J.reviewJob(f, a.id, "fail", "missing test");
  assert.deepEqual([r.stage, r.rounds], ["building", 1]);
  J.moveJob(f, a.id, "review");
  assert.equal(J.reviewJob(f, a.id, "pass", "fine").stage, "ready");
});

test("the third failed review halts the job for the lead", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  toReview(f, a.id);
  J.reviewJob(f, a.id, "fail", "one");
  J.moveJob(f, a.id, "review");
  J.reviewJob(f, a.id, "fail", "two");
  J.moveJob(f, a.id, "review");
  const r = J.reviewJob(f, a.id, "fail", "three");
  assert.deepEqual([r.stage, r.rounds], ["halted", 2]);
});

test("a review needs the job to be in review, and a verdict", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  assert.throws(() => J.reviewJob(f, a.id, "pass", "x"), /review/);
  toReview(f, a.id);
  assert.throws(() => J.reviewJob(f, a.id, "maybe", "x"), /pass or fail/);
  assert.throws(() => J.reviewJob(f, "J99", "pass", "x"), /no job J99/);
});

test("a feature is ready only when every job is ready, and halted when one is halted", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  const b = J.addJob(f, job("f", "b"));
  toReview(f, a.id);
  J.reviewJob(f, a.id, "pass", "ok");
  assert.equal(J.featureStatus(J.loadJobs(f).jobs, "f"), "open");
  toReview(f, b.id);
  J.reviewJob(f, b.id, "pass", "ok");
  assert.equal(J.featureStatus(J.loadJobs(f).jobs, "f"), "ready");
  const all = J.loadJobs(f);
  all.jobs[1].stage = "halted";
  assert.equal(J.featureStatus(all.jobs, "f"), "halted");
});

test("a job needs its files and its done-when; no files only when asked", () => {
  const f = fresh();
  assert.throws(() => J.addJob(f, { ...job(), files: [] }), /files/);
  assert.throws(() => J.addJob(f, { ...job(), doneWhen: " " }), /done/);
  assert.throws(() => J.addJob(f, { ...job(), text: "" }), /feature, an owner/);
  assert.deepEqual(J.addJob(f, { ...job(), files: [], allowNoFiles: true }).files, []);
});

test("one job at a time in a feature; another feature may build alongside; --force overrides", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  const b = J.addJob(f, job("f", "b"));
  const c = J.addJob(f, job("g"));
  J.moveJob(f, a.id, "building");
  assert.throws(() => J.moveJob(f, b.id, "building"), /One job at a time/);
  assert.equal(J.moveJob(f, c.id, "building").stage, "building");
  assert.equal(J.moveJob(f, b.id, "building", { force: true }).stage, "building");
});

test("ready only through a review unless forced; shipped only from ready", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  J.moveJob(f, a.id, "building");
  assert.throws(() => J.moveJob(f, a.id, "ready"), /review/);
  assert.throws(() => J.moveJob(f, a.id, "shipped"), /only a ready job ships/);
  assert.equal(J.moveJob(f, a.id, "ready", { force: true }).stage, "ready");
  assert.equal(J.moveJob(f, a.id, "shipped").stage, "shipped");
  assert.throws(() => J.moveJob(f, a.id, "nonsense"), /no stage/);
});

test("nextJob is the first job not ready", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  const b = J.addJob(f, job("f", "b"));
  toReview(f, a.id);
  J.reviewJob(f, a.id, "pass", "ok");
  assert.equal(J.nextJob(J.loadJobs(f).jobs, "f").id, b.id);
  assert.equal(J.nextJob(J.loadJobs(f).jobs, "none"), null);
});

test("writes are whole: no temp file is left", () => {
  const f = fresh();
  J.addJob(f, job());
  assert.deepEqual(fs.readdirSync(path.dirname(f)).filter((n) => n.endsWith(".tmp")), []);
  assert.doesNotThrow(() => JSON.parse(fs.readFileSync(f, "utf8")));
});

// The IMP gate. A record is real: handbook/records/IMP-nnn-*.md next to jobs.json, and it passes `improve check`.
const rec = (f) => R.add(path.join(path.dirname(f), "handbook", "records"), {
  title: "Read again only after a change", roles: ["builder"], problem: "p", change: "c", why: "w", before: "b", after: "a", measured: "m",
  who: "builder", proof: "seen", scope: "any-team", rule: "Read again only after a change.",
}).id;
const selfImprove = (f) => { const a = J.addJob(f, { ...job(J.SELF_IMPROVE), files: [], allowNoFiles: true }); toReview(f, a.id); return a; };

test("IMP gate: a self-improve job's passed review needs an IMP id, and stores it", () => {
  const f = fresh();
  const a = selfImprove(f);
  assert.throws(() => J.reviewJob(f, a.id, "pass", "fine"), /IMP-nnn/);
  assert.throws(() => J.reviewJob(f, a.id, "pass", "fine", { imp: "imp-1" }), /IMP-nnn/);
  assert.throws(() => J.reviewJob(f, a.id, "pass", "fine", { imp: "IMP-" }), /IMP-nnn/);
  assert.throws(() => J.reviewJob(f, a.id, "pass", "fine", { imp: "IMP-012" }), /no improvement record IMP-012/); // a well-formed id of nothing
  assert.equal(J.loadJobs(f).jobs[0].stage, "review"); // the refusals changed nothing
  const id = rec(f);
  const r = J.reviewJob(f, a.id, "pass", "fine", { imp: id });
  assert.deepEqual([r.stage, r.imp], ["ready", id]);
});

test("IMP gate: a record that exists but fails improve check does not open the gate", () => {
  const f = fresh();
  const a = selfImprove(f);
  const dir = path.join(path.dirname(f), "handbook", "records");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "IMP-005-broken.md"), ["---", "id: IMP-005", "---", ""].join("\n"));
  assert.throws(() => J.reviewJob(f, a.id, "pass", "fine", { imp: "IMP-005" }), /does not pass improve check/);
  assert.throws(() => J.moveJob(f, a.id, "ready", { force: true, imp: "IMP-005" }), /does not pass improve check/);
  assert.equal(J.loadJobs(f).jobs[0].stage, "review");
});

test("IMP gate: a failed review needs no IMP id; moving to ready refuses without one, even forced", () => {
  const f = fresh();
  const a = selfImprove(f);
  assert.throws(() => J.moveJob(f, a.id, "ready", { force: true }), /IMP-nnn/);
  assert.throws(() => J.moveJob(f, a.id, "ready"), /IMP-nnn/);
  const id = rec(f);
  assert.equal(J.moveJob(f, a.id, "ready", { force: true, imp: id }).imp, id);
  const g = selfImprove(f);
  assert.equal(J.reviewJob(f, g.id, "fail", "no").stage, "building");
});

test("IMP gate: other features need no IMP id, and keep one if given", () => {
  const f = fresh();
  const a = J.addJob(f, job());
  toReview(f, a.id);
  assert.equal(J.reviewJob(f, a.id, "pass", "fine").stage, "ready");
  const b = J.addJob(f, job("g"));
  toReview(f, b.id);
  assert.throws(() => J.reviewJob(f, b.id, "pass", "fine", { imp: "IMP-3" }), /no improvement record IMP-3/); // a given id must be real for any feature
  const id = rec(f);
  assert.equal(J.reviewJob(f, b.id, "pass", "fine", { imp: id }).imp, id);
});

test("the tracker: the one-job rule on top, the current job marked, open features first, an IMP id shown", () => {
  const j = (id, feature, stage, extra = {}) => ({ id, feature, owner: "builder", text: `job ${id}`, files: ["a.js"], doneWhen: "tests pass", stage, rounds: 0, notes: [], ...extra });
  const md = renderTracker([j("J1", "done", "ready", { imp: "IMP-012" }), j("J2", "open", "building"), j("J3", "open", "planned")]);
  assert.equal(md.split("\n").find((l) => l.startsWith("**")), ONE_AT_A_TIME);
  assert.ok(md.indexOf("## open") < md.indexOf("## done"));
  assert.match(md.split("\n").find((l) => l.includes("J1")), /\[x\].*IMP-012/);
  assert.match(md.split("\n").find((l) => l.includes("J2")), /◀ current/);
  assert.doesNotMatch(md.split("\n").find((l) => l.includes("J3")), /current/);
  assert.match(renderTracker([]), /no jobs yet/);
});

test("the command line works on --root, writes TRACKER.md, and refuses a folder with no jobs.json", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-jobs-cli-"));
  const cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, "..", "bin", "jobs.js"), "--root", d, ...a], { encoding: "utf8" });
  assert.match(cli("list").stdout, /no jobs.json/);
  fs.writeFileSync(path.join(d, "jobs.json"), JSON.stringify({ jobs: [] }));
  assert.match(cli("add", "f", "builder", "do it", "--files", "a.js", "--done", "tests pass").stdout, /^J1 · f · planned · builder · do it/);
  assert.match(fs.readFileSync(path.join(d, "TRACKER.md"), "utf8"), /J1 · do it/);
  cli("move", "J1", "building");
  assert.match(cli("move", "J1", "ready").stdout, /review/); // refused
  assert.match(cli("next", "f").stdout, /files: a.js\n  done when: tests pass/);
  assert.match(cli("list", "f").stdout, /feature f: open/);
  assert.equal(cli("bogus").status, 1);
  const bad = cli("add", "f", "builder", "x", "--done", "y");
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /files/);
});
