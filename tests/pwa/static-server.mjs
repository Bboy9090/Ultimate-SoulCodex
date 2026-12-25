#!/usr/bin/env node

import { createReadStream } from "node:fs";
import { access, stat, readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT ?? 4173);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../dist/public");
const INDEX_PATH = path.join(ROOT, "index.html");

const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webmanifest", "application/manifest+json; charset=utf-8"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

function safeFilePath(urlPath) {
  const decoded = decodeURIComponent(urlPath);
  const normalized = path.posix.normalize(decoded).replace(/^\/+/, "");
  const candidate = path.resolve(ROOT, normalized);
  return candidate === ROOT || candidate.startsWith(`${ROOT}${path.sep}`) ? candidate : null;
}

async function existingFile(filePath) {
  if (!filePath) return null;
  try {
    await access(filePath);
    return (await stat(filePath)).isFile() ? filePath : null;
  } catch {
    return null;
  }
}

function sendFile(request, response, filePath) {
  const type = MIME_TYPES.get(path.extname(filePath).toLowerCase()) ?? "application/octet-stream";
  response.writeHead(200, {
    "Cache-Control": "no-cache",
    "Content-Type": type,
    "Service-Worker-Allowed": "/",
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  createReadStream(filePath).pipe(response);
}

const server = http.createServer(async (request, response) => {
  const method = request.method ?? "GET";
  const requestUrl = new URL(request.url ?? "/", `http://${HOST}:${PORT}`);

  // Linux WebKit's offline switch aborts navigation before service-worker fallback.
  // Return a real unavailable navigation response instead; cached app recovery
  // must still succeed. This fault injection exists only in the explicit harness.
  if (process.env.SOUL_CODEX_TEST_PARTIAL_CHART === "1" && requestUrl.pathname === "/__test/navigation-unavailable" && ["POST", "DELETE"].includes(method)) {
    request.resume();
    response.writeHead(200, { "Set-Cookie": `sc-test-navigation-offline=${method === "POST" ? "1" : ""}; Path=/; SameSite=Lax${method === "DELETE" ? "; Max-Age=0" : ""}`, "Cache-Control": "no-store" });
    response.end();
    return;
  }
  if (process.env.SOUL_CODEX_TEST_PARTIAL_CHART === "1" && /(?:^|;\s*)sc-test-navigation-offline=1(?:;|$)/.test(request.headers.cookie || "") && request.headers.accept?.includes("text/html")) {
    response.writeHead(503, { "Cache-Control": "no-store", "Content-Type": "text/plain" });
    response.end("Navigation intentionally unavailable in the test harness");
    return;
  }

  if (process.env.SOUL_CODEX_TEST_PARTIAL_CHART === "1" && requestUrl.pathname === "/__test/owner-access" && method === "POST") {
    request.resume();
    response.writeHead(200, { "Set-Cookie": "sc-test-owner=1; Path=/; SameSite=Lax", "Cache-Control": "no-store", "Content-Type": "application/json" });
    response.end(JSON.stringify({ testFixture: true }));
    return;
  }
  // Explicit, isolated HTTP identities for rendered account-transition acceptance.
  if (process.env.SOUL_CODEX_TEST_PARTIAL_CHART === "1") {
    const cookies = request.headers.cookie || "";
    const freeAccount = /(?:^|;\s*)sc-test-free=1(?:;|$)/.test(cookies);
    const guest = /(?:^|;\s*)sc-test-guest=1(?:;|$)/.test(cookies);
    // Synthetic, isolated private-view fixtures. No production user data or server authorization claims.
    if (method === "POST" && requestUrl.pathname === "/__test/circle-revoked") {
      request.resume();
      response.writeHead(200, { "Set-Cookie": "sc-test-circle-revoked=1; Path=/; SameSite=Lax", "Cache-Control": "no-store" });
      response.end(); return;
    }
    if (method === "POST" && requestUrl.pathname === "/__test/circle-roster-reduced") {
      request.resume();
      response.writeHead(200, { "Set-Cookie": "sc-test-circle-roster-reduced=1; Path=/; SameSite=Lax", "Cache-Control": "no-store" });
      response.end(); return;
    }
    if (method === "GET" && requestUrl.pathname.startsWith("/api/soul-circle/")) {
      const owner = /(?:^|;\s*)sc-test-owner=1(?:;|$)/.test(cookies) && !freeAccount && !guest;
      const revoked = /(?:^|;\s*)sc-test-circle-revoked=1(?:;|$)/.test(cookies);
      const reducedRoster = /(?:^|;\s*)sc-test-circle-roster-reduced=1(?:;|$)/.test(cookies);
      const row = (id, displayName, sunSign, moonSign) => ({ id, displayName, since: "2026-01-01T00:00:00Z", iShare: null, theirChart: { displayName, sunSign, moonSign }, theirChartStatus: "shared", myPreview: null });
      const rows = (owner ? [row("qa-circle-first", "Owner-only Cedar", "Virgo", "Virgo"), row("qa-circle-second", "Owner-only Maple", "Gemini", "Leo")] : freeAccount ? [row("qa-circle-free", "Free-only Ash", "Leo", "Taurus")] : []).filter(row => !revoked || row.id !== "qa-circle-first");
      let status = 200, body;
      const path = requestUrl.pathname;
      if (!owner && !freeAccount) { status = 401; body = { code: "sign_in_required" }; }
      else if (path === "/api/soul-circle/friends") body = reducedRoster
        ? rows.map(friend => friend.id === "qa-circle-first"
          ? { ...friend, theirChart: { displayName: friend.displayName, sunSign: friend.theirChart?.sunSign } }
          : friend)
        : rows;
      else if (path === "/api/soul-circle/invites") body = [];
      else if (path === "/api/soul-circle/notifications") body = { unread: 0, items: [] };
      else if (path.startsWith("/api/soul-circle/friends/")) {
        const id = path.slice("/api/soul-circle/friends/".length);
        body = rows.find(row => row.id === id);
        if (!body || (revoked && id === "qa-circle-first")) { status = 404; body = { code: "soul_circle_not_found" }; }
        // Deliberately delay this synthetic response to exercise in-flight navigation.
        if (id === "qa-circle-second") await new Promise(resolve => setTimeout(resolve, 700));
      } else { status = 404; body = { code: "request_failed" }; }
      response.writeHead(status, { "Cache-Control": "no-store", "Content-Type": "application/json" });
      response.end(JSON.stringify(body)); return;
    }
    if (requestUrl.pathname === "/api/auth/logout" && method === "POST") {
      request.resume();
      response.writeHead(200, { "Set-Cookie": ["sc-test-owner=; Path=/; Max-Age=0", "sc-test-free=; Path=/; Max-Age=0", "sc-test-guest=1; Path=/; SameSite=Lax"], "Cache-Control": "no-store", "Content-Type": "application/json" });
      response.end(JSON.stringify({ success: true, testFixture: true })); return;
    }
    if (requestUrl.pathname === "/api/auth/login" && method === "POST") {
      request.resume();
      response.writeHead(200, { "Set-Cookie": ["sc-test-free=1; Path=/; SameSite=Lax", "sc-test-guest=; Path=/; Max-Age=0"], "Cache-Control": "no-store", "Content-Type": "application/json" });
      response.end(JSON.stringify({ user: { id: "test-free-account", email: "free@example.invalid", authProvider: "local" }, testFixture: true })); return;
    }
    if (requestUrl.pathname === "/api/auth/user" && (freeAccount || guest)) {
      response.writeHead(200, { "Cache-Control": "no-store", "Content-Type": "application/json" });
      response.end(JSON.stringify(freeAccount ? { id: "test-free-account", email: "free@example.invalid", authProvider: "local" } : null)); return;
    }
    if (requestUrl.pathname === "/api/access" && (freeAccount || guest)) {
      response.writeHead(200, { "Cache-Control": "no-store", "Content-Type": "application/json" });
      response.end(JSON.stringify({ accountId: freeAccount ? "test-free-account" : null, tier: "free", source: "free", verified: true, testFixture: true })); return;
    }
  }
  // Isolated owner fixture must supply an independent identity matching access.
  if (process.env.SOUL_CODEX_TEST_PARTIAL_CHART === "1" && requestUrl.pathname === "/api/auth/user" && /(?:^|;\s*)sc-test-owner=1(?:;|$)/.test(request.headers.cookie || "")) {
    response.writeHead(200, { "Cache-Control": "no-store", "Content-Type": "application/json" });
    response.end(JSON.stringify({ id: "test-owner-access", testFixture: true }));
    return;
  }
  if (process.env.SOUL_CODEX_TEST_PARTIAL_CHART === "1" && requestUrl.pathname === "/api/access" && /(?:^|;\s*)sc-test-owner=1(?:;|$)/.test(request.headers.cookie || "")) {
    response.writeHead(200, { "Cache-Control": "no-store", "Content-Type": "application/json" });
    response.end(JSON.stringify({ accountId: "test-owner-access", tier: "plus", source: "owner", verified: true, status: "complimentary_lifetime", plan: null, expiresAt: null, resolvedAt: new Date().toISOString(), lastVerifiedAt: new Date().toISOString() }));
    return;
  }

  // Explicit test-only backend fixture. Serve it through the real HTTP/service-worker
  // path: page.route interception cannot reliably see requests handled by WebKit's SW.
  if (process.env.SOUL_CODEX_TEST_PARTIAL_CHART === "1" && requestUrl.pathname === "/api/verification/profile" && method === "POST") {
    let raw = "";
    for await (const chunk of request) raw += chunk;
    let inputs;
    try { inputs = JSON.parse(raw); } catch { inputs = {}; }
    const fullReceiptFixture = /(?:^|;\s*)sc-test-full-chart-receipt=1(?:;|$)/.test(request.headers.cookie || "");
    if (inputs.birthDate !== "1990-09-17" || inputs.birthTime !== (fullReceiptFixture ? "11:11" : "10:10") || inputs.timezone !== "America/New_York") {
      response.writeHead(422, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ message: "Test fixture requires the exact regression instant." }));
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    const fixture = JSON.parse(await readFile(new URL(fullReceiptFixture ? "./fixtures/full-chart-receipt.json" : "./fixtures/partial-chart.json", import.meta.url), "utf8"));
    // Deliberately contradictory legacy record in this isolated test context.
    if (/(?:^|;\s*)sc-test-contradictory-placement=1(?:;|$)/.test(request.headers.cookie || "")) {
      fixture.astrologyData.sun.evidenceState = "conditional";
      fixture.astrologyData.planets.sun.evidenceState = "conditional";
    }
    response.end(JSON.stringify(fixture));
    return;
  }

  // Gate 4 needs one explicit server-backed success path so the real consumer
  // deletion flow can be exercised through the service-worker/network stack.
  // All other cloud APIs remain intentionally unavailable in this harness.
  if (requestUrl.pathname === "/api/auth/account" && method === "DELETE") {
    request.resume();
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    });
    response.end(JSON.stringify({ success: true }));
    return;
  }

  if (requestUrl.pathname.startsWith("/api/")) {
    request.resume();
    response.writeHead(503, {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    });
    response.end(JSON.stringify({ message: "Cloud services intentionally unavailable during offline browser validation" }));
    return;
  }

  if (method !== "GET" && method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  const requestedPath = requestUrl.pathname === "/" ? INDEX_PATH : safeFilePath(requestUrl.pathname);
  const staticFile = await existingFile(requestedPath);
  if (staticFile) {
    sendFile(request, response, staticFile);
    return;
  }

  sendFile(request, response, INDEX_PATH);
});

server.listen(PORT, HOST, () => {
  console.log(`SoulCodex PWA test server listening at http://${HOST}:${PORT}`);
});

function shutdown(signal) {
  server.close((error) => {
    if (error) {
      console.error(`Failed to stop PWA test server after ${signal}`, error);
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
