"use strict";
// A file written whole: a temp file renamed into place, so a reader never sees half of it. Every write has its own temp name,
// so two programs writing at once can't take each other's. On Windows a rename can fail for a moment while another program has
// the file open: it is tried again a few times.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const TRIES = 5;
const WAIT_MS = 50;
let count = 0;

function rename(from, to) {
  for (let i = 1; ; i++) {
    try { return fs.renameSync(from, to); } catch (e) {
      if (i >= TRIES || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, WAIT_MS);
    }
  }
}

function writeWhole(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${++count}.tmp`;
  try {
    fs.writeFileSync(tmp, text);
    rename(tmp, file);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch {}
    throw e;
  }
}

const sha = (text) => crypto.createHash("sha256").update(text).digest("hex");

module.exports = { writeWhole, sha };
