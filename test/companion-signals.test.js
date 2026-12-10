"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { match, parseBusLine, parseToast } = require("../src/companion/notifications");
const { createStallGuess } = require("../src/companion/stall");
const { startBridge } = require("../src/companion/bridge");
const { focusAgentWindow, lineage } = require("../src/companion/focus-hyprland");
const { hasApprovalPrompt } = require("../extension/detect");

test("only approval requests from agent apps count", () => {
  assert.strictEqual(match("Antigravity", "Needs your approval", "npm install"), "Antigravity");
  assert.strictEqual(match("Antigravity", "Task finished", "All done"), null);
  assert.strictEqual(match("Signal", "Mum", "Can you allow me in?"), null);
  assert.strictEqual(match("Google Chrome", "claude.ai", "Claude is waiting for your approval"), "Claude");
  assert.strictEqual(match("Google Chrome", "shop.example", "Allow us to send offers"), null);
});

test("notification formats from both systems are read", () => {
  const line = JSON.stringify({ member: "Notify", payload: { data: ["Cursor", 0, "", "Approval needed", "run tests", [], {}, -1] } });
  assert.strictEqual(parseBusLine(line), "Cursor");
  assert.strictEqual(parseBusLine("not json"), null);
  assert.strictEqual(parseToast("Anysphere.Cursor", '<toast><visual><binding><text>Cursor</text><text id="2">Needs your input &amp; more</text></binding></visual></toast>'), "Cursor");
});

test("a Cursor tool that never finishes is flagged, then cleared", async () => {
  const log = [];
  const guess = createStallGuess({ delayMs: 5, onStall: (key, app) => log.push(`stall ${app}`), onClear: () => log.push("clear") });
  guess.event("s1", "PreToolUse", "cursor-agent");
  guess.event("s1", "PostToolUse", "cursor-agent");
  guess.event("s2", "PreToolUse", "claude-code");
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepStrictEqual(log, []);
  guess.event("s1", "PreToolUse", "cursor-agent");
  await new Promise((resolve) => setTimeout(resolve, 20));
  guess.event("s1", "Stop", "cursor-agent");
  assert.deepStrictEqual(log, ["stall Cursor", "clear"]);
});

test("the browser bridge needs the token and refuses web pages", async () => {
  const seen = [];
  const server = startBridge({ port: 0, token: () => "secret", onWaiting: (id, app) => seen.push([id, app]), onResolved: (id) => seen.push([id]) });
  await new Promise((resolve) => server.on("listening", resolve));
  const send = async (headers, body) => (await fetch(`http://127.0.0.1:${server.address().port}/event`, { method: "POST", headers, body: JSON.stringify(body) })).status;
  const good = { "x-pet-token": "secret" };
  const event = { id: "tab-1", site: "claude", status: "waiting" };
  assert.strictEqual(await send({}, event), 401);
  assert.strictEqual(await send({ ...good, origin: "https://evil.example" }, event), 403);
  assert.strictEqual(await send(good, { ...event, site: "__proto__" }), 400);
  assert.strictEqual(await send({ ...good, origin: "chrome-extension://abc" }, event), 204);
  assert.strictEqual(await send(good, { ...event, status: "resolved" }), 204);
  assert.deepStrictEqual(seen, [["web|tab-1", "Claude in your browser"], ["web|tab-1"]]);
  server.close();
});

test("an approval prompt needs a yes and a no side by side", () => {
  const box = (text, ...labels) => {
    const parent = { textContent: text, parentElement: null };
    return labels.map((textContent) => ({ textContent, parentElement: parent }));
  };
  assert.strictEqual(hasApprovalPrompt(box("Run this tool?", "Allow once", "Deny")), true);
  assert.strictEqual(hasApprovalPrompt(box("We use cookies", "Accept", "Reject")), false);
  assert.strictEqual(hasApprovalPrompt(box("Share", "Allow")), false);
  assert.strictEqual(hasApprovalPrompt([...box("a", "Approve"), ...box("b", "Deny")]), false);
});

test("Go to Terminal picks the nearest parent window", () => {
  const parents = { 500: 400, 400: 300, 300: 1 };
  const parent = (pid) => parents[pid] || 0;
  assert.deepStrictEqual(lineage([500, undefined], parent), [500, 400, 300]);
  const calls = [];
  const run = (_cmd, args) => {
    calls.push(args.join(" "));
    return args[0] === "clients" ? JSON.stringify([{ pid: 300, address: "0x1" }, { pid: 400, address: "0x2" }]) : "ok";
  };
  assert.strictEqual(focusAgentWindow([500], { env: { HYPRLAND_INSTANCE_SIGNATURE: "x" }, run, parent }), true);
  assert.match(calls[1], /address:0x2/);
  assert.strictEqual(focusAgentWindow([999], { env: { HYPRLAND_INSTANCE_SIGNATURE: "x" }, run, parent }), false);
  assert.strictEqual(focusAgentWindow([500], { env: {}, run, parent }), false);
});
