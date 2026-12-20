"use strict";
// The --wake loop: take a snapshot every few seconds and end, with the reasons, as soon as something needs the lead; end "quiet"
// after the time limit; end with the error after too many failures in a row. Never throws. The text always starts with the focus.
const { focusLine } = require("./improve");

const NEEDS_LEAD = ["stuck", "waiting-lead", "waiting-owner"];
const FEATURE_NEEDS = ["ready", "halted"];

// A "waiting-lead" agent wakes the lead only for a message newer than the lead's own last activity: one the lead has been active
// since has been seen, however often the agent's state flaps. Unknown times wake as before.
function seenByLead(a, lead) {
  const sent = a.msgAt ? Date.parse(a.msgAt) : NaN;
  const last = lead && lead.since ? Date.parse(lead.since) : NaN;
  return Number.isFinite(sent) && Number.isFinite(last) && sent <= last;
}

// One plain line per change that needs the lead. The first snapshot is the baseline and never wakes, and the lead's own state never
// wakes the lead.
function wakeReasons(prev, next, leadName = "lead") {
  if (!prev) return [];
  const out = [];
  const lead = next.agents.find((a) => a.name === leadName || a.role === "leader");
  for (const a of next.agents) {
    if (lead && a.name === lead.name) continue;
    const before = prev.agents.find((x) => x.name === a.name);
    if (a.state === "waiting-lead" && seenByLead(a, lead)) continue;
    if (NEEDS_LEAD.includes(a.state) && (!before || before.state !== a.state)) out.push(`${a.name} is ${a.state}: ${a.step || "(no step)"}`);
  }
  for (const f of next.features || []) {
    const before = (prev.features || []).find((x) => x.name === f.name);
    if (FEATURE_NEEDS.includes(f.status) && (!before || before.status !== f.status)) out.push(`feature ${f.name} is ${f.status}`);
  }
  return out;
}

// extra(next): more wake lines from outside the snapshot (the IMPROVE lines); a throw there never stops the watch.
function wakeLoop({ take, write = null, extra = null, intervalMs = 5000, maxMs = 3600000, maxErrors = 12, leadName = "lead" }) {
  return new Promise((resolve) => {
    const end = Date.now() + maxMs;
    let prev = null;
    let errors = 0;
    const tick = async () => {
      let reasons = [];
      try {
        const next = await take();
        if (write) { try { write(next); } catch {} }
        reasons = wakeReasons(prev, next, leadName);
        if (extra) { try { reasons = reasons.concat(extra(next) || []); } catch {} }
        prev = next;
        errors = 0;
      } catch (e) {
        errors += 1;
        if (errors >= maxErrors) return resolve(`watch failed: ${e.message}`);
      }
      if (reasons.length) return resolve(reasons.join("\n"));
      if (Date.now() >= end) return resolve("quiet");
      setTimeout(tick, intervalMs);
    };
    tick();
  });
}

// The --max-minutes value: a positive number, 60 when not given.
function parseMinutes(args) {
  const i = args.indexOf("--max-minutes");
  if (i < 0) return 60;
  const n = Number(args[i + 1]);
  if (!(n > 0)) throw new Error("--max-minutes needs a positive number of minutes");
  return n;
}

const wakeText = (root, reason) => `${focusLine(root)}\n${reason}`;

module.exports = { wakeReasons, wakeLoop, parseMinutes, wakeText, seenByLead, NEEDS_LEAD };
