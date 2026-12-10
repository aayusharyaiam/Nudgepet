"use strict";

// Local endpoint for the browser extension. Web pages must not be able to fake
// alerts, so it needs the pairing token and rejects ordinary page origins.
const http = require("node:http");
const crypto = require("node:crypto");

const PORT = 23340;
const SITES = { claude: "Claude in your browser", chatgpt: "ChatGPT", gemini: "Gemini" };

function sameToken(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && left.length > 0 && crypto.timingSafeEqual(left, right);
}

function startBridge({ token, onWaiting, onResolved, log = () => {}, port = PORT }) {
  const server = http.createServer((request, response) => {
    const reply = (status) => { response.writeHead(status); response.end(); };
    const origin = request.headers.origin;
    if (origin && !/^(chrome|moz)-extension:\/\//.test(origin)) return reply(403);
    if (request.method !== "POST" || request.url !== "/event") return reply(404);
    if (!sameToken(request.headers["x-pet-token"], token())) return reply(401);
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1000) request.destroy();
    });
    request.on("end", () => {
      let data = null;
      try {
        data = JSON.parse(body);
      } catch {}
      if (!data || !Object.hasOwn(SITES, data.site) || !/^[\w-]{1,64}$/.test(data.id)) return reply(400);
      if (data.status === "waiting") onWaiting(`web|${data.id}`, SITES[data.site]);
      else if (data.status === "resolved") onResolved(`web|${data.id}`);
      else return reply(400);
      reply(204);
    });
  });
  server.on("error", (error) => log(`browser bridge unavailable: ${error.message}`));
  server.listen(port, "127.0.0.1");
  return server;
}

module.exports = { startBridge, PORT };
