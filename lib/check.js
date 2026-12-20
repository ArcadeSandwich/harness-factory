"use strict";
// The privacy check over a whole folder (npm run check): every text file must be free of private words. Fails closed: without
// people's names to check against it stops, unless noNames says that is wanted (for a CI run, which has no such file).
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { scan, loadLocal } = require("./privacy");

const SKIP_DIRS = new Set([".git", "node_modules"]);
const BINARY = /\.(png|jpe?g|gif|ico|webp|wav|mp3|ogg|zip|gz|tgz|bundle|pdf|woff2?|ttf)$/i;
const NAMES_FILE = "privacy-local.json";

function listFiles(root) {
  try {
    const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    const files = out.split("\0").filter(Boolean);
    if (files.length) return files;
  } catch {}
  const found = [];
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(dir, e.name), r);
      else found.push(r);
    }
  };
  walk(root, "");
  return found;
}

// { ok, files, namesChecked, blocked: [{ file, line, rule, text }], unreadable: [file] }. Throws when the names are missing and
// noNames isn't set. Fails closed: a file that cannot be read makes the check fail instead of being skipped.
function checkFolder(root, { noNames = false, namesFile } = {}) {
  const { names, words } = loadLocal(namesFile || path.join(root, NAMES_FILE));
  if (!names.length && !noNames) {
    throw new Error(`${NAMES_FILE} is missing or holds no names, so people's names would not be checked. Make it in the folder: { "names": ["..."], "words": ["..."] } (git ignores it). A CI run says --no-names.`);
  }
  const files = listFiles(root).filter((f) => !BINARY.test(f) && path.basename(f) !== NAMES_FILE);
  const texts = [];
  const unreadable = [];
  for (const f of files) {
    let text;
    try { text = fs.readFileSync(path.join(root, f), "utf8"); } catch { unreadable.push(f); continue; }
    texts.push([f, text]);
  }
  const blocked = scan(texts, names, [], words);
  return { ok: blocked.length === 0 && unreadable.length === 0, files: texts.length, namesChecked: names.length > 0, blocked, unreadable };
}

module.exports = { checkFolder, listFiles, NAMES_FILE };
