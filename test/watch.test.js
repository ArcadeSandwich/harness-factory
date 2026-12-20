"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const claude = require("../lib/watch/claude-code");
const codex = require("../lib/watch/codex");
const { classify } = require("../lib/watch/state");
const { snapshot, table } = require("../lib/watch");
const { serve } = require("../lib/watch/serve");
const { clean, readTail } = require("../lib/watch/text");
const { wakeReasons, wakeLoop, parseMinutes, wakeText, seenByLead } = require("../lib/wake");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "kit-watch-"));
const jl = (lines) => lines.map((l) => JSON.stringify(l)).join("\n") + "\n";
const T = (s) => new Date(Date.parse("2026-12-20T10:00:00.000Z") + s * 1000).toISOString();
const say = (ts, text = "ok", stop = "end_turn") => ({ type: "assistant", timestamp: ts, message: { role: "assistant", stop_reason: stop, content: [{ type: "text", text }] } });
const tool = (ts, name, input = {}, id = "t1") => ({ type: "assistant", timestamp: ts, message: { role: "assistant", stop_reason: "tool_use", content: [{ type: "tool_use", id, name, input }] } });
const prompt = (ts, text = "go") => ({ type: "user", timestamp: ts, message: { role: "user", content: text } });
const result = (ts, id) => ({ type: "user", timestamp: ts, message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "x" }] } });
const LEAD = ["lead"];

// A fake Claude home with one running session (this process) called `name`, and its conversation.
function claudeHome(name, lines, running = true) {
  const home = tmp();
  fs.mkdirSync(path.join(home, "projects", "p"), { recursive: true });
  fs.mkdirSync(path.join(home, "sessions"));
  if (running) fs.writeFileSync(path.join(home, "sessions", `${process.pid}.json`), JSON.stringify({ pid: process.pid, sessionId: "s1", name, status: "busy" }));
  fs.writeFileSync(path.join(home, "projects", "p", "s1.jsonl"), jl([{ type: "custom-title", customTitle: name, sessionId: "s1" }, ...lines]));
  return home;
}

test("text: lines are cleaned: one line, short, keys and long strings replaced", () => {
  assert.equal(clean("a\n  b\t c"), "a b c");
  assert.equal(clean("key sk-abcdef123456 and ghp_zzzzzzzz"), "key … and …");
  assert.equal(clean("x".repeat(40)), "…");
  assert.ok(clean("word ".repeat(100)).length <= 120);
  assert.equal(clean(null), "");
});

test("claude-code: the facts of a working agent, its todo step and its last tool", () => {
  const f = claude.extract([jl([prompt(T(0)), tool(T(1), "TodoWrite", { todos: [{ content: "Write the test", status: "in_progress", activeForm: "Writing the test" }, { content: "Then more", status: "pending" }] }), tool(T(2), "Edit", { file_path: "C:/x/a.js" }, "t2")]).trim()][0].split("\n"), LEAD);
  assert.deepEqual([f.step, f.lastTool, f.turnEnded, f.asksOwner, f.lastTs], ["Writing the test", "editing a.js", false, false, T(2)]);
});

test("claude-code: a message to the lead, then the end of the turn, is waiting for the lead; a new prompt clears it", () => {
  const lines = [prompt(T(0)), tool(T(1), "SendMessage", { to: "lead", message: "DONE J1" }), say(T(2))];
  const f = claude.extract(lines.map((l) => JSON.stringify(l)), LEAD);
  assert.deepEqual([f.toLead, f.lastMessageTo, f.lastMessageAt, f.turnEnded], [true, "lead", T(1), true]);
  const g = claude.extract([...lines, prompt(T(9)), say(T(10))].map((l) => JSON.stringify(l)), LEAD);
  assert.deepEqual([g.toLead, g.lastMessageAt], [false, null]);
  assert.equal(claude.extract(lines.map((l) => JSON.stringify(l)), ["someone else"]).toLead, false);
});

