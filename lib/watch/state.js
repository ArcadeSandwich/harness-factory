"use strict";
// One agent's state, from whether it is running and the facts from its log.
// States: working, idle, waiting-lead, waiting-owner, stuck, asleep. The log decides first: a session can stay "busy" after its
// turn ended, so "busy" only matters while the turn is still running.

function classify(agent, running, facts, now, cfg = {}) {
  const stuckMs = (cfg.stuckMinutes || 10) * 60000;
  const rec = (state) => ({
    name: agent.name,
    role: agent.role || null,
    state,
    step: facts ? facts.step || facts.lastTool || null : null,
    since: facts ? facts.lastTs || null : null,
    msgAt: facts ? facts.lastMessageAt || null : null,
  });
  if (!facts) return rec("asleep");
  if (facts.asksOwner) return rec("waiting-owner");
  if (facts.turnEnded) {
    if (facts.toLead) return rec("waiting-lead");
    return rec(running ? "idle" : "asleep");
  }
  if (running && running.status === "busy") {
    const t = facts.lastTs ? Date.parse(facts.lastTs) : NaN;
    // An unknown time is not proof of being stuck.
    return rec(Number.isFinite(t) && now - t >= stuckMs ? "stuck" : "working");
  }
  return rec(running ? "idle" : "asleep");
}

module.exports = { classify };
