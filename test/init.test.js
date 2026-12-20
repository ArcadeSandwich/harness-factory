"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const S = require("../lib/scaffold");
const A = require("../lib/agents");
const { checkFolder } = require("../lib/check");

const KIT = path.join(__dirname, "..");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "kit-init-"));
const list = (d, base = "") => fs.readdirSync(path.join(d, base), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(d, path.join(base, e.name)) : [path.join(base, e.name).replace(/\\/g, "/")]));
const cli = (...a) => spawnSync(process.execPath, [path.join(KIT, "bin", "init.js"), ...a], { encoding: "utf8" });

test("init writes the rules, the job list, the roles, the tools and a block in both agent files", () => {
  const d = tmp();
  const r = S.init(KIT, d);
  const files = list(d);
  for (const f of ["PROTOCOL.md", "FOCUS.md", "lessons.md", "jobs.json", "harness.config.json", "AGENTS.md", "CLAUDE.md", ".harness/manifest.json",
    "roles/leader.md", "roles/builder.md", "roles/reviewer.md", "roles/optimizer.md", "roles/researcher.md", "roles/librarian.md",
    "harness/bin/jobs.js", "harness/bin/improve.js", "harness/bin/watch.js", "harness/lib/jobs.js", "harness/lib/records.js", "harness/lib/write.js"]) {
    assert.ok(files.includes(f), f);
  }
  assert.ok(r.written.length > 20);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, "jobs.json"), "utf8")), { jobs: [] });
  for (const never of ["harness/bin/init.js", "harness/lib/scaffold.js"]) assert.ok(!files.includes(never), never);
  for (const f of ["AGENTS.md", "CLAUDE.md"]) assert.ok(A.hasBlock(fs.readFileSync(path.join(d, f), "utf8")), f);
  for (const f of ["agents/rules.md", "harness/bin/agents.js", "harness/lib/agents.js", "handbook/models.md"]) assert.ok(files.includes(f), f);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, "harness.config.json"), "utf8")).instructionFiles, ["claude", "codex"]);
});

test("every chosen agent's file holds exactly what agents/rules.md makes, in the project and in the kit itself", () => {
  const d = tmp();
  S.init(KIT, d, { agents: ["claude", "codex"] });
  for (const root of [d, KIT]) {
    assert.deepEqual(A.check(root, ["claude", "codex"]), [], root);
    for (const f of ["AGENTS.md", "CLAUDE.md"]) assert.ok(fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n").includes(A.source(root)), f);
  }
  assert.ok(Buffer.byteLength(fs.readFileSync(path.join(KIT, "AGENTS.md"))) < A.MAX_BYTES);
});

test("the scaffolded project works: its own tools run from its harness folder", () => {
  const d = tmp();
  S.init(KIT, d);
  const run = (tool, ...a) => spawnSync(process.execPath, [path.join(d, "harness", "bin", tool), ...a], { encoding: "utf8", cwd: d });
  assert.match(run("jobs.js", "add", "f", "builder", "a job", "--files", "a.js", "--done", "tests pass").stdout, /^J1 /);
  assert.match(run("jobs.js", "list").stdout, /J1 · f · planned/);
  assert.ok(fs.existsSync(path.join(d, "TRACKER.md")));
  assert.match(run("improve.js", "list").stdout + run("improve.js", "check").stdout, /records|valid|IMP-/);
});

test("it never overwrites: an existing file stops it before anything is written, and says which", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, "PROTOCOL.md"), "mine\n");
  fs.writeFileSync(path.join(d, "AGENTS.md"), "my own agent notes\n");
  assert.throws(() => S.init(KIT, d), (e) => /PROTOCOL\.md/.test(e.message) && /AGENTS\.md/.test(e.message) && /--force/.test(e.message));
  assert.deepEqual(list(d).sort(), ["AGENTS.md", "PROTOCOL.md"]);
  assert.equal(fs.readFileSync(path.join(d, "PROTOCOL.md"), "utf8"), "mine\n");
  assert.equal(fs.readFileSync(path.join(d, "AGENTS.md"), "utf8"), "my own agent notes\n");
});