test("claude-code: an unanswered question to the owner counts, an answered one doesn't", () => {
  const asked = [prompt(T(0)), tool(T(1), "AskUserQuestion", {}, "q1")];
  assert.equal(claude.extract(asked.map((l) => JSON.stringify(l)), LEAD).asksOwner, true);
  assert.equal(claude.extract([...asked, result(T(2), "q1")].map((l) => JSON.stringify(l)), LEAD).asksOwner, false);
});

test("claude-code: broken lines and odd shapes are ignored", () => {
  const f = claude.extract(["not json", "[]", "null", JSON.stringify({ type: "assistant" }), JSON.stringify(say(T(1)))], LEAD);
  assert.deepEqual([f.turnEnded, f.lastTs], [true, T(1)]);
});

test("claude-code: an agent is found by its running session's name, or by the title in its conversation", () => {
  const home = claudeHome("builder", [prompt(T(0)), tool(T(1), "Read", { file_path: "b.js" })]);
  const r = claude.reader(home, LEAD, Date.now());
  assert.equal(r.running("builder").status, "busy");
  assert.equal(r.running("nobody"), null);
  assert.equal(r.facts("builder").lastTool, "reading b.js");
  assert.equal(r.facts("nobody"), null);
  const closed = claudeHome("reviewer", [say(T(1))], false); // no running session: found by its title
  const c = claude.reader(closed, LEAD, Date.now());
  assert.equal(c.running("reviewer"), null);
  assert.equal(c.facts("reviewer").turnEnded, true);
});

test("claude-code: a dead process doesn't count as running, and an old conversation is not looked at", () => {
  const home = claudeHome("builder", [say(T(1))], false);
  fs.writeFileSync(path.join(home, "sessions", "999999.json"), JSON.stringify({ pid: 999999, sessionId: "s1", name: "builder", status: "busy" }));
  assert.deepEqual(claude.runningSessions(home), []);
  const old = new Date(Date.now() - 30 * 86400000);
  fs.utimesSync(path.join(home, "projects", "p", "s1.jsonl"), old, old);
  assert.deepEqual(claude.conversations(home), []);
  assert.equal(claude.reader(home, LEAD).facts("builder"), null);
});

test("state: working, stuck, idle, asleep, waiting for the lead or the owner", () => {
  const now = Date.parse(T(0)) + 3600000;
  const ag = { name: "a", role: "builder" };
  const f = (extra = {}) => ({ step: "s", lastTool: null, lastTs: new Date(now - 60000).toISOString(), turnEnded: false, asksOwner: false, toLead: false, ...extra });
  const busy = { status: "busy" };
  assert.equal(classify(ag, busy, f(), now).state, "working");
  assert.equal(classify(ag, busy, f({ lastTs: new Date(now - 11 * 60000).toISOString() }), now).state, "stuck");
  assert.equal(classify(ag, busy, f({ lastTs: null }), now).state, "working"); // an unknown time is no proof of being stuck
  assert.equal(classify(ag, busy, f({ turnEnded: true }), now).state, "idle");
  assert.equal(classify(ag, null, f({ turnEnded: true }), now).state, "asleep");
  assert.equal(classify(ag, null, null, now).state, "asleep");
  assert.equal(classify(ag, busy, f({ turnEnded: true, toLead: true }), now).state, "waiting-lead");
  assert.equal(classify(ag, null, f({ turnEnded: true, toLead: true }), now).state, "waiting-lead"); // even when closed
  assert.equal(classify(ag, busy, f({ asksOwner: true }), now).state, "waiting-owner");
  assert.equal(classify(ag, busy, f({ lastTs: new Date(now - 11 * 60000).toISOString() }), now, { stuckMinutes: 20 }).state, "working");
  assert.deepEqual(Object.keys(classify(ag, busy, f(), now)).sort(), ["msgAt", "name", "role", "since", "state", "step"]);
});

