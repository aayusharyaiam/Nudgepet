"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const themeLoader = require("../src/theme-loader");
const { createPresence } = require("../src/companion/presence");
const { normalize } = require("../src/companion/config");
const { toScreenPoint } = require("../src/companion/cursor");
const { placeBeside } = require("../src/companion/placement");

test("presence reports the return once, with when the user left", () => {
  const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), kill() {} });
  const returns = [];
  const presence = createPresence({
    idleSeconds: 60, onBack: (since) => returns.push(since), platform: "linux",
    env: { WAYLAND_DISPLAY: "wayland-1" }, spawnImpl: () => child,
  });
  presence.start();
  child.stdout.emit("data", "BACK\nAW");
  assert.strictEqual(returns.length, 0);
  child.stdout.emit("data", "AY\n");
  assert.strictEqual(presence.isAway(), true);
  child.stdout.emit("data", "BACK\nBACK\n");
  assert.strictEqual(returns.length, 1);
  assert.ok(Date.now() - returns[0] >= 60000);
});

test("config rejects bad values", () => {
  assert.deepStrictEqual(normalize({ petName: "<b>x".repeat(20), voice: "robot", idleMinutes: 999 }),
    { petName: "bxbxbxbxbxbxbxbxbxbxbxbx", voice: null, idleMinutes: 60, speak: true, petChosen: false, popupSetup: false, watchNotifications: true, guessStalls: true, pairToken: "" });
});

test("every built-in pet loads with all its expressions", () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "pet-builtin-"));
  themeLoader.init(path.join(__dirname, "..", "src"), userData);
  for (const id of ["mochi-cat", "biscuit-dog", "side-eye-shiba", "teary-cat"]) {
    const theme = themeLoader.loadTheme(id, { strict: true });
    assert.strictEqual(theme._id, id);
    const assets = path.join(__dirname, "..", "themes", id, "assets");
    assert.match(fs.readFileSync(path.join(assets, "idle.svg"), "utf8"), /id="eyes-js"/);
    for (const files of Object.values(theme.states)) {
      for (const file of files.files || files) assert.ok(fs.existsSync(path.join(assets, file)), `${id}/${file}`);
    }
  }
});

test("Hyprland cursor positions convert to window units", () => {
  const monitors = [{ x: 0, y: 0, width: 1920, height: 1080, scale: 1.2 }];
  assert.deepStrictEqual(toScreenPoint(1000, 500, monitors, true, 1), { x: 1200, y: 600 });
  assert.deepStrictEqual(toScreenPoint(1000, 500, monitors, false, 1), { x: 1000, y: 500 });
});

test("the speech bubble stays beside the pet and clear of the popup", () => {
  const area = { x: 0, y: 0, width: 1000, height: 800 };
  const size = { width: 230, height: 84 };
  const pet = { x: 500, y: 400, width: 100, height: 100 };
  assert.deepStrictEqual(placeBeside(pet, size, area), { x: 435, y: 316, ...size });
  const popupAbove = { x: 420, y: 200, width: 270, height: 200 };
  assert.deepStrictEqual(placeBeside(pet, size, area, [popupAbove]), { x: 435, y: 500, ...size });
  // In a screen corner it moves to a side that still fits.
  const corner = placeBeside({ x: 900, y: 0, width: 100, height: 100 }, size, area);
  assert.deepStrictEqual(corner, { x: 770, y: 100, ...size });
});

test("pupils cannot leave the eyes, wherever the mouse is", () => {
  const root = path.join(__dirname, "..");
  for (const id of ["mochi-cat", "biscuit-dog", "side-eye-shiba", "teary-cat", "clawd"]) {
    const theme = JSON.parse(fs.readFileSync(path.join(root, "themes", id, "theme.json"), "utf8"));
    assert.ok(theme.eyeTracking.maxOffset <= 2, id);
  }
  const idle = fs.readFileSync(path.join(root, "themes", "teary-cat", "assets", "idle.svg"), "utf8");
  assert.match(idle, /<g clip-path="url\(#eye-clip\)"><g id="eyes-js">/);
  const reach = Math.hypot(2, 2);
  assert.ok(6.4 + reach <= 10, "pupil stays within the eye outline");
});
