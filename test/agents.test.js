"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const A = require("../lib/agents");
const S = require("../lib/scaffold");
const { checkFolder } = require("../lib/check");

const KIT = path.join(__dirname, "..");
const RULES = "## Harness rules\n\n1. Do one job at a time.\n2. Test first.\n";
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "kit-agents-"));
const project = (rules = RULES) => { const d = tmp(); fs.mkdirSync(path.join(d, "agents")); fs.writeFileSync(path.join(d, "agents", "rules.md"), rules); return d; };
const read = (d, rel) => fs.readFileSync(path.join(d, rel), "utf8");
const exists = (d, rel) => fs.existsSync(path.join(d, rel));
const cli = (d, ...a) => spawnSync(process.execPath, [path.join(KIT, "bin", "agents.js"), "--root", d, ...a], { encoding: "utf8" });
const FILES = {
  claude: ["CLAUDE.md"], codex: ["AGENTS.md"], gemini: ["GEMINI.md"], cursor: [".cursor/rules/harness.mdc"],
  copilot: [".github/copilot-instructions.md"], windsurf: [".windsurfrules"], aider: ["CONVENTIONS.md", ".aider.conf.yml"],
};

test("the agents, their files and places are the ones in the research", () => {
  assert.deepEqual(A.NAMES, Object.keys(FILES));
  for (const [a, files] of Object.entries(FILES)) assert.deepEqual(A.AGENTS[a].files.map((f) => f.path), files, a);
  assert.deepEqual(A.DEFAULT, ["claude", "codex"]);
});