test("with --force the old copies are kept, the block goes after the person's own text, and undo gives it all back", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, "PROTOCOL.md"), "mine\n");
  fs.writeFileSync(path.join(d, "AGENTS.md"), "my own agent notes\n");
  const r = S.init(KIT, d, { force: true });
  assert.deepEqual([...r.backedUp].sort(), ["AGENTS.md", "PROTOCOL.md"]); // a copy of each, the instruction file before its block goes in
  assert.equal(fs.readFileSync(path.join(d, ".harness", "backup", "AGENTS.md"), "utf8"), "my own agent notes\n");
  assert.notEqual(fs.readFileSync(path.join(d, "PROTOCOL.md"), "utf8"), "mine\n");
  assert.equal(fs.readFileSync(path.join(d, ".harness", "backup", "PROTOCOL.md"), "utf8"), "mine\n");
  const agents = fs.readFileSync(path.join(d, "AGENTS.md"), "utf8");
  assert.ok(agents.startsWith("my own agent notes\n"));
  assert.ok(A.hasBlock(agents));
  const u = S.undo(d);
  assert.deepEqual(u.left, []);
  assert.deepEqual(list(d).sort(), ["AGENTS.md", "PROTOCOL.md"]);
  assert.equal(fs.readFileSync(path.join(d, "PROTOCOL.md"), "utf8"), "mine\n");
  assert.equal(fs.readFileSync(path.join(d, "AGENTS.md"), "utf8"), "my own agent notes\n");
  assert.ok(!fs.existsSync(path.join(d, ".harness")));
});

test("a second init on a folder that already has a harness is refused, unless forced", () => {
  const d = tmp();
  S.init(KIT, d);
  assert.throws(() => S.init(KIT, d), /already has a harness/);
  assert.ok(S.init(KIT, d, { force: true }).written.length > 0);
  assert.equal((fs.readFileSync(path.join(d, "AGENTS.md"), "utf8").match(/harness:begin/g) || []).length, 1); // the block is replaced, not added again
});

test("undo removes exactly what init made, leaves a file that was changed since, and empties the folder", () => {
  const d = tmp();
  S.init(KIT, d);
  fs.writeFileSync(path.join(d, "FOCUS.md"), "the owner changed this\n");
  fs.writeFileSync(path.join(d, "notes.md"), "not ours\n");
  const u = S.undo(d);
  assert.deepEqual(u.left, ["FOCUS.md"]);
  assert.deepEqual(list(d).sort(), ["FOCUS.md", "notes.md"]);
  assert.ok(!fs.existsSync(path.join(d, "AGENTS.md")) && !fs.existsSync(path.join(d, "harness")) && !fs.existsSync(path.join(d, "roles")));
  assert.throws(() => S.undo(d), /nothing to undo/);
});

test("undo on a clean init leaves an empty folder, and the files created by init only", () => {
  const d = tmp();
  S.init(KIT, d);
  S.undo(d);
  assert.deepEqual(fs.readdirSync(d), []);
});

test("--dry-run says what it would do and writes nothing", () => {
  const d = tmp();
  const r = cli(d, "--dry-run");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /would write \d+ files/);
  assert.deepEqual(fs.readdirSync(d), []);
});

test("the command line: set up, refuse, force, undo, and bad arguments", () => {
  const d = path.join(tmp(), "project");
  assert.match(cli(d).stdout, /Harness set up in/);
  const again = cli(d);
  assert.equal(again.status, 1);
  assert.match(again.stdout, /already has a harness/);
  assert.equal(cli(d, "--force").status, 0);
  const u = cli("--undo", d);
  assert.equal(u.status, 0);
  assert.match(u.stdout, /removed \d+ files/);
  assert.equal(cli().status, 1);
  assert.equal(cli(d, "--bogus").status, 1);
  assert.equal(cli("--undo", path.join(tmp(), "nothing")).status, 1);
});

test("a scaffolded project holds no private word", () => {
  const d = tmp();
  S.init(KIT, d);
  assert.deepEqual(checkFolder(d, { noNames: true }).blocked, []);
});

