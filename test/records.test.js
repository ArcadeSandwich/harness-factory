"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const R = require("../lib/records");
const fm = require("../lib/frontmatter");

const NOW = R.today();
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "kit-records-"));
const good = (extra = {}) => ({
  id: "IMP-001", kind: "improvement", title: "Read files again only after a change", roles: ["builder", "optimizer"],
  problem: "A watcher read every file on every tick.", change: "Read again only after a change report.", why: "Most ticks change nothing.",
  before: "222 ms of processor time a minute", after: "98 ms a minute", measured: "Old and new version side by side on the same data for 3 minutes.",
  commit: "a1b2c3d", who: "optimizer", date: "2026-12-19", proof: "proven", scope: "any-team", replaced_by: "none",
  rule: "Read files again only after a change, and keep a slow full read as a safety net.", status: "active", origin: "practice", ...extra,
});
const fields = (extra = {}) => { const { id, kind, status, date, ...rest } = good({ commit: "a1b2c3d" }); return { ...rest, ...extra }; };
const cli = (dir, ...a) => spawnSync(process.execPath, [path.join(__dirname, "..", "bin", "improve.js"), "--dir", dir, ...a], { encoding: "utf8", cwd: path.dirname(path.dirname(dir)) });

test("a good record has no problems", () => {
  assert.deepEqual(R.validate(good(), NOW), []);
});

test("every rule of a record, one by one", () => {
  const bad = (extra, want) => assert.ok(R.validate(good(extra), NOW).some((m) => want.test(m)), JSON.stringify(extra));
  bad({ id: "IMP-1" }, /id must look like/);
  bad({ kind: "note" }, /kind must be/);
  bad({ title: "" }, /"title" is empty/);
  bad({ roles: [] }, /at least one role/);
  bad({ roles: ["janitor"] }, /not one of/);
  bad({ roles: ["builder", "builder"] }, /twice/);
  bad({ scope: "world" }, /scope/);
  bad({ proof: "sure" }, /proof/);
  bad({ status: "lost" }, /status/);
  bad({ origin: "dream" }, /origin/);
  bad({ date: "2026-13-40" }, /not a date/);
  bad({ date: "2027-01-01" }, /future/);
  bad({ replaced_by: "soon" }, /replaced_by must be/);
  bad({ replaced_by: "IMP-001" }, /itself/);
  bad({ rule: "x".repeat(221) }, /longer than 220/);
  bad({ before: "not measured" }, /says not measured/);
  bad({ measured: "Not measured at all" }, /says not measured/);
  bad({ commit: "none" }, /no commit hash/);
  bad({ origin: "idea" }, /origin is idea/);
});

test("seen and idea records need no numbers or commit; rejected needs the same evidence as proven", () => {
  assert.deepEqual(R.validate(good({ proof: "seen", before: "not measured", after: "not measured", measured: "not measured", commit: "none" }), NOW), []);
  assert.deepEqual(R.validate(good({ proof: "idea", origin: "idea", before: "not measured", after: "not measured", measured: "not measured", commit: "none" }), NOW), []);
  assert.ok(R.validate(good({ proof: "rejected", commit: "none" }), NOW).some((m) => /no commit hash/.test(m)));
  assert.deepEqual(R.validate(good({ proof: "rejected", rule: "Fewer draw calls is an idea, not a result: time before and after." }), NOW), []);
  assert.deepEqual(R.validate(good({ commit: "exported" }), NOW), []);
});

test("an any-team record holds nothing private; a this-team record may", () => {
  const web = ["https:", "", "example.org/x"].join("/");
  assert.ok(R.validate(good({ problem: `see ${web}` }), NOW).some((m) => /web address/.test(m)));
  assert.ok(R.validate(good({ change: "use 192.168.1.20" }), NOW).some((m) => /network address/.test(m)));
  assert.ok(R.validate(good({ why: "fixed in commit deadbeef1" }), NOW).some((m) => /commit hash/.test(m)));
  assert.deepEqual(R.validate(good({ scope: "this-team", problem: `see ${web}` }), NOW), []);
});

