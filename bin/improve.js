#!/usr/bin/env node
"use strict";
// node bin/improve.js [--dir <handbook/records folder>] <command>
//   add --title T --roles builder,reviewer --problem P --change C --why W --before B --after A --measured M
//       --proof idea|seen|proven|rejected --scope any-team|this-team --rule R --who WHO [--commit HASH] [--origin practice|incident|idea]
//   check                        every record is valid; ids are unique; replaced_by names a record
//   build                        writes handbook/roles/<role>.md and handbook/README.md from the proven and rejected any-team records
//   import <export folder>       brings an exported folder of records in (never overwrites)
//   list
// The records folder is --dir, or ./handbook/records.
const fs = require("fs");
const path = require("path");
const R = require("../lib/records");

const VALUE_FLAGS = ["title", "roles", "problem", "change", "why", "before", "after", "measured", "commit", "who", "proof", "scope", "rule", "origin", "date", "replaced_by"];

function flag(args, name) {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
}

function main(argv, out = console.log) {
  const args = argv.slice();
  const dir = path.resolve(flag(args, "dir") || path.join(process.cwd(), "handbook", "records"));
  const cmd = args.shift();
  if (cmd === "add") {
    const fields = {};
    for (const k of VALUE_FLAGS) { const v = flag(args, k); if (v !== undefined) fields[k] = v; }
    if (args.length) throw new Error(`I don't know ${args[0]}: the fields are --${VALUE_FLAGS.join(", --")}`);
    fs.mkdirSync(dir, { recursive: true });
    const r = R.add(dir, fields);
    out(`added ${r.id}: ${path.relative(process.cwd(), r.file)}. Run build to update the role files.`);
  } else if (cmd === "check") {
    const problems = R.checkAll(dir);
    for (const p of problems) out(p);
    out(problems.length ? `${problems.length} problem(s)` : `${R.loadAll(dir).length} records, all valid`);
    return problems.length ? 1 : 0;
  } else if (cmd === "build") {
    const files = R.build(dir);
    for (const f of files) out(`wrote ${path.relative(process.cwd(), f)}`);
  } else if (cmd === "import") {
    if (!args[0]) throw new Error("import needs the exported folder");
    fs.mkdirSync(dir, { recursive: true });
    const r = R.importExport(path.resolve(args[0]), dir);
    out(`added ${r.added.length}: ${r.added.join(", ") || "none"}`);
    for (const s of r.skipped) out(`skipped ${s.id}: ${s.why}`);
  } else if (cmd === "list") {
    for (const { data: d } of R.loadAll(dir)) out(`${d.id} · ${d.proof} · ${d.scope} · ${(d.roles || []).join(",")} · ${d.title}`);
  } else {
    throw new Error("use add, check, build, import or list (see README.md)");
  }
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.log(e.message);
    process.exitCode = 1;
  }
}

module.exports = { main };
