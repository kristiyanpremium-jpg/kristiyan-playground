/*
 * kristiyan-proxy — the relay half of Kristiyan Playground.
 *
 * Standalone: no site folder needed. Serves
 *   /fq/            Bare v2 transport
 *   /assets/ultra/  Ultraviolet client assets
 *   /a/             Ultraviolet scope fallback
 *   /health         probe used by the site's status dot
 *
 * Env: PORT (default 8080), PROXY_USER + PROXY_PASS (optional basic auth).
 */
import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createBareServer } from "@nebula-services/bare-server-node";
import cors from "cors";
import express from "express";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ULTRA_DIR = path.join(__dirname, "public", "assets", "ultra");
const PORT = Number(process.env.PORT || 8080);
const BARE_PATH = "/fq/";
const UV_PREFIX = "/a/";

for (const asset of ["bundle.js", "handler.js", "config.js", "sw.js"]) {
  if (!fs.existsSync(path.join(ULTRA_DIR, asset))) {
    console.error(`Missing Ultraviolet asset: ${path.join(ULTRA_DIR, asset)}`);
    process.exit(1);
  }
}

const server = http.createServer();
const app = express();
const bareServer = createBareServer(BARE_PATH);

app.disable("x-powered-by");

if (process.env.PROXY_USER && process.env.PROXY_PASS) {
  const expected = "Basic " + Buffer.from(`${process.env.PROXY_USER}:${process.env.PROXY_PASS}`).toString("base64");
  app.use((req, res, next) => {
    const a = Buffer.from(req.headers.authorization || "");
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
    res.setHeader("WWW-Authenticate", 'Basic realm="proxy"');
    res.status(401).send("Authentication required");
  });
}

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "interest-cohort=()");
  next();
});

// The Pages site probes /health from another origin, so allow cross-origin reads
// on the probe and the client assets. Bare sets its own CORS on /fq/.
app.use((req, res, next) => {
  if (req.path === "/health" || req.path.startsWith("/assets/")) {
    res.setHeader("Access-Control-Allow-Origin", "*");
  }
  next();
});

// The worker scopes /a/ while living at /assets/ultra/sw.js — allow the wider scope.
app.get("/assets/ultra/sw.js", (req, res) => {
  res.setHeader("Service-Worker-Allowed", UV_PREFIX);
  res.setHeader("Content-Type", "application/javascript");
  res.setHeader("Cache-Control", "no-cache");
  fs.createReadStream(path.join(ULTRA_DIR, "sw.js")).pipe(res);
});

app.use(
  "/assets/ultra",
  express.static(ULTRA_DIR, { setHeaders: (res) => res.setHeader("Cache-Control", "public, max-age=3600") })
);

app.use(BARE_PATH, cors({ origin: true, credentials: true }));

// Anything under /a/ that the worker did not intercept means the worker is not
// active on this origin yet. Serve a bootstrap that registers it and reloads;
// the reload is then captured by the worker and rewritten.
const UV_BOOTSTRAP = `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>...</title><meta name="robots" content="noindex">
<style>html,body{margin:0;height:100%;background:#030408;color:#93C5FD;
font:12px ui-monospace,monospace;display:grid;place-items:center}</style></head>
<body><div id="s">initialisation du relais...</div>
<script>
(function () {
  var s = document.getElementById("s");
  function fail(m) { s.textContent = m; }
  if (!("serviceWorker" in navigator)) return fail("Service Worker indisponible (HTTPS requis).");
  navigator.serviceWorker.register("/assets/ultra/sw.js", { scope: "/a/", updateViaCache: "none" }).then(function (reg) {
    if (navigator.serviceWorker.controller) return location.reload();
    if (reg.active) { return location.reload(); }
    var w = reg.installing || reg.waiting;
    if (!w) return location.reload();
    w.addEventListener("statechange", function () {
      if (w.state === "activated") location.reload();
      else if (w.state === "redundant") fail("Worker rejete par le navigateur.");
    });
  }).catch(function (e) { fail("Echec du relais : " + e.message); });
})();
</script></body></html>`;

app.get(`${UV_PREFIX}*`, (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.send(UV_BOOTSTRAP);
});

app.get("/health", (req, res) => {
  res.json({ ok: true, bare: BARE_PATH, uv: UV_PREFIX, uptime: process.uptime() });
});

app.get("/", (req, res) => {
  res.type("html").send(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>kristiyan-proxy</title>` +
      `<style>html,body{margin:0;height:100%;background:#030408;color:#E2E8F0;font:14px ui-monospace,monospace;display:grid;place-items:center;text-align:center}</style>` +
      `</head><body><div><div style="font-size:16px;color:#93C5FD">relay online</div>` +
      `<div style="opacity:.7;margin-top:6px">/fq/ &nbsp; /a/ &nbsp; /health</div></div></body></html>`
  );
});

server.on("request", (req, res) => {
  if (bareServer.shouldRoute(req)) bareServer.routeRequest(req, res);
  else app(req, res);
});

server.on("upgrade", (req, socket, head) => {
  if (bareServer.shouldRoute(req)) bareServer.routeUpgrade(req, socket, head);
  else socket.end();
});

server.listen(PORT, () => {
  console.log(`kristiyan-proxy listening on ${PORT} — bare ${BARE_PATH}, uv ${UV_PREFIX}`);
});