test("add writes the next id with a file name from the title, and refuses a bad record without writing", () => {
  const d = tmp();
  const a = R.add(d, fields(), NOW);
  assert.equal(a.id, "IMP-001");
  assert.match(path.basename(a.file), /^IMP-001-read-files-again-only-after-a-change\.md$/);
  const b = R.add(d, fields({ title: "A second lesson", roles: "reviewer, builder" }), NOW);
  assert.equal(b.id, "IMP-002");
  assert.throws(() => R.add(d, fields({ proof: "proven", commit: "none" }), NOW), /not valid/);
  assert.equal(fs.readdirSync(d).length, 2);
  const read = fm.parse(fs.readFileSync(a.file, "utf8"));
  assert.deepEqual([read.data.id, read.data.roles, read.data.proof, read.data.scope], ["IMP-001", ["builder", "optimizer"], "proven", "any-team"]);
  assert.match(read.body, /## Evidence/);
  assert.equal(fs.readdirSync(d).filter((n) => n.endsWith(".tmp")).length, 0);
});

test("a value that looks like a list or a quote survives a round trip, and a line break is refused", () => {
  const d = tmp();
  const a = R.add(d, fields({ problem: '"Quoted" at both ends"', change: "[bracketed] start", why: " padded " }), NOW);
  const back = fm.parse(fs.readFileSync(a.file, "utf8")).data;
  assert.deepEqual([back.problem, back.change, back.why], ['"Quoted" at both ends"', "[bracketed] start", " padded "]);
  assert.throws(() => R.add(d, fields({ problem: "two\nlines" }), NOW), /one line/);
});

test("check finds bad files, duplicate ids, missing front matter and a replaced_by that names nothing", () => {
  const d = tmp();
  R.add(d, fields(), NOW);
  assert.deepEqual(R.checkAll(d), []);
  fs.writeFileSync(path.join(d, "IMP-002-plain.md"), "no front matter here\n");
  fs.copyFileSync(path.join(d, fs.readdirSync(d).find((n) => n.startsWith("IMP-001"))), path.join(d, "IMP-001-copy.md"));
  const r = R.add(d, fields({ title: "Third", replaced_by: "IMP-009" }), NOW);
  const all = R.checkAll(d).join("\n");
  assert.match(all, /IMP-002-plain\.md: no front matter/);
  assert.match(all, /IMP-001 is used by two files/);
  assert.match(all, /replaced_by IMP-009 names no record/);
  assert.ok(r.id);
});

test("build writes a role file from proven any-team rules and warns with rejected ones, and ignores the rest", () => {
  const base = path.join(tmp(), "handbook");
  const recs = path.join(base, "records");
  fs.mkdirSync(recs, { recursive: true });
  R.add(recs, fields(), NOW);
  R.add(recs, fields({ title: "Seen only", proof: "seen", before: "not measured", after: "not measured", measured: "not measured", commit: "none", rule: "A rule that was only seen." }), NOW);
  R.add(recs, fields({ title: "Tried and dropped", proof: "rejected", roles: "builder", rule: "Fewer draw calls is an idea, not a result: time before and after, and drop it when the number does not move." }), NOW);
  R.add(recs, fields({ title: "Only here", scope: "this-team", rule: "A rule for this team only." }), NOW);
  R.add(recs, fields({ title: "Old one", replaced_by: "IMP-001", rule: "An old rule that was replaced." }), NOW);
  const written = R.build(recs).map((f) => path.relative(base, f).replace(/\\/g, "/")).sort();
  assert.deepEqual(written, ["README.md", "roles/builder.md", "roles/optimizer.md"]);
  const builder = fs.readFileSync(path.join(base, "roles", "builder.md"), "utf8");
  assert.match(builder, /^# Rules for the builder role/);
  assert.match(builder, /- Read files again only after a change.* \(IMP-001\)/);
  assert.match(builder, /- Tried, no gain: Fewer draw calls is an idea.* \(IMP-003\)/);
  for (const never of ["only seen", "this team only", "old rule"]) assert.ok(!builder.includes(never), never);
  assert.match(fs.readFileSync(path.join(base, "README.md"), "utf8"), /\| IMP-003 \| Tried and dropped \|.*tried and measured, no gain/);
  assert.ok(!fs.existsSync(path.join(base, "roles", "reviewer.md")));
});

test("build keeps at most ten lines in a role file, proven rules first", () => {
  const d = path.join(tmp(), "handbook");
  const recs = path.join(d, "records");
  fs.mkdirSync(recs, { recursive: true });
  for (let i = 1; i <= 12; i++) R.add(recs, fields({ title: `Lesson number ${i}`, roles: "builder", rule: `Rule number ${i}.` }), NOW);
  R.build(recs);
  const lines = fs.readFileSync(path.join(d, "roles", "builder.md"), "utf8").split("\n").filter((l) => l.startsWith("- "));
  assert.equal(lines.length, R.MAX_LINES);
  assert.match(lines[0], /Rule number 1\./);
});

test("build refuses when a record is bad, and writes nothing", () => {
  const d = path.join(tmp(), "handbook");
  const recs = path.join(d, "records");
  fs.mkdirSync(recs, { recursive: true });
  fs.writeFileSync(path.join(recs, "IMP-001-bad.md"), "---\nid: IMP-001\n---\n");
  assert.throws(() => R.build(recs), /problems/);
  assert.ok(!fs.existsSync(path.join(d, "roles")) && !fs.existsSync(path.join(d, "README.md")));
});

test("the Librarian's export format is read, and imported once, never over an existing record", () => {
  const src = tmp();
  fs.mkdirSync(path.join(src, "improvements"));
  const text = (id, title, proof) => [`# ${id}: ${title}`, "", "- **Roles:** builder, reviewer", "- **Problem:** Tests passed but the thing was not on screen.", "- **Change:** Run the program and look.", "- **Why:** A logic test cannot see a picture.", "- **Before:** not a number", "- **After:** a different number", "- **How measured:** by a script", `- **Proof:** ${proof}`, "- **Rule:** Test what the real program draws.", ""].join("\n");
  fs.writeFileSync(path.join(src, "improvements", "IMP-003.md"), text("IMP-003", "Test what is drawn", "proven"));
  fs.writeFileSync(path.join(src, "improvements", "IMP-004.md"), text("IMP-004", "Fewer draw calls", "rejected"));
  fs.writeFileSync(path.join(src, "improvements", "IMP-005.md"), text("IMP-005", "A seen one", "seen"));
  fs.writeFileSync(path.join(src, "improvements", "IMP-006.md"), "not a record\n");
  fs.writeFileSync(path.join(src, "README.md"), "# start here\n");
  const d = tmp();
  const parsed = R.parseExported(fs.readFileSync(path.join(src, "improvements", "IMP-003.md"), "utf8"));
  assert.deepEqual([parsed.id, parsed.roles, parsed.proof, parsed.commit, parsed.scope], ["IMP-003", ["builder", "reviewer"], "proven", "exported", "any-team"]);
  const r = R.importExport(src, d, NOW);
  assert.deepEqual(r.added, ["IMP-003", "IMP-004", "IMP-005"]);
  assert.deepEqual(r.skipped.map((s) => s.id), ["IMP-006.md"]);
  assert.deepEqual(R.checkAll(d), []);
  const again = R.importExport(src, d, NOW);
  assert.deepEqual(again.added, []);
  assert.deepEqual(again.skipped.filter((s) => s.why === "already here").length, 3);
  const mine = tmp();
  assert.equal(R.add(mine, fields(), NOW).id, "IMP-001");
});

test("the command line: add, check, list, build and import", () => {
  const base = tmp();
  const dir = path.join(base, "handbook", "records");
  const args = ["add", "--title", "Read once", "--roles", "builder", "--problem", "It read twice.", "--change", "Read once.", "--why", "Less work.", "--before", "10 ms", "--after", "5 ms", "--measured", "a timer, 100 runs", "--proof", "proven", "--scope", "any-team", "--rule", "Read once.", "--who", "me", "--commit", "abc1234"];
  const added = cli(dir, ...args);
  assert.match(added.stdout, /added IMP-001/, added.stdout);
  assert.match(cli(dir, "list").stdout, /IMP-001 · proven · any-team · builder · Read once/);
  assert.match(cli(dir, "check").stdout, /1 records, all valid/);
  assert.match(cli(dir, "build").stdout, /wrote handbook.roles.builder\.md/);
  assert.ok(fs.existsSync(path.join(base, "handbook", "roles", "builder.md")));
  const bad = cli(dir, "add", "--title", "No evidence", "--roles", "builder");
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /not valid/);
  assert.equal(cli(dir, "add", "--bogus", "x").status, 1);
  assert.equal(cli(dir, "frobnicate").status, 1);
  fs.writeFileSync(path.join(dir, "IMP-002-bad.md"), "x\n");
  assert.equal(cli(dir, "check").status, 1);
});
