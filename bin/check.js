#!/usr/bin/env node
"use strict";
// node bin/check.js [folder] [--no-names]
// The privacy check: fails on any private word in any text file of the folder (the kit's own folder by default). It needs
// privacy-local.json ({ "names": [...] }, never committed) and stops without it; --no-names is for a CI run.
const path = require("path");
const { checkFolder } = require("../lib/check");

const args = process.argv.slice(2);
const noNames = args.includes("--no-names");
const root = path.resolve(args.find((a) => !a.startsWith("--")) || path.join(__dirname, ".."));
try {
  const r = checkFolder(root, { noNames });
  if (!r.namesChecked) console.log("People's names were not checked (--no-names).");
  for (const b of r.blocked) console.log(`BLOCKED ${b.file}:${b.line} ${b.rule}: ${b.text}`);
  for (const f of r.unreadable) console.log(`UNREADABLE ${f}: could not be read, so it was not checked`);
  console.log(r.ok ? `Privacy check passed: ${r.files} files.` : `Privacy check FAILED: ${r.blocked.length} line(s), ${r.unreadable.length} unreadable file(s).`);
  process.exitCode = r.ok ? 0 : 1;
} catch (e) {
  console.log(e.message);
  process.exitCode = 1;
}
