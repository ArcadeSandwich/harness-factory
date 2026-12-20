"use strict";
// The Codex adapter, EXPERIMENTAL. Codex CLI writes one log per session, a JSON line { timestamp, type, payload } per event:
//   <home>/sessions/<yyyy>/<mm>/<dd>/rollout-<time>-<id>.jsonl      (home is $CODEX_HOME, or ~/.codex)
// The event names come from Codex's published protocol source (task_started, task_complete, turn_aborted, user_message,
// exec_approval_request, apply_patch_approval_request, request_user_input, exec_command_begin, ...), but this adapter has NOT been
// run against a real Codex session, and the format is not a stable public contract. Which events are written to the log at all is
// unverified. So every reader here ignores what it doesn't know, and a log it can't read shows the agent as "asleep" rather than
// guessing. First tests on a real install: run one session, open its rollout, check that the approval events are in it.
// Codex has no session titles, so an agent is matched by `match` in its config entry (a part of its working folder's name or of
// its session id): { "name": "builder", "role": "builder", "match": "my-project" }.
const fs = require("fs");
const path = require("path");
const { clean, plainTool, readTail, readHead, parse } = require("./text");

// Every rollout file of the last `days` days: [{ file, mtime }], newest first.
function rollouts(home, days = 7, now = Date.now()) {
  const root = path.join(home, "sessions");
  const out = [];
  const walk = (dir, depth) => {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory() && depth < 4) walk(p, depth + 1);
      else if (e.isFile() && /^rollout-.*\.jsonl$/.test(e.name)) {
        const mtime = fs.statSync(p).mtimeMs;
        if (now - mtime <= days * 86400000) out.push({ file: p, mtime });
      }
    }
  };
  walk(root, 0);
  return out.sort((a, b) => b.mtime - a.mtime);
}

// What the first lines say about the session: { id, cwd }, from a "session_meta" event (either at the top or in "payload").
function metaOf(file) {
  for (const l of readHead(file, 32768)) {
    const o = parse(l);
    if (!o) continue;
    const p = o.type === "session_meta" ? o.payload || o : null;
    if (p) return { id: p.id || null, cwd: p.cwd || null, sub: Boolean(p.parent_thread_id || p.agent_role) }; // a sub-agent's own log is not the agent's
  }
  return { id: null, cwd: null, sub: false };
}

// The owner is asked: until the agent goes on (runs a command, applies a patch, calls a tool) or the owner answers (a new message).
const ASKS = new Set(["exec_approval_request", "apply_patch_approval_request", "request_user_input"]);
const GOES_ON = new Set(["exec_command_begin", "patch_apply_begin", "mcp_tool_call_begin", "user_message", "task_started", "turn_started", "task_complete", "turn_complete", "turn_aborted"]);

// Facts from the last lines of a rollout.
function extract(lines) {
  const f = { title: null, step: null, lastTool: null, lastTs: null, turnEnded: false, asksOwner: false, lastMessageTo: null, lastMessageAt: null, toLead: false };
  let asking = false;
  for (const line of lines) {
    const o = parse(line);
    if (!o || typeof o !== "object") continue;
    if (o.timestamp) f.lastTs = o.timestamp;
    const p = o.payload && typeof o.payload === "object" ? o.payload : o;
    const kind = String(p.type || "");
    if (o.type === "event_msg" || o.type === undefined || o.type === "event") {
      if (GOES_ON.has(kind)) asking = false;
      if (kind === "task_started" || kind === "user_message" || kind === "turn_started") f.turnEnded = false;
      else if (kind === "task_complete" || kind === "turn_complete" || kind === "turn_aborted") f.turnEnded = true;
      else if (ASKS.has(kind)) asking = true;
      if (kind === "exec_command_begin") f.lastTool = clean("running a command");
      else if (kind === "patch_apply_begin") f.lastTool = clean("editing files");
      else if (kind === "mcp_tool_call_begin") f.lastTool = clean("using a tool");
    }
    if (o.type === "response_item" || /function_call$/.test(kind) || kind === "local_shell_call") {
      if (/function_call$|local_shell_call/.test(kind)) f.lastTool = clean(plainTool(p.name || kind, {}));
      if (kind === "message" && p.role === "user") { f.turnEnded = false; asking = false; }
    }
  }
  f.asksOwner = asking;
  return f;
}

function reader(home, _leadRefs, now = Date.now(), agents = []) {
  const files = rollouts(home, 7, now);
  const metas = new Map();
  const meta = (file) => { if (!metas.has(file)) metas.set(file, metaOf(file)); return metas.get(file); };
  const entry = (name) => agents.find((a) => a.name === name) || {};
  const pick = (name) => {
    const match = entry(name).match || name;
    const hit = (m) => !m.sub && (m.cwd && path.basename(m.cwd).toLowerCase().includes(String(match).toLowerCase())) || (m.id && m.id.startsWith(String(match)));
    return files.find((x) => hit(meta(x.file))) || null;
  };
  return {
    // Running or not can't be told from the log alone: a log written to in the last minute counts as running.
    running: (name) => { const x = pick(name); return x && now - x.mtime < 60000 ? { name, status: "busy" } : null; },
    facts: (name) => { const x = pick(name); return x ? extract(readTail(x.file)) : null; },
  };
}

module.exports = { name: "codex", experimental: true, rollouts, metaOf, extract, reader };
