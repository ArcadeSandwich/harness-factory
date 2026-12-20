"use strict";
// The Claude Code adapter: what each agent is doing, from Claude Code's own saved logs. Read-only.
//   <home>/sessions/<pid>.json          one per running session: { pid, sessionId, name, status }
//   <home>/projects/<folder>/<id>.jsonl one conversation per session, a line per event
// An agent is found by its title (the session's name, or the last custom-title line of its conversation).
const fs = require("fs");
const path = require("path");
const { clean, plainTool, readTail, readHead, parse } = require("./text");

const ASK = "AskUserQuestion";
const TODO = "TodoWrite";

const alive = (pid) => {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; }
};

// The running sessions: [{ pid, sessionId, name, status }].
function runningSessions(home) {
  const dir = path.join(home, "sessions");
  let names = [];
  try { names = fs.readdirSync(dir).filter((n) => n.endsWith(".json")); } catch { return []; }
  const out = [];
  for (const n of names) {
    const j = parse(fs.readFileSync(path.join(dir, n), "utf8"));
    if (j && Number.isInteger(j.pid) && typeof j.sessionId === "string" && alive(j.pid)) out.push({ pid: j.pid, sessionId: j.sessionId, name: j.name || null, status: j.status || null });
  }
  return out;
}

// Every conversation file: [{ file, id, mtime }], newest first, only those changed in the last `days` days.
function conversations(home, days = 7, now = Date.now()) {
  const root = path.join(home, "projects");
  const out = [];
  let folders = [];
  try { folders = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch { return []; }
  for (const f of folders) {
    for (const n of fs.readdirSync(path.join(root, f.name))) {
      if (!n.endsWith(".jsonl")) continue;
      const file = path.join(root, f.name, n);
      const mtime = fs.statSync(file).mtimeMs;
      if (now - mtime <= days * 86400000) out.push({ file, id: n.slice(0, -6), mtime });
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime);
}

// The title a conversation carries: its last custom-title line (in the head or the tail of the file).
function titleOf(file) {
  let title = null;
  for (const lines of [readHead(file), readTail(file, 262144)]) {
    for (const l of lines) {
      if (!l.includes("custom-title")) continue;
      const o = parse(l);
      if (o && o.type === "custom-title" && o.customTitle) title = o.customTitle;
    }
  }
  return title;
}

// One agent's conversation file, or null. A running session with that name comes first, then the newest file with that title.
function find(home, name, sessions, convs) {
  const s = sessions.find((x) => x.name === name);
  if (s) {
    const c = convs.find((x) => x.id === s.sessionId);
    if (c) return c.file;
  }
  for (const c of convs) if (titleOf(c.file) === name) return c.file;
  return null;
}

// Facts from the last lines of a conversation. leadRefs: how the lead is named in a message to it.
function extract(lines, leadRefs = []) {
  const f = { title: null, step: null, lastTool: null, lastTs: null, turnEnded: false, asksOwner: false, lastMessageTo: null, lastMessageAt: null };
  const open = new Set();
  let todos = [];
  for (const line of lines) {
    const o = parse(line);
    if (!o || typeof o !== "object") continue;
    if (o.timestamp) f.lastTs = o.timestamp;
    if (o.type === "custom-title" && o.customTitle) f.title = o.customTitle;
    if (o.type === "user" && o.message) {
      const c = o.message.content;
      if (Array.isArray(c)) for (const x of c) if (x && x.type === "tool_result") open.delete(x.tool_use_id);
      const prompt = typeof c === "string" || (Array.isArray(c) && c.some((x) => x && x.type === "text"));
      if (prompt) { f.turnEnded = false; f.lastMessageTo = null; f.lastMessageAt = null; }
    }
    if (o.type !== "assistant" || !o.message) continue;
    f.turnEnded = o.message.stop_reason === "end_turn";
    for (const c of o.message.content || []) {
      if (!c || c.type !== "tool_use") continue;
      const input = c.input || {};
      if (c.name === TODO && Array.isArray(input.todos)) todos = input.todos;
      else {
        if (c.name === ASK) open.add(c.id);
        if (c.name === "SendMessage" && input.to) { f.lastMessageTo = String(input.to); f.lastMessageAt = o.timestamp || null; }
        f.lastTool = clean(plainTool(c.name, input));
      }
    }
  }
  const current = todos.find((t) => t && t.status === "in_progress");
  f.step = current ? clean(current.activeForm || current.content) : null;
  f.asksOwner = open.size > 0;
  f.toLead = f.lastMessageTo != null && leadRefs.includes(f.lastMessageTo);
  return f;
}

// { sessions, convs } once per snapshot; then facts(name).
function reader(home, leadRefs, now = Date.now()) {
  const sessions = runningSessions(home);
  const convs = conversations(home, 7, now);
  return {
    running: (name) => sessions.find((s) => s.name === name) || null,
    facts: (name) => {
      const file = find(home, name, sessions, convs);
      return file ? extract(readTail(file), leadRefs) : null;
    },
  };
}

module.exports = { name: "claude-code", experimental: false, runningSessions, conversations, titleOf, extract, reader };