function project(name, lines) {
  const root = tmp();
  fs.writeFileSync(path.join(root, "harness.config.json"), JSON.stringify({ lead: { names: LEAD }, agents: [{ name: "lead", role: "leader" }, { name, role: "builder" }, { name: "idleone", role: "reviewer" }], watch: { adapter: "claude-code" } }));
  fs.writeFileSync(path.join(root, "jobs.json"), JSON.stringify({ jobs: [{ id: "J1", feature: "f", owner: name, text: "t", stage: "ready", rounds: 0 }] }));
  return { root, home: claudeHome(name, lines) };
}

test("snapshot: every configured agent has a state, jobs and features come with it, and the table is plain", () => {
  const { root, home } = project("builder", [prompt(T(0)), tool(T(1), "Bash", {}), ]);
  const s = snapshot({ root, home, now: Date.parse(T(5)) });
  assert.deepEqual(s.agents.map((a) => [a.name, a.state]), [["lead", "asleep"], ["builder", "working"], ["idleone", "asleep"]]);
  assert.deepEqual([s.adapter, s.experimental, s.features], ["claude-code", false, [{ name: "f", status: "ready" }]]);
  const t = table(s);
  assert.match(t, /builder\s+working\s+running a command/);
  assert.match(t, /feature f: ready/);
  assert.doesNotMatch(t, /experimental/);
});

test("snapshot: a made-up adapter is an error, no config is an empty team, and the codex adapter says it is experimental", () => {
  assert.throws(() => snapshot({ root: tmp(), adapter: "nope" }), /no adapter nope/);
  assert.match(table(snapshot({ root: tmp(), home: tmp() })), /no agents in harness.config.json/);
  const s = snapshot({ root: tmp(), home: tmp(), adapter: "codex" });
  assert.equal(s.experimental, true);
  assert.match(table(s), /codex adapter is experimental/);
});

// Codex: the shapes are assumed, so the tests say what is assumed.
function codexHome() {
  const home = tmp();
  const day = path.join(home, "sessions", "2026", "12", "20");
  fs.mkdirSync(day, { recursive: true });
  const file = path.join(day, "rollout-2026-12-20T10-00-00-abc12345.jsonl");
  fs.writeFileSync(file, jl([
    { timestamp: T(0), type: "session_meta", payload: { id: "abc12345-0000", cwd: "/work/my-project" } },
    { timestamp: T(1), type: "event_msg", payload: { type: "user_message", message: "go" } },
    { timestamp: T(2), type: "response_item", payload: { type: "function_call", name: "shell" } },
  ]));
  return { home, file };
}

test("codex (experimental, assumed shapes): the agent is found by the working folder or the session id, and its state read", () => {
  const { home, file } = codexHome();
  assert.equal(codex.rollouts(home).length, 1);
  assert.deepEqual(codex.metaOf(file), { id: "abc12345-0000", cwd: "/work/my-project", sub: false });
  const agents = [{ name: "b", role: "builder", match: "my-project" }, { name: "c", role: "builder", match: "abc123" }, { name: "d", role: "builder", match: "elsewhere" }];
  const r = codex.reader(home, LEAD, Date.now(), agents);
  assert.equal(r.facts("b").lastTool, "running a command");
  assert.equal(r.facts("b").turnEnded, false);
  assert.ok(r.facts("c"));
  assert.equal(r.facts("d"), null);
  assert.ok(r.running("b")); // written to just now
});

