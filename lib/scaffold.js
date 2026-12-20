"use strict";
// Scaffolds a harness into any project folder, and takes it out again. It never overwrites: it refuses when a file it would
// write exists, unless force is set; then the old file is kept in .harness/backup first. The agents' instruction files (AGENTS.md,
// CLAUDE.md, ...) only get a marked block (text round it is never touched); the one file that is wholly the kit's (the Cursor rule)
// is refused when someone else's is there. Everything it made is listed in .harness/manifest.json with a hash, so undo removes
// exactly that, and leaves a file that someone has changed since.
const fs = require("fs");
const path = require("path");
const A = require("./agents");
const { writeWhole, sha } = require("./write");

const MANIFEST = path.join(".harness", "manifest.json");
const BACKUP = path.join(".harness", "backup");
const TEMPLATES = ["PROTOCOL.md", "FOCUS.md", "lessons.md"];
const NOT_COPIED = new Set(["scaffold.js"]); // the kit's own, not the project's
const NOT_COPIED_BIN = new Set(["init.js"]);
const posix = (p) => p.split(path.sep).join("/");

function walk(dir, base = "") {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = base ? `${base}/${e.name}` : e.name;
    return e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel];
  });
}

// What init would write, in the kit's text: [{ rel, content }] (the agents' instruction files are not here: see A.build).
function plan(kitRoot, agents = A.DEFAULT) {
  const read = (rel) => fs.readFileSync(path.join(kitRoot, rel), "utf8");
  const items = [];
  for (const t of TEMPLATES) items.push({ rel: t, content: read(`templates/${t}`) });
  const config = JSON.parse(read("templates/harness.config.json"));
  config.instructionFiles = agents;
  items.push({ rel: "harness.config.json", content: JSON.stringify(config, null, 2) + "\n" });
  items.push({ rel: "jobs.json", content: JSON.stringify({ jobs: [] }) + "\n" });
  items.push({ rel: "agents/rules.md", content: read("agents/rules.md") });
  for (const r of walk(path.join(kitRoot, "templates", "roles"))) items.push({ rel: `roles/${r}`, content: read(`templates/roles/${r}`) });
  for (const r of walk(path.join(kitRoot, "handbook"))) items.push({ rel: `handbook/${r}`, content: read(`handbook/${r}`) });
  for (const r of walk(path.join(kitRoot, "bin"))) if (!NOT_COPIED_BIN.has(r)) items.push({ rel: `harness/bin/${r}`, content: read(`bin/${r}`) });
  for (const r of walk(path.join(kitRoot, "lib"))) if (!NOT_COPIED.has(r)) items.push({ rel: `harness/lib/${r}`, content: read(`lib/${r}`) });
  return items;
}

function readManifest(target) {
  try { return JSON.parse(fs.readFileSync(path.join(target, MANIFEST), "utf8")); } catch { return null; }
}

const instructionFiles = (agents) => agents.flatMap((a) => A.AGENTS[a].files.map((f) => ({ ...f, agent: a })));

// Where a copy of a file may go inside the backup folder: never over a copy that is already there (name, name.1, name.2, ...).
function freeBackup(target, rel) {
  for (let n = 0; ; n++) {
    const name = n ? `${rel}.${n}` : rel;
    if (!fs.existsSync(path.join(target, BACKUP, name))) return name;
  }
}
const readText = (file) => fs.readFileSync(file, "utf8");

