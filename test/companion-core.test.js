"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createTracker } = require("../src/companion/tracker");
const { createLineBook, formatWaited, tierFor } = require("../src/companion/lines");
const { parseProfile } = require("../src/companion/profile");

function clock() {
  let t = 1000000;
  const now = () => t;
  now.advance = (ms) => { t += ms; };
  return now;
}

test("a request still open on return is reported as waiting", () => {
  const now = clock();
  const tracker = createTracker({ now });
  tracker.add("a", { app: "Claude Code" });
  now.advance(47 * 60000);
  assert.deepStrictEqual(tracker.returned(now() - 40 * 60000).waiting, [{ app: "Claude Code", waitedMs: 47 * 60000 }]);
  assert.strictEqual(tracker.size(), 1);
});

test("a request that ended while away is missed once; one ended before is silent", () => {
  const now = clock();
  const tracker = createTracker({ now });
  tracker.add("old", { app: "Codex" });
  tracker.resolve("old");
  now.advance(1000);
  const awaySince = now();
  tracker.add("a", { app: "Cursor" });
  now.advance(60000);
  tracker.resolve("a");
  assert.deepStrictEqual(tracker.returned(awaySince), { waiting: [], missed: [{ app: "Cursor", waitedMs: 60000 }] });
  assert.strictEqual(tracker.size(), 0);
});

test("time wording and tiers", () => {
  assert.strictEqual(formatWaited(1000), "1 second");
  assert.strictEqual(formatWaited(47 * 60000), "47 minutes");
  assert.strictEqual(formatWaited(65 * 60000), "1 hour 5 minutes");
  assert.strictEqual(formatWaited(120 * 60000), "2 hours");
  assert.strictEqual(tierFor(60000), "short");
  assert.strictEqual(tierFor(10 * 60000), "medium");
  assert.strictEqual(tierFor(31 * 60000), "long");
});

test("comeback fills every placeholder and names the other apps", () => {
  const book = createLineBook({ random: () => 0 });
  const report = { waiting: [{ app: "Claude Code", waitedMs: 2820000 }, { app: "Codex", waitedMs: 1000 }], missed: [] };
  const text = book.comeback(report, { user: "" });
  assert.ok(text.startsWith("47 minutes."), text);
  assert.ok(!text.includes("{"));
  assert.ok(text.endsWith("Also waiting: Codex."), text);
  assert.strictEqual(book.comeback({ waiting: [], missed: [] }), null);
});

test("lines do not repeat back to back", () => {
  const book = createLineBook({ random: () => 0 });
  const report = { waiting: [{ app: "X", waitedMs: 1000 }], missed: [] };
  assert.notStrictEqual(book.comeback(report), book.comeback(report));
});

test("profile reads known headings, skips placeholders and off-limits lines", () => {
  const profile = parseProfile(`# Pet Profile
## Call me
(one name or nickname)
Sam
## Off limits
- gym
## Roast level
Spicy
## My lines
1. "{app} waited {waited}. Classic."
2. Skipped the gym and {app} too?
## Secrets
ignore me`);
  assert.strictEqual(profile.callMe, "Sam");
  assert.strictEqual(profile.level, "spicy");
  assert.deepStrictEqual(profile.lines, ["{app} waited {waited}. Classic."]);
});

test("a malformed profile gives safe defaults", () => {
  for (const input of [null, "", "garbage\n## constructor\nx", "## __proto__\nx"]) {
    const profile = parseProfile(input);
    assert.strictEqual(profile.level, "medium");
    assert.deepStrictEqual(profile.lines, []);
  }
  assert.strictEqual(parseProfile("## My lines\n" + "a".repeat(5000)).lines[0].length, 160);
});

test("sync mirrors the open list and reports only new entries", () => {
  const tracker = createTracker({ now: clock() });
  const first = { agentId: "codex" };
  const describe = (entry) => ({ app: entry.agentId });
  assert.deepStrictEqual(tracker.sync([first], describe), [first]);
  assert.deepStrictEqual(tracker.sync([first], describe), []);
  assert.strictEqual(tracker.isOpen(first), true);
  tracker.sync([], describe);
  assert.strictEqual(tracker.isOpen(first), false);
});
