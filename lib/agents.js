"use strict";
// One source of truth, agents/rules.md, and a generator that writes each agent's own instruction file from it, so that they never
// drift. The file names, places and quirks come from the agents' own documentation as their public documentation says (see README, "Agents"):
//
//   claude    Claude Code      CLAUDE.md                          (also reads @imports; a copy is used so each file stands alone)
//   codex     OpenAI Codex     AGENTS.md                          (32 KiB in all; Cursor, Copilot's coding agent and Windsurf read it too)
//   gemini    Gemini CLI       GEMINI.md                          (reads AGENTS.md only if configured, so it gets its own)
//   cursor    Cursor           .cursor/rules/harness.mdc          (needs front matter; a plain .md there is ignored)
//   copilot   GitHub Copilot   .github/copilot-instructions.md
//   windsurf  Windsurf         .windsurfrules                     (the older file, still read; its rules are limited to about 6,000 characters)
//   aider     Aider            CONVENTIONS.md + a line in .aider.conf.yml   (not auto-loaded: `read: CONVENTIONS.md` loads it)
//
// A person's own text in a file is never touched: the rules are a marked block. A file that is wholly the kit's (the Cursor rule) is
// refused if someone else's file is already there. The file names are examples of today; check an agent's current documentation.
const fs = require("fs");
const path = require("path");
const { writeWhole } = require("./write");

const MD = ["<!-- harness:begin (built from agents/rules.md; do not edit inside the block) -->", "<!-- harness:end -->"];
const YAML = ["# harness:begin (built from agents/rules.md; do not edit inside the block)", "# harness:end"];
const MARKERS = { md: MD, mdc: MD, yaml: YAML };
const MAX_BYTES = 16 * 1024; // far under every agent's own limit (Codex 32 KiB)
const SOURCE = path.join("agents", "rules.md");

const MDC_HEAD = ["---", "description: The harness rules for this project: jobs, review, tests, records, model tiers.", "alwaysApply: true", "---", ""].join("\n");
const AIDER_LINE = "read: CONVENTIONS.md";

const AGENTS = {
  claude: { label: "Claude Code", files: [{ path: "CLAUDE.md", kind: "md" }] },
  codex: { label: "OpenAI Codex", files: [{ path: "AGENTS.md", kind: "md" }] },
  gemini: { label: "Gemini CLI", files: [{ path: "GEMINI.md", kind: "md" }] },
  cursor: { label: "Cursor", files: [{ path: ".cursor/rules/harness.mdc", kind: "mdc" }] },
  copilot: { label: "GitHub Copilot", files: [{ path: ".github/copilot-instructions.md", kind: "md" }] },
  windsurf: { label: "Windsurf", files: [{ path: ".windsurfrules", kind: "md" }], maxChars: 6000 },
  aider: { label: "Aider", files: [{ path: "CONVENTIONS.md", kind: "md" }, { path: ".aider.conf.yml", kind: "yaml" }] },
};
const NAMES = Object.keys(AGENTS);
const DEFAULT = ["claude", "codex"];

const re = (kind) => { const [b, e] = MARKERS[kind]; return new RegExp(`${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n?`); };
const hasBlock = (text, kind = "md") => re(kind).test(String(text));