test("handbook records and role files of the kit are copied into the project", () => {
  const kit = tmp();
  fs.cpSync(KIT, kit, { recursive: true, filter: (s) => !/node_modules|[\\/]\.git([\\/]|$)/.test(s) });
  fs.mkdirSync(path.join(kit, "handbook", "records"), { recursive: true });
  fs.mkdirSync(path.join(kit, "handbook", "roles"), { recursive: true });
  fs.writeFileSync(path.join(kit, "handbook", "records", "IMP-001-x.md"), "---\nid: IMP-001\n---\n");
  fs.writeFileSync(path.join(kit, "handbook", "roles", "builder.md"), "# Rules for the builder role\n");
  const d = tmp();
  S.init(kit, d);
  assert.ok(fs.existsSync(path.join(d, "handbook", "records", "IMP-001-x.md")) && fs.existsSync(path.join(d, "handbook", "roles", "builder.md")));
});

test("a second --force never replaces the user's saved original: undo still gives it back", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, "PROTOCOL.md"), "mine\n");
  fs.writeFileSync(path.join(d, "AGENTS.md"), "my own agent notes\n");
  S.init(KIT, d, { force: true });
  S.init(KIT, d, { force: true });
  assert.equal(fs.readFileSync(path.join(d, ".harness", "backup", "PROTOCOL.md"), "utf8"), "mine\n");
  const u = S.undo(d);
  assert.deepEqual(u.left, []);
  assert.equal(fs.readFileSync(path.join(d, "PROTOCOL.md"), "utf8"), "mine\n");
  assert.equal(fs.readFileSync(path.join(d, "AGENTS.md"), "utf8"), "my own agent notes\n");
  assert.deepEqual(list(d).sort(), ["AGENTS.md", "PROTOCOL.md"]);
});

test("a file the user changed after init is saved apart by a second --force, never over the first backup", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, "PROTOCOL.md"), "mine\n");
  S.init(KIT, d, { force: true });
  fs.writeFileSync(path.join(d, "PROTOCOL.md"), "edited later\n");
  const r = S.init(KIT, d, { force: true });
  assert.ok(r.backedUp.includes("PROTOCOL.md"));
  const saved = list(path.join(d, ".harness", "backup")).map((f) => fs.readFileSync(path.join(d, ".harness", "backup", f), "utf8"));
  assert.ok(saved.includes("mine\n") && saved.includes("edited later\n"));
  S.undo(d);
  assert.equal(fs.readFileSync(path.join(d, "PROTOCOL.md"), "utf8"), "mine\n");
  assert.ok(list(d).some((f) => f.startsWith(".harness/backup/")), "the edited copy is still kept");
});

test("undo puts the saved original back even when the user deleted the kit's file", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, "PROTOCOL.md"), "mine\n");
  S.init(KIT, d, { force: true });
  fs.unlinkSync(path.join(d, "PROTOCOL.md"));
  S.undo(d);
  assert.equal(fs.readFileSync(path.join(d, "PROTOCOL.md"), "utf8"), "mine\n");
  assert.deepEqual(list(d), ["PROTOCOL.md"]);
});

test("--dry-run shows the plan even when files are in the way or a harness exists, and says what is in the way", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, "PROTOCOL.md"), "mine\n");
  fs.writeFileSync(path.join(d, "AGENTS.md"), "notes\n");
  const r = S.init(KIT, d, { dryRun: true });
  assert.equal(r.dryRun, true);
  assert.deepEqual([...r.inTheWay].sort(), ["AGENTS.md", "PROTOCOL.md"]);
  assert.deepEqual(fs.readdirSync(d).sort(), ["AGENTS.md", "PROTOCOL.md"]);
  const out = cli(d, "--dry-run");
  assert.equal(out.status, 0);
  assert.match(out.stdout, /would write \d+ files/);
  assert.match(out.stdout, /in the way: .*PROTOCOL\.md/);
  assert.match(out.stdout, /--force/);
  const e = tmp();
  S.init(KIT, e);
  assert.equal(S.init(KIT, e, { dryRun: true }).hasHarness, true);
  assert.match(cli(e, "--dry-run").stdout, /already has a harness/);
});