test("parseAgents: names, all, duplicates, spaces and case; an unknown or empty one is refused", () => {
  assert.deepEqual(A.parseAgents("claude,codex"), ["claude", "codex"]);
  assert.deepEqual(A.parseAgents(" Claude , codex,claude"), ["claude", "codex"]);
  assert.deepEqual(A.parseAgents("all"), A.NAMES);
  assert.deepEqual(A.parseAgents(["gemini"]), ["gemini"]);
  assert.throws(() => A.parseAgents("claude,vim"), /don't know the agent "vim"/);
  assert.throws(() => A.parseAgents(""), /no agent chosen/);
});

test("build writes each chosen agent's own file from the one source, and only those", () => {
  const d = project();
  const r = A.build(d, ["claude", "gemini", "copilot"]);
  assert.deepEqual(r.wrote.sort(), [".github/copilot-instructions.md", "CLAUDE.md", "GEMINI.md"]);
  for (const f of r.wrote) { assert.ok(read(d, f).includes(RULES.trimEnd()), f); assert.ok(A.hasBlock(read(d, f)), f); }
  for (const f of ["AGENTS.md", ".windsurfrules", "CONVENTIONS.md", ".aider.conf.yml", ".cursor"]) assert.ok(!exists(d, f), f);
});

test("every agent, all at once: each file has the rules, the Cursor rule has its front matter, Aider's config loads CONVENTIONS.md", () => {
  const d = project();
  A.build(d, A.NAMES);
  for (const f of Object.values(FILES).flat()) assert.ok(exists(d, f), f);
  const cursor = read(d, ".cursor/rules/harness.mdc");
  assert.ok(cursor.startsWith("---\ndescription: "));
  assert.match(cursor, /^alwaysApply: true$/m);
  assert.ok(cursor.indexOf("\n---\n") < cursor.indexOf("harness:begin"), "front matter first");
  assert.equal(read(d, ".aider.conf.yml").replace(/\r\n/g, "\n"), `${A.MARKERS.yaml[0]}\nread: CONVENTIONS.md\n${A.MARKERS.yaml[1]}\n`);
  assert.ok(read(d, "CONVENTIONS.md").includes("Do one job at a time"));
  assert.deepEqual(A.check(d, A.NAMES), []);
});

test("build is repeatable byte for byte, and a rebuild after an edit of the source updates every file", () => {
  const d = project();
  A.build(d, A.NAMES);
  const before = Object.values(FILES).flat().map((f) => read(d, f));
  A.build(d, A.NAMES);
  assert.deepEqual(Object.values(FILES).flat().map((f) => read(d, f)), before);
  fs.writeFileSync(path.join(d, "agents", "rules.md"), "## Harness rules\n\n1. A different rule.\n");
  assert.ok(A.check(d, A.NAMES).length >= 6); // the source changed: now they all differ
  A.build(d, A.NAMES);
  assert.deepEqual(A.check(d, A.NAMES), []);
  for (const f of Object.values(FILES).flat().filter((x) => x !== ".aider.conf.yml")) assert.ok(read(d, f).includes("A different rule") && !read(d, f).includes("Do one job"), f);
});

test("a person's own text round the block is never touched, and the block goes after it", () => {
  const d = project();
  fs.writeFileSync(path.join(d, "CLAUDE.md"), "# My notes\n\nKeep it simple.\n");
  A.build(d, ["claude"]);
  assert.ok(read(d, "CLAUDE.md").startsWith("# My notes\n\nKeep it simple.\n\n"));
  fs.writeFileSync(path.join(d, "CLAUDE.md"), `Before.\n\n${read(d, "CLAUDE.md").split("\n\n").slice(1).join("\n\n")}\nAfter the block.\n`);
  A.build(d, ["claude"]);
  assert.match(read(d, "CLAUDE.md"), /^Before\./);
  assert.match(read(d, "CLAUDE.md"), /After the block\.\n$/);
});

test("the Cursor rule is wholly the kit's: someone else's file there is refused, and nothing is written", () => {
  const d = project();
  fs.mkdirSync(path.join(d, ".cursor", "rules"), { recursive: true });
  fs.writeFileSync(path.join(d, ".cursor", "rules", "harness.mdc"), "---\nalwaysApply: false\n---\nmine\n");
  assert.throws(() => A.build(d, ["claude", "cursor"]), /already exists and is not the kit's/);
  assert.ok(!exists(d, "CLAUDE.md"));
  assert.equal(read(d, ".cursor/rules/harness.mdc"), "---\nalwaysApply: false\n---\nmine\n");
  fs.unlinkSync(path.join(d, ".cursor", "rules", "harness.mdc"));
  A.build(d, ["cursor"]);
  A.build(d, ["cursor"]); // its own file is rebuilt, not refused
  assert.deepEqual(A.check(d, ["cursor"]), []);
});

test("an Aider config with its own read: list is left alone, with a note; one without gets the line", () => {
  const d = project();
  fs.writeFileSync(path.join(d, ".aider.conf.yml"), "model: x\nread: [STYLE.md]\n");
  const r = A.build(d, ["aider"]);
  assert.equal(read(d, ".aider.conf.yml"), "model: x\nread: [STYLE.md]\n");
  assert.match(r.manual[0], /add "CONVENTIONS.md" to it by hand/);
  assert.deepEqual(r.wrote, ["CONVENTIONS.md"]);
  assert.deepEqual(A.check(d, ["aider"]), []); // a person's own list is not a drift
  const e = project();
  fs.writeFileSync(path.join(e, ".aider.conf.yml"), "model: x\n");
  A.build(e, ["aider"]);
  assert.equal(read(e, ".aider.conf.yml"), `model: x\n\n${A.MARKERS.yaml[0]}\nread: CONVENTIONS.md\n${A.MARKERS.yaml[1]}\n`);
});

test("windsurf's limit: rules over about 6,000 characters are refused for windsurf only", () => {
  const long = `## Harness rules\n\n${"A line of the rules that goes on. ".repeat(220)}\n`;
  const d = project(long);
  assert.ok(long.length > 6000);
  assert.throws(() => A.build(d, ["windsurf"]), /Windsurf reads about 6000 characters/);
  assert.ok(!exists(d, ".windsurfrules"));
  assert.deepEqual(A.build(d, ["claude", "codex"]).wrote.sort(), ["AGENTS.md", "CLAUDE.md"]);
  const huge = project(`## Harness rules\n\n${"x".repeat(A.MAX_BYTES)}\n`);
  assert.throws(() => A.build(huge, ["claude"]), /over 16384 bytes/);
});

test("a folder with no agents/rules.md says so", () => {
  assert.throws(() => A.build(tmp(), ["claude"]), /no agents.rules\.md/);
  assert.throws(() => A.check(tmp(), []), /no agents.rules\.md/);
});

test("check: nothing differs after a build; an edit inside a block, a missing file, a lost front matter and a changed source are all found", () => {
  const d = project();
  A.build(d, A.NAMES);
  assert.deepEqual(A.check(d, A.NAMES), []);
  assert.deepEqual(A.check(d), []);
  fs.writeFileSync(path.join(d, "GEMINI.md"), read(d, "GEMINI.md").replace("Test first.", "Test second."));
  assert.deepEqual(A.check(d, A.NAMES), ["GEMINI.md differs from agents/rules.md (Gemini CLI): run agents build"]);
  assert.deepEqual(A.check(d), ["GEMINI.md differs from agents/rules.md (Gemini CLI): run agents build"]); // also when nobody asked for it
  A.build(d, ["gemini"]);
  fs.unlinkSync(path.join(d, "AGENTS.md"));
  assert.deepEqual(A.check(d, ["codex"]), ["AGENTS.md is missing (OpenAI Codex): run agents build"]);
  assert.deepEqual(A.check(d, ["claude"]), []);
  A.build(d, ["codex"]);
  fs.writeFileSync(path.join(d, ".cursor", "rules", "harness.mdc"), read(d, ".cursor/rules/harness.mdc").replace(/^---[\s\S]*?---\n/, ""));
  assert.match(A.check(d, ["cursor"]).join("\n"), /lost its front matter/);
});

test("check: a file with no block counts only for an agent you use; a person's text outside the block never counts; CRLF is fine", () => {
  const d = project();
  fs.writeFileSync(path.join(d, "CLAUDE.md"), "# my own file, no block\n");
  assert.deepEqual(A.check(d, []), []);
  assert.deepEqual(A.check(d, ["claude"]), ["CLAUDE.md has no harness block (Claude Code): run agents build"]);
  A.build(d, ["claude"]);
  fs.writeFileSync(path.join(d, "CLAUDE.md"), `Extra text.\r\n${read(d, "CLAUDE.md").replace(/\n/g, "\r\n")}And more.\r\n`);
  assert.deepEqual(A.check(d, ["claude"]), []);
});

test("the command line: build, check (exit 1 on drift), list, the config's instructionFiles, and an unknown agent", () => {
  const d = project();
  fs.writeFileSync(path.join(d, "harness.config.json"), JSON.stringify({ instructionFiles: ["gemini", "claude"] }));
  assert.match(cli(d, "build").stdout, /wrote GEMINI.md[\s\S]*wrote CLAUDE.md|wrote CLAUDE.md[\s\S]*wrote GEMINI.md/);
  assert.ok(!exists(d, "AGENTS.md"));
  const ok = cli(d, "check");
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /every instruction file matches/);
  fs.appendFileSync(path.join(d, "agents", "rules.md"), "3. A new rule.\n");
  const bad = cli(d, "check");
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /CLAUDE\.md differs from agents\/rules\.md/);
  assert.equal(cli(d, "build", "--agents", "codex").status, 0);
  assert.ok(exists(d, "AGENTS.md"));
  assert.equal(cli(d, "build", "--agents", "emacs").status, 1);
  assert.equal(cli(d).status, 1);
  const list = cli(d, "list").stdout;
  for (const f of Object.values(FILES).flat()) assert.ok(list.includes(f), f);
});

