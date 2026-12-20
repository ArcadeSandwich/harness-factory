"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { due, track, run, nextKind, loadHistory, focusLine, usageOk } = require("../lib/improve");
const { wakeLoop } = require("../lib/wake");

const NOW = Date.parse("2026-12-20T12:00:00.000Z");
const min = (n) => new Date(NOW - n * 60000).toISOString();
const CFG = { on: true, idleMinutes: 5, cooldownMinutes: 60, maxOpen: 4, usage: { required: false, stopFiveHour: 80, stopWeekly: 70 }, lanes: ["ui", "ux", "builder"] };
const snap = (agents = { ui: "idle" }, usage = null) => ({ agents: Object.entries(agents).map(([name, state]) => ({ name, state })), usage });
const hist = (idle = { ui: min(10) }, last = {}) => ({ checkedAt: min(0), idleSince: idle, last });
const job = (owner, stage, feature = "self-improve") => ({ id: "J1", feature, owner, stage });
const lanes = (d) => d.map((x) => x.lane);

test("a lane idle for the full time, with nothing against it, is due", () => {
  assert.deepEqual(due(snap(), [], hist(), NOW, CFG), [{ lane: "ui", kind: "optimize" }]);
});

test("every condition, one by one", () => {
  assert.deepEqual(due(snap({ dm: "idle" }), [], hist({ dm: min(10) }), NOW, CFG), [], "not in lanes");
  for (const state of ["working", "asleep", "waiting-lead", "waiting-owner", "stuck"]) assert.deepEqual(due(snap({ ui: state }), [], hist(), NOW, CFG), [], state);
  assert.deepEqual(due(snap(), [], hist({ ui: min(4.9) }), NOW, CFG), [], "idle too short");
  assert.deepEqual(lanes(due(snap(), [], hist({ ui: min(5) }), NOW, CFG)), ["ui"], "exactly idleMinutes");
  assert.deepEqual(due(snap(), [], hist({}), NOW, CFG), [], "no idle time recorded");
  for (const stage of ["planned", "building", "review"]) assert.deepEqual(due(snap(), [job("ui", stage, "other")], hist(), NOW, CFG), [], `open ${stage}`);
  assert.deepEqual(lanes(due(snap(), [job("ui", "ready"), job("ui", "shipped"), job("ux", "building")], hist(), NOW, CFG)), ["ui"], "finished jobs don't count");
  assert.deepEqual(due(snap(), [], hist({ ui: min(10) }, { ui: { at: min(59), kind: "optimize" } }), NOW, CFG), [], "cooldown");
  assert.deepEqual(lanes(due(snap(), [], hist({ ui: min(10) }, { ui: { at: min(60), kind: "optimize" } }), NOW, CFG)), ["ui"], "exactly the cooldown");
  assert.deepEqual(due(snap(), [], hist(), NOW, { ...CFG, on: false }), [], "off");
  assert.deepEqual(due(snap(), [], hist(), NOW, undefined), [], "no config");
});

test("maxOpen: no more once that many self-improvement jobs are open; other features don't count; the room is shared", () => {
  const open = (n) => Array.from({ length: n }, (_, i) => job(`x${i}`, "building"));
  const s = snap({ ui: "idle", ux: "idle", builder: "idle" });
  const h = hist({ ui: min(10), ux: min(10), builder: min(10) });
  assert.deepEqual(due(s, open(4), h, NOW, CFG), []);
  assert.deepEqual(lanes(due(s, open(3), h, NOW, CFG)), ["ui"]);
  assert.deepEqual(lanes(due(s, [...open(2), job("z", "building", "other"), job("z", "ready")], h, NOW, CFG)), ["ui", "ux"]);
});

test("usage is optional: unknown is fine unless required; known figures at a stop line stop it", () => {
  const u = (fiveHour, weekly) => ({ fiveHour, weekly });
  assert.equal(due(snap(undefined, null), [], hist(), NOW, CFG).length, 1);
  assert.deepEqual(due(snap(undefined, null), [], hist(), NOW, { ...CFG, usage: { required: true } }), []);
  assert.deepEqual(due(snap(undefined, u(80, 10)), [], hist(), NOW, CFG), []);
  assert.deepEqual(due(snap(undefined, u(10, 70)), [], hist(), NOW, CFG), []);
  assert.equal(due(snap(undefined, u(79, 69)), [], hist(), NOW, CFG).length, 1);
  assert.equal(due(snap(undefined, u(null, 10)), [], hist(), NOW, CFG).length, 1);
  assert.equal(usageOk(snap(undefined, u(5, 5)), { usage: { required: true } }), true);
  assert.equal(usageOk(snap(undefined, u(85, 5)), { usage: { stopFiveHour: 90 } }), true);
});

test("kinds alternate per lane, starting with optimize", () => {
  assert.equal(nextKind(hist(), "ui"), "optimize");
  assert.equal(nextKind(hist({}, { ui: { at: min(90), kind: "optimize" } }), "ui"), "learn");
  assert.equal(nextKind(hist({}, { ui: { at: min(90), kind: "learn" } }), "ui"), "optimize");
  assert.equal(nextKind(hist({}, { ui: { at: min(90), kind: "learn" } }), "ux"), "optimize");
});

