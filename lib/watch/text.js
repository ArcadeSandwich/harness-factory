"use strict";
// Plain text out of an agent's own log: one line, at most 120 characters, anything key-like replaced. Only such cleaned lines
// ever leave the log readers.
const fs = require("fs");

const MAX = 120;

function clean(text) {
  let s = String(text == null ? "" : text)
    .replace(/(sk-|AIza|ghp_|gho_|xox[abpr]-)[A-Za-z0-9_\-]*/g, "…")
    .replace(/-----BEGIN[^-]*-----/g, "…")
    .replace(/[A-Za-z0-9_\-+/=]{32,}/g, "…")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > MAX) s = s.slice(0, MAX - 1) + "…";
  return s;
}

const base = (p) => String(p || "").split(/[\\/]/).pop();

// What a tool call is, in plain words.
function plainTool(name, input = {}) {
  if (name === "Read") return `reading ${base(input.file_path)}`;
  if (name === "Edit" || name === "Write" || name === "NotebookEdit") return `editing ${base(input.file_path || input.notebook_path)}`;
  if (name === "Bash" || name === "PowerShell" || name === "shell" || name === "local_shell_call") return "running a command";
  if (name === "Grep" || name === "Glob") return "searching the files";
  if (name === "Agent" || name === "Task") return "working with a helper";
  if (name === "WebSearch" || name === "WebFetch") return "reading the web";
  if (name === "apply_patch") return "editing files";
  return `using ${String(name).split("__").pop()}`;
}

// The complete lines in the last maxBytes of a file (a huge log is never read whole).
function readTail(file, maxBytes = 524288) {
  const size = fs.statSync(file).size;
  const start = Math.max(0, size - maxBytes);
  const fd = fs.openSync(file, "r");
  try {
    const buf = Buffer.alloc(size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    let text = buf.toString("utf8");
    if (start > 0) text = text.slice(text.indexOf("\n") + 1);
    return text.split("\n").filter((l) => l.trim());
  } finally {
    fs.closeSync(fd);
  }
}

// The first complete lines of a file (to find a title or a working folder written at the start).
function readHead(file, maxBytes = 65536) {
  const fd = fs.openSync(file, "r");
  try {
    const buf = Buffer.alloc(Math.min(maxBytes, fs.fstatSync(fd).size));
    fs.readSync(fd, buf, 0, buf.length, 0);
    const lines = buf.toString("utf8").split("\n");
    lines.pop(); // the last may be cut
    return lines.filter((l) => l.trim());
  } finally {
    fs.closeSync(fd);
  }
}

const parse = (line) => { try { return JSON.parse(line); } catch { return null; } };

module.exports = { clean, plainTool, readTail, readHead, parse, MAX };
