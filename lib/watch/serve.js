"use strict";
// The state as JSON over HTTP, read-only, on this computer only: 127.0.0.1 (or ::1, or localhost). Any other address is refused.
const http = require("http");

const LOCAL = new Set(["127.0.0.1", "::1", "localhost"]);

function serve({ getState, host = "127.0.0.1", port = 3040 }) {
  if (!LOCAL.has(host)) return Promise.reject(Object.assign(new Error(`the state is served on this computer only: use 127.0.0.1, not ${host}`), { notLocal: true }));
  const server = http.createServer((req, res) => {
    // A web page on another site can make a browser send requests here under its own name (DNS rebinding): only our own name and port pass.
    const own = server.address() && server.address().port;
    if (![`127.0.0.1:${own}`, `localhost:${own}`, `[::1]:${own}`].includes(req.headers.host)) { res.writeHead(403, { "Content-Type": "text/plain" }).end("forbidden host"); return; }
    if (req.method !== "GET") { res.writeHead(405, { Allow: "GET" }).end(); return; }
    if (req.url.split("?")[0] !== "/state.json") { res.writeHead(404).end(); return; }
    const s = getState();
    if (!s) { res.writeHead(503, { "Content-Type": "text/plain" }).end("no state yet"); return; }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(s));
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve(server));
  });
}

module.exports = { serve, LOCAL };