test("codex: the end of a turn, and an approval waiting for the owner", () => {
  const e = (kind, ts) => JSON.stringify({ timestamp: ts, type: "event_msg", payload: { type: kind } });
  assert.equal(codex.extract([e("task_started", T(0)), e("task_complete", T(1))]).turnEnded, true);
  assert.equal(codex.extract([e("task_started", T(0)), e("exec_approval_request", T(1))]).asksOwner, true);
  assert.equal(codex.extract([e("task_started", T(0)), e("apply_patch_approval_request", T(1))]).asksOwner, true);
  assert.equal(codex.extract([e("task_started", T(0)), e("request_user_input", T(1))]).asksOwner, true);
  // the agent goes on once it is answered: a command begins, a patch applies, or the owner writes
  for (const goes of ["exec_command_begin", "patch_apply_begin", "mcp_tool_call_begin", "user_message", "task_complete", "turn_aborted"]) {
    assert.equal(codex.extract([e("task_started", T(0)), e("exec_approval_request", T(1)), e(goes, T(2))]).asksOwner, false, goes);
  }
  assert.equal(codex.extract([e("task_started", T(0)), e("exec_command_begin", T(1))]).lastTool, "running a command");
  assert.equal(codex.extract([e("exec_command_begin", T(1)), e("patch_apply_begin", T(2))]).lastTool, "editing files");
  assert.equal(codex.extract(["junk", "{}", JSON.stringify({ payload: 5 })]).turnEnded, false);
});

test("codex: a sub-agent's own log is never taken for the agent", () => {
  const { home } = codexHome();
  const day = path.join(home, "sessions", "2026", "12", "20");
  fs.writeFileSync(path.join(day, "rollout-2026-12-20T11-00-00-sub99999.jsonl"), jl([{ timestamp: T(100), type: "session_meta", payload: { id: "sub99999", cwd: "/work/my-project", parent_thread_id: "abc12345-0000", agent_role: "worker" } }, { timestamp: T(101), type: "event_msg", payload: { type: "task_complete" } }]));
  const r = codex.reader(home, LEAD, Date.now(), [{ name: "b", match: "my-project" }]);
  assert.equal(r.facts("b").lastTs, T(2)); // the main log, not the newer sub-agent's
});

