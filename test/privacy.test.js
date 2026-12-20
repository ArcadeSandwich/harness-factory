"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { scan, problemsIn, loadNames, loadLocal, RECORD_EXTRA } = require("../lib/privacy");
const { checkFolder } = require("../lib/check");

// This repository holds no private word, not even written backwards: the words to refuse live in the gitignored
// privacy-local.json ("words"). The tests use made-up words only.
const hit = (line, names, words) => scan([["f.txt", line]], names, [], words).map((b) => b.rule);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "kit-privacy-"));
const put = (dir, rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };

test("every generic kind of private text is caught, one by one, and a clean line is not", () => {
  assert.deepEqual(hit(["http://100", "64", "0", "1:3041"].join(".")), ["a VPN address"]);
  assert.deepEqual(hit(["on 100", "63", "0", "1 and 100", "128", "0", "1"].join(".")), []); // outside the shared VPN range
  assert.deepEqual(hit(["local", "abcdef12"].join("_")), ["a chat or session id"]);
  assert.deepEqual(hit(["local", "shell", "call"].join("_")), []); // a tool name is not an id
  assert.deepEqual(hit(["aaaaaaaa", "bbbb", "cccc", "dddd", "eeeeeeeeeeee"].join("-")), ["a chat or session id"]);
  assert.deepEqual(hit(["C:", "Users", "x"].join("\\")), ["a private path"]);
  assert.deepEqual(hit(["C:", "server", "x"].join("/")), ["a private path"]);
  assert.deepEqual(hit(["", "home", "someone", "x"].join("/")), ["a private path"]);
  assert.deepEqual(hit("waiting-owner; 127.0.0.1; https://nodejs.org; someone@example.com; the lead"), []); // not private for a public README
});

test("words from the local file are found whole, in any case, with space, hyphen or underscore alike, and never printed", () => {
  const words = ["Zorbex Hall", "quillmoor"];
  for (const line of ["at zorbex hall now", "ZORBEX-HALL", "zorbex_hall", "see Quillmoor.", "a (quillmoor)"]) assert.deepEqual(hit(line, [], words), ["a private word"], line);
  assert.deepEqual(hit("quillmoors, zorbexhall, aquillmoor", [], words), []);
  assert.deepEqual(hit("zorbex hall", [], []), []); // no words, nothing to refuse
  assert.deepEqual(scan([["f", "x zorbex hall"]], [], [], words).map((b) => b.text), ["(hidden)"]);
});

test("loadLocal reads names and words; a missing file is none, a broken one is an error", () => {
  const d = tmp();
  assert.deepEqual(loadLocal(path.join(d, "nope.json")), { names: [], words: [] });
  put(d, "l.json", JSON.stringify({ names: [" A B "], words: [" zorbex ", "", "quillmoor"] }));
  assert.deepEqual(loadLocal(path.join(d, "l.json")), { names: ["A B"], words: ["zorbex", "quillmoor"] });
});

test("this repository's own source holds no private word written backwards either: the old reversed lists are gone", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "lib", "privacy.js"), "utf8");
  assert.ok(!/flip|reverse\(/.test(src), "no reversed word lists");
});

test("a person's name from the names list is found whole, in any case, and never printed", () => {
  const r = scan([["f.txt", "thanks to zed quill for this"]], ["Zed Quill", "ravn"]);
  assert.deepEqual(r.map((b) => [b.rule, b.text]), [["a person's name", "(hidden)"]]);
  assert.deepEqual(hit("a raven is a bird", ["ravn"]), []);
  assert.deepEqual(hit("Ravn.", ["ravn"]), ["a person's name"]);
});

test("record text also refuses addresses, hashes, keys, web and e-mail addresses", () => {
  const bad = (t) => problemsIn(t);
  assert.deepEqual(bad("see https://example.org/x"), ["a web address"]);
  assert.deepEqual(bad("write to someone@example.com"), ["an e-mail address"]);
  assert.deepEqual(bad("on 192.168.1.20"), ["a network address"]);
  assert.deepEqual(bad("in commit a1b2c3d4e5f"), ["a commit hash"]);
  assert.deepEqual(bad("the key sk-abcdefgh12345678"), ["a key"]);
  assert.deepEqual(bad("Read files again only after a change; 12 ms became 4 ms; 100% done; the word feedbacked"), []);
  assert.ok(RECORD_EXTRA.length >= 5);
});

test("loadNames: a missing file is none, a broken one is an error", () => {
  const d = tmp();
  assert.deepEqual(loadNames(path.join(d, "nope.json")), []);
  put(d, "n.json", JSON.stringify({ names: [" A B ", "", "C"] }));
  assert.deepEqual(loadNames(path.join(d, "n.json")), ["A B", "C"]);
  put(d, "bad.json", "{ no");
  assert.throws(() => loadNames(path.join(d, "bad.json")), /not valid JSON/);
});

test("checkFolder fails closed without names, finds a planted word with them, and passes a clean folder", () => {
  const d = tmp();
  put(d, "README.md", "A clean readme about a harness.\n");
  put(d, "lib/a.js", "module.exports = 1;\n");
  put(d, "img.png", "binary zorbex");
  assert.throws(() => checkFolder(d), /missing or holds no names/);
  assert.equal(checkFolder(d, { noNames: true }).ok, true);
  put(d, "privacy-local.json", JSON.stringify({ names: ["Zed Quill"], words: ["zorbex"] }));
  const clean = checkFolder(d);
  assert.deepEqual([clean.ok, clean.namesChecked], [true, true]);
  put(d, "lib/b.js", "// made at zorbex\n// and by zed quill\n");
  const r = checkFolder(d);
  assert.equal(r.ok, false);
  assert.deepEqual(r.blocked.map((b) => [b.file, b.line, b.rule]), [["lib/b.js", 1, "a private word"], ["lib/b.js", 2, "a person's name"]]);
  assert.ok(!JSON.stringify(r).match(/zed|quill|zorbex/i));
  put(d, "lib/b.js", "// fine\n");
  put(d, "docs/c.md", `${["C:", "Users", "bob", "notes"].join("\\")}\n`);
  assert.deepEqual(checkFolder(d).blocked.map((b) => b.file), ["docs/c.md"]);
});

test("the command line exits 1 when blocked or when names are missing, and 0 when clean", () => {
  const d = tmp();
  put(d, "a.md", "clean\n");
  const cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, "..", "bin", "check.js"), d, ...a], { encoding: "utf8" });
  const noNames = cli();
  assert.equal(noNames.status, 1);
  assert.match(noNames.stdout, /missing or holds no names/);
  const ok = cli("--no-names");
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /passed/);
  put(d, "b.md", ["on 100", "64", "0", "1\n"].join("."));
  const bad = cli("--no-names");
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /BLOCKED b\.md:1 a VPN address/);
});

test("check fails closed on a file it cannot read", () => {
  const d = tmp();
  put(d, "a.md", "clean\n");
  put(d, "b.md", "x\n");
  const orig = fs.readFileSync;
  fs.readFileSync = (f, ...a) => { if (String(f).endsWith("b.md")) throw Object.assign(new Error("EACCES"), { code: "EACCES" }); return orig(f, ...a); };
  try {
    const r = checkFolder(d, { noNames: true });
    assert.equal(r.ok, false);
    assert.deepEqual(r.unreadable, ["b.md"]);
  } finally { fs.readFileSync = orig; }
});

test("this very repository holds no private word (the same check as npm run check:ci)", () => {
  const r = checkFolder(path.join(__dirname, ".."), { noNames: true });
  assert.deepEqual(r.blocked, []);
});