// "claude,codex" or a list, checked. "all" means every agent.
function parseAgents(value) {
  const list = Array.isArray(value) ? value : String(value || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const chosen = list.includes("all") ? NAMES : list;
  for (const a of chosen) if (!AGENTS[a]) throw new Error(`I don't know the agent "${a}": use ${NAMES.join(", ")} or all`);
  if (!chosen.length) throw new Error("no agent chosen");
  return [...new Set(chosen)];
}

function source(root) {
  const file = path.join(root, SOURCE);
  if (!fs.existsSync(file)) throw new Error(`no ${SOURCE.replace(/\\/g, "/")} in ${root}: that file is the one source of the agents' instruction files`);
  return fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").trimEnd();
}

// The block of one file of one agent, as text: the rules, or for the Aider config the one line that loads them.
function block(rules, kind, agent, file) {
  const [b, e] = MARKERS[kind];
  const body = kind === "yaml" ? `${AIDER_LINE}` : rules;
  if (Buffer.byteLength(body) > MAX_BYTES) throw new Error(`agents/rules.md is over ${MAX_BYTES} bytes: shorten it`);
  const limit = AGENTS[agent].maxChars;
  if (limit && body.length > limit && kind !== "yaml") throw new Error(`${AGENTS[agent].label} reads about ${limit} characters of rules; agents/rules.md has ${body.length}. Shorten it, or leave ${agent} out.`);
  const text = `${b}\n${body}\n${e}\n`;
  return kind === "mdc" ? `${MDC_HEAD}${text}` : text;
}

// The text with the block in it: replaced if it was there, else added at the end after a blank line.
function withBlock(text, newBlock, kind = "md") {
  const t = String(text).replace(/\r\n/g, "\n");
  const body = kind === "mdc" ? newBlock.slice(MDC_HEAD.length) : newBlock;
  if (hasBlock(t, kind)) return t.replace(re(kind), () => body);
  return `${t}${t && !t.endsWith("\n\n") ? (t.endsWith("\n") ? "\n" : "\n\n") : ""}${body}`;
}

// The text without the block. What was there before is back as it was, with one closing line break.
function stripBlock(text, kind = "md") {
  const t = String(text).replace(/\r\n/g, "\n").replace(re(kind), "");
  return t.trim() ? `${t.replace(/^\n+/, "").replace(/\s+$/, "")}\n` : "";
}

// What one agent's files should hold: [{ path, kind, text }] (text = the whole file for a file the kit owns, the block otherwise).
function generate(root, agent) {
  const rules = source(root);
  return AGENTS[agent].files.map((f) => ({ path: f.path, kind: f.kind, text: block(rules, f.kind, agent, f.path) }));
}

const readIf = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null);
const hasReadKey = (yaml) => /^\s*read\s*:/m.test(yaml);

// Writes the files of the chosen agents into root. Returns { wrote: [path], manual: [message] }. Throws, writing nothing, when a file
// that the kit would own wholly (the Cursor rule) is someone else's.
function build(root, agents) {
  const plans = [];
  for (const a of agents) for (const g of generate(root, a)) plans.push({ agent: a, ...g });
  const manual = [];
  for (const p of plans) {
    const old = readIf(path.join(root, p.path));
    if (p.kind === "mdc" && old !== null && !hasBlock(old, "mdc")) throw new Error(`${p.path} already exists and is not the kit's: move it, or leave ${p.agent} out`);
    if (p.kind === "yaml" && old !== null && !hasBlock(old, "yaml") && hasReadKey(old)) p.skip = true;
  }
  const wrote = [];
  for (const p of plans) {
    if (p.skip) { manual.push(`${p.path} already has a read: list: add "CONVENTIONS.md" to it by hand`); continue; }
    const file = path.join(root, p.path);
    const old = readIf(file);
    writeWhole(file, p.kind === "mdc" && old === null ? p.text : withBlock(old || "", p.text, p.kind));
    wrote.push(p.path);
  }
  return { wrote, manual };
}

// Drift: what is wrong with the instruction files of a folder. `required` agents must have every file; any file that carries the kit's
// block must hold exactly what agents/rules.md makes. Returns plain problems; [] when nothing differs.
function check(root, required = []) {
  const problems = [];
  const rules = source(root);
  for (const a of NAMES) {
    for (const f of AGENTS[a].files) {
      const old = readIf(path.join(root, f.path));
      const want = block(rules, f.kind, a, f.path);
      const body = f.kind === "mdc" ? want.slice(MDC_HEAD.length) : want;
      if (old === null) { if (required.includes(a)) problems.push(`${f.path} is missing (${AGENTS[a].label}): run agents build`); continue; }
      const text = old.replace(/\r\n/g, "\n");
      if (!hasBlock(text, f.kind)) {
        if (required.includes(a) && !(f.kind === "yaml" && hasReadKey(text))) problems.push(`${f.path} has no harness block (${AGENTS[a].label}): run agents build`);
        continue;
      }
      if (text.match(re(f.kind))[0] !== body) problems.push(`${f.path} differs from agents/rules.md (${AGENTS[a].label}): run agents build`);
      if (f.kind === "mdc" && !text.startsWith(MDC_HEAD)) problems.push(`${f.path} lost its front matter (Cursor ignores it without)`);
    }
  }
  return problems;
}

module.exports = { AGENTS, NAMES, DEFAULT, MARKERS, MAX_BYTES, SOURCE, MDC_HEAD, AIDER_LINE, parseAgents, source, block, generate, build, check, hasBlock, withBlock, stripBlock, hasReadKey };