test("with no config and no --agents the default is claude and codex", () => {
  const d = project();
  cli(d, "build");
  assert.deepEqual(["CLAUDE.md", "AGENTS.md"].map((f) => exists(d, f)), [true, true]);
  assert.ok(!exists(d, "GEMINI.md"));
});

test("this repository's own instruction files match agents/rules.md (npm run check:agents)", () => {
  assert.deepEqual(A.check(KIT, ["claude", "codex"]), []);
  assert.equal(cli(KIT, "check").status, 0);
});

// init with a choice of agents
test("init --agents writes only those agents' files, records them in the config, and undo takes each out again", () => {
  for (const pick of [["gemini"], ["cursor", "copilot"], ["windsurf", "aider"], A.NAMES]) {
    const d = tmp();
    const r = S.init(KIT, d, { agents: pick });
    assert.deepEqual(r.agents, pick);
    const wanted = pick.flatMap((a) => FILES[a]);
    for (const f of Object.values(FILES).flat()) assert.equal(exists(d, f), wanted.includes(f), `${pick} ${f}`);
    assert.deepEqual(JSON.parse(read(d, "harness.config.json")).instructionFiles, pick);
    assert.deepEqual(A.check(d, pick), []);
    assert.deepEqual(cli(d, "check").status, 0);
    const u = S.undo(d);
    assert.deepEqual(u.left, []);
    assert.deepEqual(fs.readdirSync(d), [], pick.join());
  }
});