test("track: idle lanes keep their time, others lose it; after a gap in watching nobody counts as idle yet", () => {
  const h = track(hist({ ui: min(10), ux: min(10) }), snap({ ui: "idle", ux: "working", builder: "idle" }), NOW);
  assert.deepEqual(h.idleSince, { ui: min(10), builder: new Date(NOW).toISOString() });
  assert.deepEqual(track({ ...hist(), checkedAt: min(5) }, snap(), NOW).idleSince, { ui: new Date(NOW).toISOString() });
  assert.deepEqual(track({ checkedAt: null, idleSince: { ui: min(10) }, last: {} }, snap(), NOW).idleSince, { ui: new Date(NOW).toISOString() });
});

function folder(jobs = [], focus = "In short: **get better every week**\n") {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-improve-"));
  fs.writeFileSync(path.join(d, "jobs.json"), JSON.stringify({ jobs }));
  fs.writeFileSync(path.join(d, "improve.json"), JSON.stringify(hist()));
  if (focus) fs.writeFileSync(path.join(d, "FOCUS.md"), focus);
  return d;
}
const jobsOf = (d) => JSON.parse(fs.readFileSync(path.join(d, "jobs.json"), "utf8")).jobs;

test("run adds one job per due lane (the lane as owner, no files, the focus on top) and says IMPROVE once", () => {
  const d = folder();
  assert.deepEqual(run(d, snap(), NOW, CFG), ["IMPROVE J1 ui optimize"]);
  const j = jobsOf(d);
  assert.deepEqual([j.length, j[0].feature, j[0].owner, j[0].files, j[0].stage], [1, "self-improve", "ui", [], "planned"]);
  assert.ok(j[0].text.startsWith("FOCUS: get better every week\nSelf-improvement (optimize)"));
  assert.match(j[0].doneWhen, /measured change with tests green and reviewed/);
  assert.match(fs.readFileSync(path.join(d, "TRACKER.md"), "utf8"), /self-improve/);
  assert.deepEqual(run(d, snap(), NOW + 5000, CFG), []);
  assert.deepEqual(run(d, snap(), NOW + 3 * 3600000, CFG), []);
  assert.equal(jobsOf(d).length, 1);
});

test("run: once the job is done and the cooldown has passed the lane gets the other kind, and a missing FOCUS.md still works", () => {
  const d = folder([], null);
  run(d, snap(), NOW, CFG);
  assert.ok(jobsOf(d)[0].text.startsWith("FOCUS: (FOCUS.md missing)\n"));
  const data = { jobs: jobsOf(d) };
  data.jobs[0].stage = "ready";
  fs.writeFileSync(path.join(d, "jobs.json"), JSON.stringify(data));
  const later = NOW + 61 * 60000;
  const lines = [];
  for (let t = later - 6 * 60000; t <= later + 60000; t += 30000) lines.push(...run(d, snap(), t, CFG));
  assert.deepEqual(lines, ["IMPROVE J2 ui learn"]);
  assert.match(jobsOf(d)[1].text, /Self-improvement \(learn\)/);
});

test("run while off writes nothing at all", () => {
  const d = folder();
  const before = fs.readdirSync(d).sort();
  const bytes = (f) => fs.readFileSync(path.join(d, f), "utf8");
  const kept = { jobs: bytes("jobs.json"), history: bytes("improve.json") };
  assert.deepEqual(run(d, snap(), NOW, { ...CFG, on: false }), []);
  assert.deepEqual(fs.readdirSync(d).sort(), before);
  assert.deepEqual({ jobs: bytes("jobs.json"), history: bytes("improve.json") }, kept); // not one byte changed
  assert.equal(jobsOf(d).length, 0);
  assert.equal(loadHistory(d).last.ui, undefined);
});

test("focusLine reads the bold summary fresh each time", () => {
  const d = folder();
  assert.equal(focusLine(d), "FOCUS: get better every week");
  fs.writeFileSync(path.join(d, "FOCUS.md"), "In short: **new focus**\n");
  assert.equal(focusLine(d), "FOCUS: new focus");
  fs.writeFileSync(path.join(d, "FOCUS.md"), "no summary here\n");
  assert.match(focusLine(d), /has no summary line/);
});

test("the wake loop ends with the IMPROVE line, and each job wakes exactly once", async () => {
  const d = folder();
  const take = () => ({ ...snap(), features: [] });
  const reason = await wakeLoop({ take, extra: (s) => run(d, s, NOW, CFG), intervalMs: 5, maxMs: 60000 });
  assert.equal(reason, "IMPROVE J1 ui optimize");
  assert.equal(await wakeLoop({ take, extra: (s) => run(d, s, NOW + 5000, CFG), intervalMs: 5, maxMs: 40 }), "quiet");
  assert.equal(jobsOf(d).length, 1);
});

test("a corrupt improve.json starts the history again", () => {
  const d = folder();
  fs.writeFileSync(path.join(d, "improve.json"), "{ nope");
  assert.deepEqual(loadHistory(d), { checkedAt: null, idleSince: {}, last: {} });
  fs.writeFileSync(path.join(d, "improve.json"), "[1]");
  assert.deepEqual(loadHistory(d), { checkedAt: null, idleSince: {}, last: {} });
});