test("codex: where the logs are: CODEX_HOME first, else the usual folder", () => {
  const { homeOf } = require("../lib/watch");
  const was = process.env.CODEX_HOME;
  process.env.CODEX_HOME = "/somewhere/else";
  try { assert.equal(homeOf("codex"), "/somewhere/else"); } finally { if (was === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = was; }
  const wasClaude = process.env.CLAUDE_CONFIG_DIR;
  delete process.env.CLAUDE_CONFIG_DIR;
  try { assert.equal(path.basename(homeOf("claude-code")), ".claude"); } finally { if (wasClaude !== undefined) process.env.CLAUDE_CONFIG_DIR = wasClaude; }
});

test("codex: a folder with no sessions gives no files and no facts, never an error", () => {
  const home = tmp();
  assert.deepEqual(codex.rollouts(home), []);
  assert.equal(codex.reader(home, LEAD, Date.now(), [{ name: "b" }]).facts("b"), null);
});

const ag = (name, state, extra = {}) => ({ name, role: name === "lead" ? "leader" : "builder", state, step: "s", ...extra });
const snap = (agents, features = []) => ({ agents, features });

test("wake: the first snapshot is the baseline; a new stuck or waiting agent wakes the lead; the lead's own state never does", () => {
  assert.deepEqual(wakeReasons(null, snap([ag("a", "stuck")])), []);
  const prev = snap([ag("lead", "working"), ag("a", "working")]);
  assert.match(wakeReasons(prev, snap([ag("lead", "working"), ag("a", "stuck")]))[0], /a is stuck: s/);
  assert.equal(wakeReasons(prev, snap([ag("lead", "waiting-owner"), ag("a", "working")])).length, 0);
  assert.equal(wakeReasons(prev, snap([ag("lead", "working"), ag("a", "waiting-owner")])).length, 1);
  assert.equal(wakeReasons(snap([ag("a", "stuck")]), snap([ag("a", "stuck")])).length, 0); // the same state twice
  assert.equal(wakeReasons(prev, snap([ag("lead", "working"), ag("a", "idle")])).length, 0);
});

test("wake: a feature turning ready or halted wakes the lead", () => {
  assert.match(wakeReasons(snap([], [{ name: "f", status: "open" }]), snap([], [{ name: "f", status: "ready" }]))[0], /feature f is ready/);
  assert.match(wakeReasons(snap([], [{ name: "f", status: "open" }]), snap([], [{ name: "f", status: "halted" }]))[0], /feature f is halted/);
  assert.equal(wakeReasons(snap([], [{ name: "f", status: "ready" }]), snap([], [{ name: "f", status: "ready" }])).length, 0);
});

test("wake: a message the lead has been active since doesn't wake it again, however often the state flaps; a newer one does", () => {
  const lead = (since) => ag("lead", "working", { since });
  const w = (msgAt) => ag("a", "waiting-lead", { msgAt });
  const prev = snap([lead(T(30)), ag("a", "asleep")]);
  assert.equal(wakeReasons(prev, snap([lead(T(30)), w(T(10))])).length, 0);
  assert.equal(wakeReasons(prev, snap([lead(T(30)), w(T(30))])).length, 0);
  assert.equal(wakeReasons(prev, snap([lead(T(30)), w(T(31))])).length, 1);
  assert.equal(wakeReasons(prev, snap([lead(T(30)), w(null)])).length, 1); // unknown: wake
  assert.equal(wakeReasons(prev, snap([lead(null), w(T(10))])).length, 1);
  assert.equal(seenByLead({ msgAt: T(1) }, null), false);
  let p = snap([lead(T(60)), w(T(5))]);
  let wakes = 0;
  for (let i = 0; i < 12; i++) { const n = snap([lead(T(60 + i)), i % 2 ? w(T(5)) : ag("a", "asleep")]); wakes += wakeReasons(p, n).length; p = n; }
  assert.equal(wakes, 0);
});

test("wake loop: ends with the reasons, ends quiet at the limit, and a chat already waiting at the first tick doesn't end it", async () => {
  const waiting = () => snap([ag("lead", "working", { since: T(1) }), ag("a", "waiting-lead", { msgAt: T(9) })]);
  assert.equal(await wakeLoop({ take: waiting, intervalMs: 5, maxMs: 40 }), "quiet");
  let n = 0;
  const reason = await wakeLoop({ take: () => snap([ag("lead", "working"), ag("a", n++ < 2 ? "working" : "stuck")]), intervalMs: 5, maxMs: 60000 });
  assert.match(reason, /a is stuck/);
});

test("wake loop: errors never throw; too many in a row end it with the reason; a write or extra error is ignored", async () => {
  let n = 0;
  const boom = await wakeLoop({ take: () => { if (n++ > 0) throw new Error("broken log"); return snap([]); }, intervalMs: 5, maxMs: 60000, maxErrors: 3 });
  assert.match(boom, /watch failed: broken log/);
  const q = await wakeLoop({ take: () => snap([]), write: () => { throw new Error("w"); }, extra: () => { throw new Error("e"); }, intervalMs: 5, maxMs: 40 });
  assert.equal(q, "quiet");
  const x = await wakeLoop({ take: () => snap([]), extra: () => ["IMPROVE J1 a optimize"], intervalMs: 5, maxMs: 60000 });
  assert.equal(x, "IMPROVE J1 a optimize");
});

test("wake: --max-minutes must be a positive number, and the text starts with the focus", () => {
  assert.equal(parseMinutes([]), 60);
  assert.equal(parseMinutes(["--max-minutes", "2"]), 2);
  assert.throws(() => parseMinutes(["--max-minutes", "0"]), /positive/);
  assert.throws(() => parseMinutes(["--max-minutes", "x"]), /positive/);
  const root = tmp();
  fs.writeFileSync(path.join(root, "FOCUS.md"), "In short: **be better**\n");
  assert.equal(wakeText(root, "quiet"), "FOCUS: be better\nquiet");
  assert.equal(wakeText(tmp(), "quiet"), "FOCUS: (FOCUS.md missing)\nquiet");
});

test("serve: the state as JSON on this computer only, read-only, and no other address", async () => {
  await assert.rejects(serve({ getState: () => null, host: "0.0.0.0" }), /this computer only/);
  await assert.rejects(serve({ getState: () => null, host: "192.168.1.5" }), /this computer only/);
  let state = null;
  const server = await serve({ getState: () => state, port: 0 });
  const port = server.address().port;
  const get = (p, method = "GET") => new Promise((resolve, reject) => { const r = http.request({ host: "127.0.0.1", port, path: p, method }, (res) => { let b = ""; res.on("data", (c) => (b += c)); res.on("end", () => resolve({ status: res.statusCode, body: b })); }); r.on("error", reject); r.end(); });
  try {
    assert.equal(server.address().address, "127.0.0.1");
    assert.equal((await get("/state.json")).status, 503);
    state = { at: "x", agents: [] };
    const ok = await get("/state.json");
    assert.deepEqual([ok.status, JSON.parse(ok.body)], [200, state]);
    assert.equal((await get("/other")).status, 404);
    assert.equal((await get("/state.json", "POST")).status, 405);
  } finally { server.close(); }
});

test("the command line: a table, JSON, a wake that ends quiet, and a bad adapter", () => {
  const { root, home } = project("builder", [prompt(T(0)), tool(T(1), "Read", { file_path: "a.js" })]);
  const cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, "..", "bin", "watch.js"), "--root", root, "--home", home, ...a], { encoding: "utf8" });
  assert.match(cli().stdout, /builder\s+\S+/);
  const j = JSON.parse(cli("--json").stdout);
  assert.equal(j.agents.length, 3);
  const quiet = cli("--wake", "--max-minutes", "0.02");
  assert.match(quiet.stdout, /^FOCUS: \(FOCUS.md missing\)\nquiet/);
  assert.match(cli("--wake", "--max-minutes", "-1").stdout, /FOCUS:.*\n--max-minutes needs/);
  assert.match(cli("--adapter", "nope").stdout, /no adapter nope/);
  assert.equal(cli("--adapter", "nope").status, 1);
});

