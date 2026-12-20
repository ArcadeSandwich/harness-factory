"use strict";
// Simple front matter for the records:
//   ---
//   key: value
//   list: [a, b, "c, with a comma"]
//   # a comment line (ignored)
//   ---
//   body...
const KEY = /^([A-Za-z_][A-Za-z0-9_-]*)\s*:(.*)$/;

function unquote(s) {
  s = s.trim();
  if (s.length >= 2 && ((s[0] === '"' && s.endsWith('"')) || (s[0] === "'" && s.endsWith("'")))) {
    const q = s[0];
    s = s.slice(1, -1);
    if (q === '"') s = s.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return s;
}

// "a, b, "c, d"" on the commas outside quotes; null for an unclosed quote.
function splitList(inner) {
  const items = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (quote) {
      if (ch === "\\" && quote === '"' && i + 1 < inner.length) { cur += ch + inner[++i]; continue; }
      if (ch === quote) quote = null;
      cur += ch;
    } else if (ch === '"' || ch === "'") { quote = ch; cur += ch; }
    else if (ch === ",") { items.push(cur); cur = ""; }
    else cur += ch;
  }
  if (quote) return null;
  items.push(cur);
  const out = items.map(unquote);
  return out.length === 1 && out[0] === "" ? [] : out;
}

// parse(text) -> { hasFrontMatter, data, body, errors: [string] }
function parse(text) {
  const result = { hasFrontMatter: false, data: {}, body: String(text), errors: [] };
  const lines = String(text).replace(/^﻿/, "").split(/\r?\n/);
  if (lines[0].trim() !== "---") return result;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end < 0) { result.errors.push("front matter has no closing --- line"); return result; }
  result.hasFrontMatter = true;
  result.body = lines.slice(end + 1).join("\n");
  for (let i = 1; i < end; i++) {
    const raw = lines[i];
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const m = raw.match(KEY);
    if (!m) { result.errors.push(`line ${i + 1}: not "key: value"`); continue; }
    const v = m[2].trim();
    if (v.startsWith("[")) {
      if (!v.endsWith("]")) { result.errors.push(`line ${i + 1}: a list must end with ]`); continue; }
      const list = splitList(v.slice(1, -1));
      if (!list) { result.errors.push(`line ${i + 1}: a list has an unclosed quote`); continue; }
      result.data[m[1]] = list;
    } else {
      result.data[m[1]] = unquote(v);
    }
  }
  return result;
}

// Front matter for these keys (in this order). A value with a line break is refused: a record is one line per field.
function stringify(data, keys, body = "") {
  const lines = ["---"];
  for (const k of keys) {
    const v = data[k];
    if (v === undefined) continue;
    if (Array.isArray(v)) lines.push(`${k}: [${v.map((x) => (/[,"'\]]/.test(x) ? JSON.stringify(x) : x)).join(", ")}]`);
    else {
      const s = String(v);
      if (/[\r\n]/.test(s)) throw new Error(`field "${k}" must be one line`);
      lines.push(`${k}: ${/^[\["']|["']$|^\s|\s$/.test(s) ? JSON.stringify(s) : s}`); // quoted when it would be read as a list or a quote
    }
  }
  lines.push("---", body);
  return lines.join("\n");
}

module.exports = { parse, stringify };
