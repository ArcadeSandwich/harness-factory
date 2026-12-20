"use strict";
// One picture of the team: every configured agent's state, the jobs and each feature's status. Read-only on the agents' logs.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { classify } = require("./state");
const { loadJobs, featureStatus } = require("../jobs");

const ADAPTERS = { "claude-code": () => require("./claude-code"), codex: () => require("./codex") };

// Where an adapter's logs are: its own environment variable, else the usual folder. For Codex on Windows one source names
// %APPDATA%\codex instead of ~/.codex, so that is used if only it exists.
function homeOf(adapter) {
  if (adapter !== "codex") return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
  if (process.env.CODEX_HOME) return process.env.CODEX_HOME;
  const usual = path.join(os.homedir(), ".codex");
  const other = process.env.APPDATA && path.join(process.env.APPDATA, "codex");
  return !fs.existsSync(usual) && other && fs.existsSync(other) ? other : usual;
}

function loadConfig(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, "harness.config.json"), "utf8")); } catch { return {}; }
}

// options: { root, home, adapter, now, usage }. Returns { at, adapter, experimental, agents, jobs, features, usage }.
function snapshot({ root = process.cwd(), home, adapter, now = Date.now(), usage = null } = {}) {
  const cfg = loadConfig(root);
  const name = adapter || (cfg.watch && cfg.watch.adapter) || "claude-code";
  if (!ADAPTERS[name]) throw new Error(`no adapter ${name}; use ${Object.keys(ADAPTERS).join(" or ")}`);
  const a = ADAPTERS[name]();
  const agents = Array.isArray(cfg.agents) ? cfg.agents : [];
  const leadRefs = (cfg.lead && cfg.lead.names) || ["lead"];
  const r = a.reader(home || homeOf(name), leadRefs, now, agents);
  const list = agents.map((ag) => classify(ag, r.running(ag.name), r.facts(ag.name), now, cfg.watch));
  let jobs = [];
  try { jobs = loadJobs(path.join(root, "jobs.json")).jobs; } catch {}
  const features = [...new Set(jobs.map((j) => j.feature))].map((f) => ({ name: f, status: featureStatus(jobs, f) }));
  return {
    at: new Date(now).toISOString(),
    adapter: name,
    experimental: Boolean(a.experimental),
    agents: list,
    jobs: jobs.map(({ id, feature, owner, text, stage, rounds }) => ({ id, feature, owner, text, stage, rounds })),
    features,
    usage,
  };
}

function table(s) {
  const w = Math.max(5, ...s.agents.map((a) => a.name.length));
  const lines = s.agents.map((a) => `${a.name.padEnd(w)}  ${a.state.padEnd(14)}  ${a.step || ""}`);
  for (const f of s.features) lines.push(`feature ${f.name}: ${f.status}`);
  if (s.experimental) lines.push(`(the ${s.adapter} adapter is experimental)`);
  if (!s.agents.length) lines.unshift("no agents in harness.config.json");
  return lines.join("\n");
}

module.exports = { snapshot, table, loadConfig, homeOf, ADAPTERS };