test("readTail: only the last complete lines of a big file", () => {
  const f = path.join(tmp(), "big.log");
  fs.writeFileSync(f, Array.from({ length: 5000 }, (_, i) => `line ${i}`).join("\n") + "\n");
  const t = readTail(f, 1000);
  assert.equal(t[t.length - 1], "line 4999");
  assert.ok(t.length < 200 && !t[0].startsWith("ine"));
});

test("serve: a Host header that is not 127.0.0.1:<port> or localhost:<port> is refused (DNS rebinding)", async () => {
  const server = await serve({ getState: () => ({ at: "x", agents: [] }), port: 0 });
  const port = server.address().port;
  const status = (host) => new Promise((resolve, reject) => { const headers = host === undefined ? {} : { Host: host }; const r = http.request({ host: "127.0.0.1", port, path: "/state.json", headers, setHost: false }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode)); }); r.on("error", reject); r.end(); });
  try {
    assert.equal(await status(`127.0.0.1:${port}`), 200);
    assert.equal(await status(`localhost:${port}`), 200);
    for (const bad of [`evil.example:${port}`, `evil.example`, `127.0.0.1:${port + 1}`, `127.0.0.1.evil.example:${port}`, `localhost.evil.example:${port}`, "127.0.0.1", ""]) assert.equal(await status(bad), 403, bad);
  } finally { server.close(); }
});

test("serve: a Host of [::1]:<port> is accepted, since ::1 is an allowed bind address", async () => {
  const server = await serve({ getState: () => ({ at: "x", agents: [] }), port: 0 });
  const port = server.address().port;
  const status = (host) => new Promise((resolve, reject) => { const r = http.request({ host: "127.0.0.1", port, path: "/state.json", headers: { Host: host }, setHost: false }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode)); }); r.on("error", reject); r.end(); });
  try {
    assert.equal(await status(`[::1]:${port}`), 200);
    assert.equal(await status(`[::1]:${port + 1}`), 403);
    assert.equal(await status(`[::2]:${port}`), 403);
  } finally { server.close(); }
});
