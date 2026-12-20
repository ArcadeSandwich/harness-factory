"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const R = require("../lib/records");
const { problemsIn } = require("../lib/privacy");

const KIT = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(KIT, rel), "utf8").replace(/\r\n/g, "\n");

test("the README names every tool, both agents, the proof states and the limits", () => {
  const md = read("README.md");
  for (const tool of ["init", "jobs", "improve", "watch", "check"]) assert.match(md, new RegExp(`\\*\\*\`${tool}\``), tool);
  for (const word of ["Claude Code", "Codex", "AGENTS.md", "CLAUDE.md", "proven", "seen", "idea", "rejected", "any-team", "fails closed", "experimental", "--undo", "--force"]) assert.ok(md.includes(word), word);
  for (const h of ["What is a harness?", "Requirements", "Quick start (5 minutes)", "What `init` puts in your project", "The tools", "How the handbook grows from proven records", "Privacy check", "Limits", "Licence"]) assert.ok(md.includes(`## ${h}`), h);
  for (const word of ["Node.js 22 or newer", "Gemini", "Cursor", "Copilot", "Windsurf", "Aider", "agents/rules.md", "handbook/models.md", "`agents`"]) assert.ok(md.includes(word), word);
});

test("every tool the README, the protocol and the rules name exists, and so does every npm script", () => {
  const text = [read("README.md"), read("templates/PROTOCOL.md"), read("agents/rules.md"), ...fs.readdirSync(path.join(KIT, "templates", "roles")).map((f) => read(`templates/roles/${f}`))].join("\n");
  for (const m of text.matchAll(/bin\/([a-z]+)\.js/g)) assert.ok(fs.existsSync(path.join(KIT, "bin", `${m[1]}.js`)), m[0]);
  const scripts = JSON.parse(read("package.json")).scripts;
  for (const m of read("README.md").matchAll(/npm run ([a-z:]+)/g)) assert.ok(scripts[m[1]], m[0]);
  for (const s of Object.values(scripts)) for (const m of s.matchAll(/node ([^\s"]+\.js)/g)) assert.ok(fs.existsSync(path.join(KIT, m[1])), s);
});

test("the shipped handbook is valid, and its role files are exactly what build writes from its records", () => {
  const records = path.join(KIT, "handbook", "records");
  assert.deepEqual(R.checkAll(records), []);
  assert.ok(R.loadAll(records).length >= 10, "the handbook starts with the proven records");
  const copy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kit-docs-")), "handbook");
  fs.cpSync(path.join(KIT, "handbook", "records"), path.join(copy, "records"), { recursive: true });
  const written = R.build(path.join(copy, "records"));
  for (const f of written) {
    const rel = path.relative(copy, f);
    assert.equal(fs.readFileSync(f, "utf8"), read(`handbook/${rel.replace(/\\/g, "/")}`), rel);
  }
  assert.deepEqual(fs.readdirSync(path.join(KIT, "handbook", "roles")).sort(), written.filter((f) => f.includes(`${path.sep}roles${path.sep}`)).map((f) => path.basename(f)).sort());
});

test("every shipped record is any-team and nothing in the handbook is merely an idea", () => {
  for (const { data } of R.loadAll(path.join(KIT, "handbook", "records"))) assert.equal(data.scope, "any-team", data.id);
});

test("the licence is MIT, in the file and in package.json, with the organisation and no personal name; no dependencies", () => {
  const lic = read("LICENSE");
  assert.match(lic, /^MIT License\n\nCopyright \(c\) 2026 ArcadeSandwich\n/);
  assert.match(lic, /THE SOFTWARE IS PROVIDED "AS IS"/);
  assert.ok(lic.split("\n").filter((l) => /Copyright/.test(l)).length === 1);
  const p = JSON.parse(read("package.json"));
  assert.equal(p.private, true); // no accidental npm publish
  assert.equal(p.license, "MIT");
  assert.ok(p.engines.node);
  assert.equal(p.dependencies, undefined);
  assert.equal(p.devDependencies, undefined);
});

test("the templates parse: the config is JSON, the roles and the protocol exist, the focus line is there", () => {
  JSON.parse(read("templates/harness.config.json"));
  for (const r of ["leader", "builder", "reviewer", "optimizer", "researcher", "librarian"]) assert.match(read(`templates/roles/${r}.md`), new RegExp(`^# Role: ${r}`));
  assert.match(read("templates/FOCUS.md"), /^In short: \*\*/m);
  for (const h of ["A job", "Quality", "Self-improvement mode", "Improvement records"]) assert.ok(read("templates/PROTOCOL.md").includes(`## ${h}`), h);
});

test("the Node version is the same in package.json, the README and the two instruction files (the test glob needs Node 22)", () => {
  const eng = JSON.parse(read("package.json")).engines.node;
  assert.equal(eng, ">=22");
  assert.ok(read("README.md").includes("Node.js 22 or newer"));
  for (const f of ["AGENTS.md", "CLAUDE.md"]) assert.ok(read(f).includes("Node 22 or newer"), f);
});

test("handbook/lessons.md reads the records together: every IMP it names is in the kit, its counts are the records' own, and the ideas it lists are ideas", () => {
  const md = read("handbook/lessons.md");
  const records = R.loadAll(path.join(KIT, "handbook", "records")).map((r) => r.data);
  const ids = new Set(records.map((d) => d.id));
  const cited = [...new Set(md.match(/IMP-\d{3}/g) || [])];
  assert.ok(cited.length >= 20, "it names the records it is built from");
  for (const id of cited) assert.ok(ids.has(id), `${id} is named in the lessons but is not in handbook/records`);
  const count = (proof) => records.filter((d) => d.proof === proof).length;
  const part = "[^,(]*(?:\\([^)]*\\))?"; // a few words, and a bracket that may hold a comma
  const m = new RegExp(`Written from (\\d+) improvement records[^:]*: (\\d+) proven${part}, (\\d+) seen${part}, (\\d+) ideas?${part}, (\\d+) rejected`).exec(md);
  assert.ok(m, "the line that says how many records it is built from");
  assert.deepEqual(m.slice(1).map(Number), [records.length, count("proven"), count("seen"), count("idea"), count("rejected")]);
  // the table of ideas names only records that are still ideas
  const table = md.slice(md.indexOf("### Ideas, and the one measurement"));
  for (const row of table.split("\n").filter((l) => /^\| IMP-\d{3}/.test(l))) {
    const id = /IMP-\d{3}/.exec(row)[0];
    assert.equal(records.find((d) => d.id === id).proof, "idea", `${id} is in the table of ideas`);
  }
  // generic: no name of a machine, a person or a project, and no path or address (the privacy check of the whole kit says so too)
  assert.deepEqual(problemsIn(md), []);
  assert.ok(!/^---\n/.test(md), "no front matter of another library");
});

test("a project made by init gets handbook/lessons.md too", () => {
  const S = require("../lib/scaffold");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-lessons-"));
  S.init(KIT, d);
  assert.ok(fs.existsSync(path.join(d, "handbook", "lessons.md")));
});
