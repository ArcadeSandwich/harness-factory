"use strict";
// Improvement records (IMP-nnn): what made a team of agents work better, one file each, and the handbook built from them.
// The rules: a record is proven only with before and after numbers that compare the work with and without that exact change;
// a rejected one (tried, measured, no gain) is kept so that no agent repeats it; an any-team record holds nothing private.
const fs = require("fs");
const path = require("path");
const fm = require("./frontmatter");
const { problemsIn } = require("./privacy");
const { writeWhole } = require("./write");

const ROLES = ["leader", "builder", "reviewer", "optimizer", "researcher", "librarian", "chronicler", "visual", "animation", "text", "shell", "audio"];
const SCOPES = ["any-team", "this-team"];
const PROOFS = ["idea", "seen", "proven", "rejected"];
const PROOF_LABEL = { idea: "idea, not tried", seen: "seen here, not proven", proven: "proven by measurement", rejected: "tried and measured, no gain" };
const ORIGINS = ["practice", "incident", "idea"];
const NOT_MEASURED = "not measured";
const MAX_RULE = 220;
const MAX_LINES = 10;
const KEYS = ["id", "kind", "title", "roles", "problem", "change", "why", "before", "after", "measured", "commit", "who", "date", "proof", "scope", "replaced_by", "rule", "status", "origin"];
// The fields that may leave in an any-team record: the text another team reads.
const TEXT_FIELDS = ["title", "problem", "change", "why", "before", "after", "measured", "rule"];
const REQUIRED = ["title", "problem", "change", "why", "before", "after", "measured", "who", "date", "rule"];
const ID = /^IMP-\d{3,}$/;
const HASH = /(?<![A-Za-z0-9])[0-9a-f]{7,40}(?![A-Za-z0-9])/;

const str = (v) => (typeof v === "string" ? v.trim() : "");
const isReplaced = (d) => str(d.replaced_by) !== "" && str(d.replaced_by).toLowerCase() !== "none";
const today = () => new Date().toISOString().slice(0, 10);
const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

// The problems of one record, in plain words. [] when it is fine.
function validate(d, now = today()) {
  const p = [];
  if (!ID.test(str(d.id))) p.push('id must look like IMP-001');
  if (d.kind !== "improvement") p.push('kind must be "improvement"');
  for (const f of REQUIRED) if (!str(d[f])) p.push(`field "${f}" is empty`);
  const roles = Array.isArray(d.roles) ? d.roles : [];
  if (!roles.length) p.push('field "roles" must name at least one role');
  for (const r of roles) if (!ROLES.includes(r)) p.push(`role "${r}" is not one of ${ROLES.join(", ")}`);
  if (new Set(roles).size !== roles.length) p.push('field "roles" names a role twice');
  if (!SCOPES.includes(d.scope)) p.push(`scope "${d.scope}" is not one of ${SCOPES.join(", ")}`);
  if (!PROOFS.includes(d.proof)) p.push(`proof "${d.proof}" is not one of ${PROOFS.join(", ")}`);
  if (!["active", "draft", "retired"].includes(d.status)) p.push('status must be active, draft or retired');
  if (d.origin && !ORIGINS.includes(d.origin)) p.push(`origin "${d.origin}" is not one of ${ORIGINS.join(", ")}`);
  if (str(d.date) && !validDate(d.date)) p.push("date is not a date (yyyy-mm-dd)");
  else if (str(d.date) > now) p.push("date is in the future");
  if (isReplaced(d) && !ID.test(str(d.replaced_by))) p.push("replaced_by must be none or an id like IMP-004");
  if (isReplaced(d) && str(d.replaced_by) === str(d.id)) p.push("replaced_by names the record itself");
  if (str(d.rule).length > MAX_RULE) p.push(`rule is longer than ${MAX_RULE} characters: it must fit one line of an instruction file`);
  if (d.proof === "proven" || d.proof === "rejected") {
    for (const f of ["before", "after", "measured"]) if (str(d[f]).toLowerCase().startsWith(NOT_MEASURED)) p.push(`proof is ${d.proof}, but "${f}" says not measured: use proof: seen`);
    if (!HASH.test(str(d.commit)) && str(d.commit) !== "exported") p.push(`proof is ${d.proof}, but "commit" holds no commit hash: use proof: seen`);
    if (d.origin === "idea") p.push(`proof is ${d.proof}, but origin is idea`);
  }
  if (d.scope === "any-team") {
    for (const f of TEXT_FIELDS) for (const kind of problemsIn(str(d[f]))) p.push(`field "${f}" has ${kind}, and an any-team record may go to another team`);
  }
  return p;
}

