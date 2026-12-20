"use strict";
// Self-improvement wakes (optional). An agent that has sat idle for a while, owns no open job and hasn't had one lately gets a small
// job: "optimize" or "learn", alternating. due() is pure; track() keeps who has been idle since when; run() adds the jobs and says
// which wake the lead. improve.json holds the history. See PROTOCOL.md, "Self-improvement mode".
const fs = require("fs");
const path = require("path");
const { loadJobs, addJob, OPEN, SELF_IMPROVE } = require("./jobs");
const { renderTracker } = require("./tracker");
const { writeWhole } = require("./write");

const DONE_WHEN = "a measured change with tests green and reviewed, or a handbook record accepted by the librarian";
const GAP_MS = 60000; // a watcher that wasn't looking this long may have missed the agent working

const TEXT = {
  optimize: (focus) => `${focus}\nSelf-improvement (optimize): make something in your own files faster, cheaper or better, measured: measure it, change it, measure again, keep the tests green. Use a branch. No helpers. End with an improvement record. Report DONE in a few lines.`,
  learn: (focus) => `${focus}\nSelf-improvement (learn): research a tool, language or technique the team hasn't tried, read-only, and write it up as an improvement record or a note for the librarian, with a small safe trial if possible. No installs without the owner's yes. No helpers. Report DONE in a few lines.`,
};

const emptyHistory = () => ({ checkedAt: null, idleSince: {}, last: {} });
const ms = (iso) => (iso ? Date.parse(iso) : NaN);

function loadHistory(root) {
  try {
    const h = JSON.parse(fs.readFileSync(path.join(root, "improve.json"), "utf8"));
    if (!h || typeof h !== "object" || Array.isArray(h)) return emptyHistory();
    return { checkedAt: h.checkedAt || null, idleSince: h.idleSince || {}, last: h.last || {} };
  } catch {
    return emptyHistory();
  }
}

// FOCUS.md's one-line summary ("In short: **...**"), read fresh, as "FOCUS: ...".
function focusLine(root) {
  let text;
  try { text = fs.readFileSync(path.join(root, "FOCUS.md"), "utf8"); } catch { return "FOCUS: (FOCUS.md missing)"; }
  const line = text.split(/\r?\n/).find((l) => /^In short:/i.test(l.trim()));
  const m = line && line.match(/\*\*(.+?)\*\*/);
  return m ? `FOCUS: ${m[1].trim()}` : "FOCUS: (FOCUS.md has no summary line)";
}

// The history after this snapshot: an agent that is idle keeps (or gets) its idleSince; any other state clears it. After a gap in
// watching, nobody counts as idle yet.
function track(history, snapshot, now) {
  const gap = !history.checkedAt || now - ms(history.checkedAt) > GAP_MS;
  const idleSince = {};
  for (const a of snapshot.agents || []) {
    if (a.state !== "idle") continue;
    idleSince[a.name] = (!gap && history.idleSince[a.name]) || new Date(now).toISOString();
  }
  return { ...history, checkedAt: new Date(now).toISOString(), idleSince };
}

const nextKind = (history, lane) => ((history.last[lane] && history.last[lane].kind) === "optimize" ? "learn" : "optimize");

// Usage figures are optional: { fiveHour, weekly } in percent. If they are required and missing, nothing is due; if present and
// at a stop line, nothing is due.
function usageOk(snapshot, cfg) {
  const u = cfg.usage || {};
  const x = snapshot.usage;
  const known = (v) => Number.isFinite(v);
  if (!x || (!known(x.fiveHour) && !known(x.weekly))) return !u.required;
  if (known(x.fiveHour) && x.fiveHour >= (u.stopFiveHour ?? 80)) return false;
  if (known(x.weekly) && x.weekly >= (u.stopWeekly ?? 70)) return false;
  return true;
}

// The lanes due a job now: [{ lane, kind }] in cfg.lanes order. Nothing when off, or usage is too high (or unknown and required).
function due(snapshot, jobs, history, now, cfg) {
  if (!cfg || !cfg.on || !usageOk(snapshot, cfg)) return [];
  let room = cfg.maxOpen - jobs.filter((j) => j.feature === SELF_IMPROVE && OPEN.includes(j.stage)).length;
  const out = [];
  for (const lane of cfg.lanes || []) {
    if (room <= 0) break;
    const a = (snapshot.agents || []).find((x) => x.name === lane);
    if (!a || a.state !== "idle") continue;
    const since = ms(history.idleSince[lane]);
    if (!Number.isFinite(since) || now - since < cfg.idleMinutes * 60000) continue;
    if (jobs.some((j) => j.owner === lane && OPEN.includes(j.stage))) continue;
    const last = history.last[lane] && ms(history.last[lane].at);
    if (Number.isFinite(last) && now - last < cfg.cooldownMinutes * 60000) continue;
    out.push({ lane, kind: nextKind(history, lane) });
    room--;
  }
  return out;
}

// One tick: track, add a job for each lane due, remember it. The wake lines are "IMPROVE <job id> <lane> <kind>", one per job and
// only on the tick that made it. Nothing is read or written while improve.on is false.
function run(root, snapshot, now, cfg) {
  if (!cfg || !cfg.on) return [];
  const jobsFile = path.join(root, "jobs.json");
  const focus = focusLine(root);
  let history = track(loadHistory(root), snapshot, now);
  const lines = [];
  for (const { lane, kind } of due(snapshot, loadJobs(jobsFile).jobs, history, now, cfg)) {
    const job = addJob(jobsFile, { feature: SELF_IMPROVE, owner: lane, text: TEXT[kind](focus), files: [], doneWhen: DONE_WHEN, allowNoFiles: true });
    history = { ...history, last: { ...history.last, [lane]: { at: new Date(now).toISOString(), kind } } };
    lines.push(`IMPROVE ${job.id} ${lane} ${kind}`);
  }
  writeWhole(path.join(root, "improve.json"), JSON.stringify(history, null, 1) + "\n");
  if (lines.length) writeWhole(path.join(root, "TRACKER.md"), renderTracker(loadJobs(jobsFile).jobs));
  return lines;
}

module.exports = { due, track, run, nextKind, loadHistory, focusLine, usageOk, DONE_WHEN };