test("init leaves a person's own Aider read: list and a foreign Cursor rule alone without --force, and keeps copies with it", () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, ".aider.conf.yml"), "read: [STYLE.md]\n");
  const r = S.init(KIT, d, { agents: ["aider"] });
  assert.match(r.manual[0], /by hand/);
  assert.equal(read(d, ".aider.conf.yml"), "read: [STYLE.md]\n");
  S.undo(d);
  assert.equal(read(d, ".aider.conf.yml"), "read: [STYLE.md]\n");
  const e = tmp();
  fs.mkdirSync(path.join(e, ".cursor", "rules"), { recursive: true });
  fs.writeFileSync(path.join(e, ".cursor", "rules", "harness.mdc"), "mine\n");
  assert.throws(() => S.init(KIT, e, { agents: ["cursor"] }), /harness\.mdc/);
  assert.equal(read(e, ".cursor/rules/harness.mdc"), "mine\n");
  S.init(KIT, e, { agents: ["cursor"], force: true });
  assert.ok(A.hasBlock(read(e, ".cursor/rules/harness.mdc"), "mdc"));
  assert.equal(read(e, ".harness/backup/.cursor/rules/harness.mdc"), "mine\n");
  S.undo(e);
  assert.equal(read(e, ".cursor/rules/harness.mdc"), "mine\n");
});

test("init command line: --agents, a bad name, all, and the default without a terminal", () => {
  const run = (...a) => spawnSync(process.execPath, [path.join(KIT, "bin", "init.js"), ...a], { encoding: "utf8" });
  const d = path.join(tmp(), "p");
  const ok = run(d, "--agents", "gemini,aider");
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /gemini, aider/);
  assert.ok(exists(d, "GEMINI.md") && exists(d, "CONVENTIONS.md") && !exists(d, "AGENTS.md"));
  const bad = run(path.join(tmp(), "q"), "--agents", "emacs");
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /don't know the agent "emacs"/);
  const all = path.join(tmp(), "r");
  assert.equal(run(all, "--agents", "all").status, 0);
  for (const f of Object.values(FILES).flat()) assert.ok(exists(all, f), f);
  const dflt = path.join(tmp(), "s");
  run(dflt);
  assert.ok(exists(dflt, "CLAUDE.md") && exists(dflt, "AGENTS.md") && !exists(dflt, "GEMINI.md"));
});

test("a project with every agent holds no private word", () => {
  const d = tmp();
  S.init(KIT, d, { agents: A.NAMES });
  assert.deepEqual(checkFolder(d, { noNames: true }).blocked, []);
});

test("the model guidance: every role file names its tier, models.md covers each role, tiers and vendor examples marked as examples", () => {
  const md = fs.readFileSync(path.join(KIT, "handbook", "models.md"), "utf8");
  for (const role of ["leader", "builder", "reviewer", "optimizer", "researcher", "librarian"]) {
    assert.match(fs.readFileSync(path.join(KIT, "templates", "roles", `${role}.md`), "utf8"), /^Model tier: (strong|standard|small)/m, role);
    assert.match(md, new RegExp(`\\| ${role} \\|`), role);
  }
  for (const word of ["smallest model that does the job", "strong", "standard", "small", "Opus", "Sonnet", "Haiku", "OpenAI", "Google", "examples", "models", "self-improvement"]) assert.ok(md.toLowerCase().includes(word.toLowerCase()), word);
  assert.match(md, /order of the tiers is not stated/); // the unverified row says so
  assert.match(fs.readFileSync(path.join(KIT, "agents", "rules.md"), "utf8"), /smallest model that does the job/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(KIT, "templates", "harness.config.json"), "utf8")).models, { strong: "", standard: "", small: "" });
});