// May this record feed a role's rules? Proven, any-team, active and not replaced.
const proven = (d) => d.kind === "improvement" && d.status === "active" && d.proof === "proven" && d.scope === "any-team" && !isReplaced(d);
const rejected = (d) => d.kind === "improvement" && d.status === "active" && d.proof === "rejected" && d.scope === "any-team" && !isReplaced(d);

// The text of one role file: proven rules first (oldest id first), then "Tried, no gain" lines, at most MAX_LINES.
function renderRole(role, records) {
  const mine = (f) => records.filter((d) => f(d) && d.roles.includes(role)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const rules = mine(proven).slice(0, MAX_LINES).map((d) => `- ${d.rule} (${d.id})`);
  const warn = mine(rejected).slice(0, Math.max(0, MAX_LINES - rules.length)).map((d) => `- Tried, no gain: ${d.rule} (${d.id})`);
  return [
    `# Rules for the ${role} role`,
    "",
    "Built by `bin/improve.js build` from improvement records that are proven or rejected (tried, no gain), any-team, active and not replaced. Do not edit by hand: add or change a record instead.",
    "A person approves every change to the instruction file of a working agent.",
    "",
    ...(rules.length || warn.length ? [...rules, ...warn] : ["No proven rule for this role yet."]),
    "",
  ].join("\n");
}

function renderIndex(records) {
  const rows = [...records].sort((a, b) => (a.id < b.id ? -1 : 1)).map((d) =>
    `| ${d.id} | ${d.title.replace(/\|/g, "/")} | ${d.roles.join(", ")} | ${PROOF_LABEL[d.proof]} | ${d.scope} |`);
  return [
    "# Handbook",
    "",
    "What has made agents work better, and what has not. One record per lesson in `records/`; the rules for each role are in `roles/`. Both are built or checked by `bin/improve.js`.",
    "",
    "| Record | Lesson | Roles | Proof | Scope |",
    "|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}

const slug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "");

function render(d) {
  return fm.stringify(d, KEYS, "## Evidence\n<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->\n\n## Limits\n<!-- What was not measured or checked, and what else could explain the result. -->\n\n## Change log\n");
}

function recordFiles(dir) {
  try { return fs.readdirSync(dir).filter((f) => /^IMP-\d{3,}.*\.md$/.test(f)).sort(); } catch { return []; }
}

// All records in a folder: [{ file, data, problems }]. A file that can't be read as a record has problems and empty data.
function loadAll(dir) {
  return recordFiles(dir).map((file) => {
    const parsed = fm.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    const d = parsed.data;
    if (Array.isArray(d.roles) === false && typeof d.roles === "string") d.roles = [d.roles];
    const problems = [...parsed.errors];
    if (!parsed.hasFrontMatter) problems.push("no front matter");
    if (parsed.hasFrontMatter) problems.push(...validate(d));
    if (str(d.id) && !file.startsWith(d.id)) problems.push(`the file name does not start with the id ${d.id}`);
    return { file, data: d, problems };
  });
}

function nextId(dir) {
  const top = recordFiles(dir).reduce((m, f) => Math.max(m, Number(f.match(/^IMP-(\d+)/)[1])), 0);
  return `IMP-${String(top + 1).padStart(3, "0")}`;
}

// Adds one record. fields: what the person gave; the id, kind, status and date are filled in. Throws with the problems when the
// record isn't valid, and writes nothing.
function add(dir, fields, now = today()) {
  const d = { kind: "improvement", status: "active", origin: "practice", replaced_by: "none", date: now, commit: "none", ...fields };
  if (typeof d.roles === "string") d.roles = d.roles.split(",").map((s) => s.trim()).filter(Boolean);
  d.id = nextId(dir);
  const problems = validate(d, now);
  if (problems.length) throw Object.assign(new Error(`the record is not valid:\n- ${problems.join("\n- ")}`), { problems });
  const file = path.join(dir, `${d.id}-${slug(d.title) || "record"}.md`);
  writeWhole(file, render(d));
  return { id: d.id, file };
}

// Problems across the whole folder: each record's own, and ids twice or a replaced_by that names nothing.
function checkAll(dir) {
  const all = loadAll(dir);
  const out = all.flatMap((r) => r.problems.map((m) => `${r.file}: ${m}`));
  const ids = all.map((r) => r.data.id);
  for (const id of new Set(ids)) if (ids.filter((x) => x === id).length > 1) out.push(`${id} is used by two files`);
  for (const r of all) if (isReplaced(r.data) && !ids.includes(r.data.replaced_by)) out.push(`${r.file}: replaced_by ${r.data.replaced_by} names no record here`);
  return out;
}

// Writes handbook/roles/<role>.md for every role with a rule or a warning, and handbook/README.md. Returns the files written.
function build(dir) {
  const problems = checkAll(dir);
  if (problems.length) throw Object.assign(new Error(`the records have problems:\n- ${problems.join("\n- ")}`), { problems });
  const records = loadAll(dir).map((r) => r.data);
  const base = path.dirname(dir);
  const written = [];
  for (const role of ROLES) {
    if (!records.some((d) => (proven(d) || rejected(d)) && d.roles.includes(role))) continue;
    const file = path.join(base, "roles", `${role}.md`);
    writeWhole(file, renderRole(role, records));
    written.push(file);
  }
  const index = path.join(base, "README.md");
  writeWhole(index, renderIndex(records));
  written.push(index);
  return written;
}

// The Librarian's export format (no front matter): "# IMP-001: Title" then "- **Roles:** a, b", "- **Problem:** ..." ...
const LABELS = { Roles: "roles", Problem: "problem", Change: "change", Why: "why", Before: "before", After: "after", "How measured": "measured", Proof: "proof", Rule: "rule" };
function parseExported(text) {
  const head = String(text).match(/^#\s+(IMP-\d{3,}):\s*(.+?)\s*$/m);
  if (!head) return null;
  const d = { id: head[1], title: head[2], kind: "improvement", who: "exported", commit: "exported", scope: "any-team", status: "active", replaced_by: "none", origin: "practice", date: "1970-01-01" };
  for (const m of String(text).matchAll(/^- \*\*([^:*]+):\*\*\s*(.*)$/gm)) {
    const key = LABELS[m[1].trim()];
    if (key) d[key] = key === "roles" ? m[2].split(",").map((s) => s.trim()).filter(Boolean) : m[2].trim();
  }
  return d;
}

// Brings an exported folder (improvements/IMP-nnn.md) into this handbook as records in the kit's own format. Existing ids are
// left alone (never overwritten); returns { added: [ids], skipped: [{ id, why }] }.
function importExport(srcDir, dir, date = today()) {
  const added = [];
  const skipped = [];
  const have = new Set(loadAll(dir).map((r) => r.data.id));
  const folder = fs.existsSync(path.join(srcDir, "improvements")) ? path.join(srcDir, "improvements") : srcDir;
  for (const f of fs.readdirSync(folder).filter((n) => /^IMP-\d+.*\.md$/.test(n)).sort()) {
    const d = parseExported(fs.readFileSync(path.join(folder, f), "utf8"));
    if (!d) { skipped.push({ id: f, why: "not a record" }); continue; }
    if (have.has(d.id)) { skipped.push({ id: d.id, why: "already here" }); continue; }
    d.date = date;
    d.who = "imported";
    const problems = validate(d, date);
    if (problems.length) { skipped.push({ id: d.id, why: problems[0] }); continue; }
    writeWhole(path.join(dir, `${d.id}-${slug(d.title) || "record"}.md`), render(d));
    added.push(d.id);
  }
  return { added, skipped };
}

module.exports = { ROLES, SCOPES, PROOFS, PROOF_LABEL, KEYS, MAX_RULE, MAX_LINES, validate, proven, rejected, renderRole, renderIndex, render, loadAll, nextId, add, checkAll, build, parseExported, importExport, today, slug };
