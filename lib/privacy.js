"use strict";
// The privacy rules: what must never be in this repository, in anything it writes for another team, or in an any-team
// improvement record. Pure functions. The words that are private to one team (machine, project and chat names, a VPN name, an
// owner's title) are NOT written here, not even backwards: they live in the gitignored privacy-local.json, under "words".
const fs = require("fs");
const path = require("path");

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Each generic rule: [what it found, a pattern for one line]. A line is judged alone.
const RULES = [
  ["a VPN address", /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/],
  ["a chat or session id", /\blocal_[0-9a-f]{6,}|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i],
  ["a private path", /[A-Za-z]:[\\/]{1,2}(?:Users|server)\b|\/(?:home|Users)\/[A-Za-z0-9._-]+\//],
];

// Text that may leave in an any-team record must also hold no network address, commit hash or key-looking string.
const RECORD_EXTRA = [
  ["a web address", /\b[a-z][a-z0-9+.-]*:\/\/(?!127\.0\.0\.1|localhost)[^\s)>\]'"`]+/i],
  ["an e-mail address", /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/],
  ["a network address", /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/],
  ["a commit hash", /(?<![A-Za-z0-9])(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}(?![A-Za-z0-9])/],
  ["a key", /(?:sk-|ghp_|gho_|xox[abpr]-|AIza)[A-Za-z0-9_-]{8,}|-----BEGIN/],
];

// A private name or word, whole, in any case; a space, hyphen or underscore inside it match each other.
function nameRes(names) {
  return names.map((n) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(n).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu"));
}
function wordRes(words) {
  return words.map((w) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w).replace(/[\s_-]+/g, "[\\s_-]+")}(?![\\p{L}\\p{N}])`, "iu"));
}

// files: Map or array of [relative path, text]. names: people's names. extra: more [rule, pattern]. words: the team's private
// words. Returns [{ file, line, rule, text }]; a found name or word is never printed back.
function scan(files, names = [], extra = [], words = []) {
  const nres = nameRes(names);
  const wres = wordRes(words);
  const out = [];
  for (const [file, text] of files) {
    String(text).split(/\r?\n/).forEach((line, i) => {
      for (const [rule, re] of [...RULES, ...extra]) if (re.test(line)) out.push({ file, line: i + 1, rule, text: line.trim().slice(0, 100) });
      if (wres.some((re) => re.test(line))) out.push({ file, line: i + 1, rule: "a private word", text: "(hidden)" });
      if (nres.some((re) => re.test(line))) out.push({ file, line: i + 1, rule: "a person's name", text: "(hidden)" });
    });
  }
  return out;
}

// The rule names that a single piece of text breaks (for a record's fields).
function problemsIn(text, extra = RECORD_EXTRA, words = []) {
  return [...new Set(scan([["text", text]], [], extra, words).map((h) => h.rule))];
}

// { names, words } from a file, { "names": [...], "words": [...] }: both empty when it is missing; throws when it isn't JSON.
function loadLocal(file) {
  let text;
  try { text = fs.readFileSync(file, "utf8").replace(/^﻿/, ""); } catch { return { names: [], words: [] }; }
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error(`${path.basename(file)} is not valid JSON`); }
  const list = (v) => (obj && Array.isArray(obj[v]) ? obj[v] : []).map((s) => String(s).trim()).filter(Boolean);
  return { names: list("names"), words: list("words") };
}

const loadNames = (file) => loadLocal(file).names;

module.exports = { scan, problemsIn, loadNames, loadLocal, RULES, RECORD_EXTRA };
