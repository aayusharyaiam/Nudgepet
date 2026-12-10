"use strict";

const fs = require("node:fs");
const path = require("node:path");

const DEFAULTS = { petName: "", voice: null, idleMinutes: 3, speak: true, petChosen: false, popupSetup: false, watchNotifications: true, guessStalls: true, pairToken: "" };

function normalize(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const minutes = Number(input.idleMinutes);
  return {
    petName: String(input.petName || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 24),
    voice: input.voice === "female" || input.voice === "male" ? input.voice : null,
    idleMinutes: Number.isFinite(minutes) ? Math.min(60, Math.max(1, Math.round(minutes))) : DEFAULTS.idleMinutes,
    speak: input.speak !== false,
    petChosen: input.petChosen === true,
    popupSetup: input.popupSetup === true,
    watchNotifications: input.watchNotifications !== false,
    guessStalls: input.guessStalls !== false,
    pairToken: /^[0-9a-f]{32}$/.test(input.pairToken) ? input.pairToken : "",
  };
}

function createConfig(dir) {
  const file = path.join(dir, "companion.json");
  let value = DEFAULTS;
  try {
    value = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {}
  value = normalize(value);
  return {
    get: () => value,
    update(patch) {
      value = normalize({ ...value, ...patch });
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(value, null, 2));
      return value;
    },
  };
}

module.exports = { createConfig, normalize };