// Returns { target, agents, written: [rel], backedUp: [rel], blocks: [rel], manual: [text], dryRun, inTheWay, hasHarness }. Throws,
// writing nothing, when something is in the way (a dry run only reports it).
function init(kitRoot, target, { force = false, dryRun = false, agents = A.DEFAULT } = {}) {
  target = path.resolve(target);
  agents = A.parseAgents(agents);
  const items = plan(kitRoot, agents);
  const has = (rel) => fs.existsSync(path.join(target, rel));
  const inTheWay = items.filter((i) => has(i.rel)).map((i) => i.rel);
  const files = instructionFiles(agents);
  for (const f of files) {
    const text = has(f.path) ? readText(path.join(target, f.path)) : null;
    f.existed = text !== null;
    f.mine = text !== null && A.hasBlock(text, f.kind);
    f.ownList = f.kind === "yaml" && text !== null && !f.mine && A.hasReadKey(text); // a person's own read: list is not ours to change
  }
  const conflicts = files.filter((f) => f.existed && !f.mine && !f.ownList).map((f) => f.path);
  const prior = readManifest(target);
  if (dryRun) return { target, agents, written: items.map((i) => i.rel), backedUp: [...inTheWay], inTheWay: [...inTheWay, ...conflicts], hasHarness: !!prior, blocks: files.map((f) => f.path), manual: [], dryRun: true };
  if (prior && !force) throw new Error(`${target} already has a harness (${MANIFEST}). Use --undo first, or --force to set it up again.`);
  if ((inTheWay.length || conflicts.length) && !force) {
    throw new Error(`Not written: these files already exist (use --force to keep a copy of each in ${posix(BACKUP)} and go on):\n- ${[...inTheWay, ...conflicts].join("\n- ")}`);
  }
  const was = (prior && prior.files) || {};
  const manifestFiles = {};
  const backedUp = [];
  const keep = (rel) => { const name = freeBackup(target, rel); writeWhole(path.join(target, BACKUP, name), fs.readFileSync(path.join(target, rel))); backedUp.push(rel); return name; };
  // A file the kit wrote earlier and nobody changed is the kit's own: it needs no copy, and it keeps pointing at the user's
  // original from the first run. Anything else that stands in the way is copied, and never over an earlier copy.
  const saveFor = (rel) => {
    const old = was[rel];
    const prevBackup = old && old.backup ? (old.backup === true ? rel : old.backup) : false;
    if (old && sha(readText(path.join(target, rel))) === old.sha) return prevBackup;
    const copy = keep(rel);
    return prevBackup || copy;
  };
  for (const i of items) {
    const backup = has(i.rel) ? saveFor(i.rel) : false;
    writeWhole(path.join(target, i.rel), i.content);
    manifestFiles[i.rel] = { sha: sha(i.content), backup };
  }
  const blockBackup = {};
  for (const f of files) {
    if (!f.existed || f.ownList) continue;
    let b = false;
    if (f.mine) b = (prior && prior.blocks && prior.blocks[f.path] && prior.blocks[f.path].backup) || false;
    else b = keep(f.path); // a copy before the block goes in (or the foreign rule goes out)
    blockBackup[f.path] = b;
    if (f.kind === "mdc" && !f.mine) fs.unlinkSync(path.join(target, f.path)); // it can't share a file: the kit's whole file takes its place
  }
  const r = A.build(target, agents);
  const blocks = {};
  for (const f of files) {
    if (!r.wrote.includes(f.path)) continue;
    if (f.kind === "mdc") manifestFiles[f.path] = { sha: sha(readText(path.join(target, f.path))), backup: blockBackup[f.path] || false };
    else blocks[f.path] = { kind: f.kind, created: f.existed ? !!(prior && prior.blocks && prior.blocks[f.path] && prior.blocks[f.path].created) : true, backup: blockBackup[f.path] || false };
  }
  writeWhole(path.join(target, MANIFEST), JSON.stringify({ version: 3, agents, files: manifestFiles, blocks }, null, 1) + "\n");
  return { target, agents, written: items.map((i) => i.rel), backedUp, blocks: files.filter((f) => r.wrote.includes(f.path)).map((f) => f.path), manual: r.manual };
}

// Takes out what init made. Returns { removed: [rel], restored: [rel], left: [rel] } (left: changed since, so not touched). A saved
// original goes back even when the kit's file is gone; only the copies it restores from are deleted, any other copy stays.
function undo(target) {
  target = path.resolve(target);
  const m = readManifest(target);
  if (!m) throw new Error(`${target} has no ${posix(MANIFEST)}: nothing to undo`);
  const removed = [];
  const restored = [];
  const left = [];
  const dirs = new Set();
  const backupFile = (b, rel) => path.join(target, BACKUP, b === true ? rel : b);
  for (const [rel, info] of Object.entries(m.files)) {
    const file = path.join(target, rel);
    const copy = info.backup ? backupFile(info.backup, rel) : null;
    if (!fs.existsSync(file)) {
      if (copy && fs.existsSync(copy)) { writeWhole(file, fs.readFileSync(copy)); fs.unlinkSync(copy); restored.push(rel); }
      continue;
    }
    if (sha(readText(file)) !== info.sha) { left.push(rel); continue; }
    if (copy && fs.existsSync(copy)) { fs.copyFileSync(copy, file); fs.unlinkSync(copy); restored.push(rel); } else { fs.unlinkSync(file); removed.push(rel); }
    dirs.add(path.dirname(file));
  }
  for (const [f, info] of Object.entries(m.blocks)) {
    const file = path.join(target, f);
    if (!fs.existsSync(file)) continue;
    const text = A.stripBlock(readText(file), info.kind);
    if (info.created && !text.trim()) { fs.unlinkSync(file); removed.push(f); dirs.add(path.dirname(file)); }
    else { writeWhole(file, text); restored.push(f); }
    // The copy taken before the block went in is not needed once the person's text is exactly back.
    const copy = info.backup ? backupFile(info.backup, f) : null;
    const lf = (p) => readText(p).replace(/\r\n/g, "\n");
    if (copy && fs.existsSync(copy) && fs.existsSync(file) && lf(copy) === lf(file)) fs.unlinkSync(copy);
  }
  fs.unlinkSync(path.join(target, MANIFEST));
  // Empty folders that init made go too, deepest first (the backup folder only if no copy is left in it); a folder with anything else stays.
  const all = [...dirs].flatMap((d) => { const out = []; for (let x = d; x.startsWith(target) && x !== target; x = path.dirname(x)) out.push(x); return out; });
  const back = path.join(target, BACKUP);
  if (fs.existsSync(back)) for (const rel of walk(back).map((r) => path.dirname(path.join(back, r)))) all.push(rel);
  all.push(back);
  for (const d of [...new Set(all)].sort((a, b) => b.length - a.length)) { try { fs.rmdirSync(d); } catch {} }
  try { fs.rmdirSync(path.join(target, ".harness")); } catch {}
  return { removed, restored, left };
}

module.exports = { plan, init, undo, readManifest, MANIFEST, BACKUP };
