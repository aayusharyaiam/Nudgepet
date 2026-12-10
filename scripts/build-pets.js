"use strict";

// Draws the built-in pets: original vector art, one SVG per expression.
// Run `node scripts/build-pets.js` after changing it.
const fs = require("node:fs");
const path = require("node:path");

const INK = "#2b2320";
const line = (d, width = 2.4, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
const oval = (cx, cy, rx, ry, fill, stroke = true) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${stroke ? ` stroke="${INK}" stroke-width="2.2"` : ""}/>`;
const text = (x, y, value, size, fill) => `<text x="${x}" y="${y}" font-family="sans-serif" font-weight="800" font-size="${size}" fill="${fill}">${value}</text>`;
const heart = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 3C-6-5-14 4 0 12C14 4 6-5 0 3Z" fill="#e8486b"/>`;

const PETS = {
  "mochi-cat": { name: "Mochi the cat", fur: "#f4a259", belly: "#fde8cf", ear: "cat", extra: "stripes" },
  "biscuit-dog": { name: "Biscuit the dog", fur: "#c98d5a", belly: "#f6e3ca", ear: "floppy", extra: "patch" },
  "side-eye-shiba": { name: "Side-Eye Shiba", fur: "#e9a64b", belly: "#fff4dc", ear: "point", extra: "brows", lids: true },
  "teary-cat": { name: "Teary Cat", fur: "#f7f3ee", belly: "#ffffff", ear: "cat", extra: "thumb", teary: true },
};

function ears(pet) {
  if (pet.ear === "floppy") {
    return shape("M24 26C8 24 6 52 16 60C26 62 30 44 32 30Z", "#8f5b36") + shape("M76 26C92 24 94 52 84 60C74 62 70 44 68 30Z", "#8f5b36");
  }
  const tip = pet.ear === "point" ? 6 : 10;
  return shape(`M20 42L22 ${tip}L44 24Z`, pet.fur) + shape(`M80 42L78 ${tip}L56 24Z`, pet.fur) +
    `<path d="M25 32L26 ${tip + 8}L37 25Z" fill="#f2a7ad"/><path d="M75 32L74 ${tip + 8}L63 25Z" fill="#f2a7ad"/>`;
}

function eyes(pet, kind) {
  const xs = [36, 64];
  const y = 43;
  const closed = (curve) => xs.map((x) => line(`M${x - 7} ${y}Q${x} ${y + curve} ${x + 7} ${y}`, 3)).join("");
  if (kind === "happy") return closed(-9);
  if (kind === "closed") return closed(5);
  if (kind === "love") return xs.map((x) => heart(x, y - 7, 0.9)).join("");
  if (kind === "dizzy") return xs.map((x) => line(`M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x + 5} ${y - 5}L${x - 5} ${y + 5}`, 3)).join("");
  if (kind === "wink") return eyeball(pet, 36, y, 8, 4.6) + line(`M57 ${y}Q64 ${y - 8} 71 ${y}`, 3);
  const wide = kind === "shock";
  const size = pet.teary ? 10 : 8;
  const balls = xs.map((x) => oval(x, y, wide ? size + 2 : size, wide ? size + 2 : size, "#fff")).join("");
  const dx = kind === "side" ? 2 : 0;
  const dy = kind === "up" ? -2 : pet.lids && !wide ? 1.5 : 0;
  const radius = wide ? 3 : pet.teary ? 6.4 : 4.6;
  const pupils = xs.map((x) => oval(x + dx, y + dy, radius, radius, INK, false) +
    oval(x + dx + 1.6, y + dy - 2, radius / 3, radius / 3, "#fff", false) +
    (pet.teary ? oval(x + dx - 2.5, y + dy + 2.5, 1.4, 1.4, "#fff", false) : "")).join("");
  // Half-closed lids give the shiba its side-eye.
  const lids = (pet.lids && !wide) || kind === "side" || kind === "flat"
    ? xs.map((x) => `<path d="M${x - size - 1} ${y - 1}A${size + 1} ${size + 1} 0 0 1 ${x + size + 1} ${y - 1}Z" fill="${pet.fur}"/>` + line(`M${x - size - 1} ${y - 1}H${x + size + 1}`)).join("")
    : "";
  const inner = (wide ? size + 2 : size) - 1.1;
  const clip = `<clipPath id="eye-clip">${xs.map((x) => `<circle cx="${x}" cy="${y}" r="${inner}"/>`).join("")}</clipPath>`;
  return `${balls}${clip}<g clip-path="url(#eye-clip)"><g id="eyes-js">${pupils}</g></g>${lids}`;
}

function eyeball(pet, x, y, r, p) {
  return oval(x, y, r, r, "#fff") + `<clipPath id="eye-clip"><circle cx="${x}" cy="${y}" r="${r - 1.1}"/></clipPath><g clip-path="url(#eye-clip)"><g id="eyes-js">${oval(x, y, p, p, INK, false)}${oval(x + 1.6, y - 2, p / 3, p / 3, "#fff", false)}</g></g>`;
}

function mouth(kind) {
  const shapes = {
    calm: line("M43 59Q46.5 63 50 59Q53.5 63 57 59"),
    grin: shape("M41 58Q50 74 59 58Z", "#a83245"),
    open: oval(50, 63, 5, 6, "#a83245"),
    flat: line("M43 62H57"),
    frown: line("M43 65Q50 57 57 65"),
    smirk: line("M43 62Q52 63 58 56"),
    wobble: line("M42 64Q45 60 48 63T54 63T58 61"),
    tongue: line("M43 59Q46.5 63 50 59Q53.5 63 57 59") + shape("M46 61Q46 72 50 72Q54 72 54 61Z", "#f27d8e"),
  };
  return shapes[kind];
}

function details(pet) {
  if (pet.extra === "stripes") return line("M44 24L45 31M50 22V31M56 24L55 31", 2.6, "#c46f27") + line("M14 52H25M15 59L26 57M86 52H75M85 59L74 57", 1.4);
  if (pet.extra === "patch") return oval(36, 41, 13, 12, "#8f5b36", false);
  if (pet.extra === "brows") return oval(35, 29, 4, 2.4, pet.belly, false) + oval(65, 29, 4, 2.4, pet.belly, false);
  return line("M14 52H25M15 59L26 57M86 52H75M85 59L74 57", 1.4);
}

// What each expression adds: face, mood marks and the movement of the whole pet.
const MOODS = {
  idle: { eyes: "open", mouth: "calm", move: ["breathe", 3.2] },
  thinking: { eyes: "up", mouth: "flat", mark: text(76, 18, "?", 18, "#3b82f6"), move: ["tilt", 2.4] },
  working: { eyes: "flat", mouth: "calm", mark: shape("M30 78H70L74 94H26Z", "#9aa4b2") + oval(50, 86, 3, 3, "#e5e9f0", false), move: ["bob", 0.55] },
  happy: { eyes: "happy", mouth: "grin", mark: heart(14, 12, 0.8) + heart(87, 20, 0.6), move: ["jump", 0.9] },
  alert: { eyes: "shock", mouth: "open", mark: text(80, 24, "!", 28, "#ef4444"), move: ["shake", 0.5] },
  sleeping: { eyes: "closed", mouth: "calm", mark: text(72, 22, "z", 12, "#64748b") + text(82, 13, "Z", 16, "#64748b"), move: ["doze", 4.5] },
  annoyed: { eyes: "flat", mouth: "frown", mark: line("M27 28L44 34M73 28L56 34", 3.2), move: ["shake", 0.8] },
  love: { eyes: "love", mouth: "tongue", mark: heart(14, 14, 0.9) + heart(86, 12, 1), move: ["jump", 0.8] },
  dizzy: { eyes: "dizzy", mouth: "wobble", move: ["tilt", 0.5] },
  smug: { eyes: "side", mouth: "smirk", move: ["breathe", 3] },
  wink: { eyes: "wink", mouth: "tongue", move: ["tilt", 1.6] },
};

const MOVES = {
  breathe: "0%,100%{transform:scale(1,1)}50%{transform:scale(1.02,.98)}",
  tilt: "0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}",
  bob: "0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}",
  jump: "0%,100%{transform:translateY(0)}35%{transform:translateY(-9px)}70%{transform:translateY(0)}",
  shake: "0%,100%{transform:rotate(0)}25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}",
  doze: "0%,100%{transform:scale(1.02,.93)}50%{transform:scale(1,.96)}",
};

function draw(pet, mood) {
  const { eyes: eyeKind, mouth: mouthKind, mark = "", move: [moveName, seconds] } = MOODS[mood];
  const tears = pet.teary && mood !== "love" && mood !== "happy"
    ? `<g class="tear">${oval(27, 53, 2.6, 4, "#7cc4f5", false)}${oval(73, 53, 2.6, 4, "#7cc4f5", false)}</g>` : "";
  const thumb = pet.extra === "thumb" && (mood === "idle" || mood === "smug")
    ? shape("M72 86Q72 74 78 74Q79 64 84 66Q87 68 84 76Q94 76 92 84Q92 92 82 92Q74 92 72 86Z", pet.fur) : "";
  const body = shape("M30 94Q24 62 50 62Q76 62 70 94Z", pet.fur) + oval(50, 84, 11, 10, pet.belly, false) +
    oval(39, 93, 7, 4.5, pet.belly) + oval(61, 93, 7, 4.5, pet.belly);
  const head = ears(pet) + shape("M50 18C78 18 86 36 84 51C82 68 68 74 50 74C32 74 18 68 16 51C14 36 22 18 50 18Z", pet.fur) +
    details(pet) + oval(50, 61, 17, 12, pet.belly, false) + eyes(pet, eyeKind) +
    shape("M45.5 52H54.5L50 57Z", INK) + mouth(mouthKind) + tears;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<style>#move{transform-origin:50px 94px;animation:m ${seconds}s ease-in-out infinite}@keyframes m{${MOVES[moveName]}}.tear{animation:t 1.8s ease-in infinite}@keyframes t{0%{transform:translateY(0);opacity:1}100%{transform:translateY(12px);opacity:0}}</style>
<ellipse id="shadow-js" cx="50" cy="96" rx="27" ry="3.5" fill="#000" opacity=".22"/>
<g id="move"><g id="body-js">${body}${head}</g>${thumb}${mark}</g>
</svg>
`;
}

function themeFor(pet) {
  const file = (mood) => `${mood}.svg`;
  return {
    schemaVersion: 1,
    name: pet.name,
    author: "nudgepet",
    version: "1.0.0",
    description: "Original vector art",
    viewBox: { x: 0, y: 0, width: 100, height: 100 },
    layout: { contentBox: { x: 10, y: 6, width: 80, height: 93 }, centerX: 50, baselineY: 97, visibleHeightRatio: 0.68, baselineBottomRatio: 0.03 },
    eyeTracking: {
      enabled: true, states: ["idle"], eyeRatioX: 0.5, eyeRatioY: 0.43, maxOffset: 2, bodyScale: 0.3, shadowStretch: 0.1, shadowShift: 0.2,
      ids: { eyes: "eyes-js", body: "body-js", shadow: "shadow-js" }, shadowOrigin: "50px 96px",
    },
    rendering: { svgChannel: "object" },
    states: {
      idle: [file("idle")], thinking: [file("thinking")], working: [file("working")], attention: [file("happy")],
      notification: [file("alert")], sleeping: [file("sleeping")], error: [file("annoyed")],
    },
    sleepSequence: { mode: "direct" },
    idleAnimations: ["smug", "wink", "happy"].map((mood) => ({ file: file(mood), duration: 3500 })),
    reactions: {
      drag: { file: file("dizzy") },
      clickLeft: { file: file("love"), duration: 2200 },
      clickRight: { file: file("wink"), duration: 2200 },
      double: { files: [file("annoyed"), file("alert")], duration: 2500 },
    },
    timings: { mouseIdleTimeout: 20000, mouseSleepTimeout: 90000 },
    hitBoxes: { default: { x: 14, y: 10, w: 72, h: 88 } },
    miniMode: { supported: false },
  };
}

for (const [id, pet] of Object.entries(PETS)) {
  const dir = path.join(__dirname, "..", "themes", id);
  fs.mkdirSync(path.join(dir, "assets"), { recursive: true });
  fs.writeFileSync(path.join(dir, "theme.json"), `${JSON.stringify(themeFor(pet), null, 2)}\n`);
  for (const mood of Object.keys(MOODS)) fs.writeFileSync(path.join(dir, "assets", `${mood}.svg`), draw(pet, mood));
}
module.exports = { PETS, MOODS };

// The app's built-in default theme looks for these file names. They are drawn
// with Mochi, in that theme's coordinate system, replacing the original art.
const DEFAULT_THEME_FILES = [
  [/sleep|collapse|doze|enter-sleep/, "sleeping"], [/yawn|wake|low-battery/, "wink"],
  [/error|annoyed|boss/, "annoyed"], [/dizzy|drag|bender/, "dizzy"], [/heart|aegyo|double/, "love"],
  [/notification|alert|peek|debugger/, "alert"], [/thinking|designing/, "thinking"],
  [/happy|groove|jump|enter/, "happy"], [/look|living|react/, "smug"],
  [/working|typing|reading|crabwalk|coffee/, "working"], [/./, "idle"],
];

function drawInDefaultFrame(pet, mood) {
  // The pet fills y 6..97 of its own box; fit that to the theme's baseline at y 17.
  const scale = 20 / 91;
  return draw(pet, mood)
    .replace('viewBox="0 0 100 100">', `viewBox="-15 -25 45 45" width="500" height="500">\n<g transform="translate(${(7.5 - 50 * scale).toFixed(3)} ${(17 - 96 * scale).toFixed(3)}) scale(${scale.toFixed(4)})">`)
    .replace("</svg>", "</g>\n</svg>");
}

const svgDir = path.join(__dirname, "..", "assets", "svg");
for (const name of fs.readdirSync(svgDir)) {
  if (!name.startsWith("clawd-") || !name.endsWith(".svg")) continue;
  const mood = DEFAULT_THEME_FILES.find(([pattern]) => pattern.test(name.slice(6)))[1];
  fs.writeFileSync(path.join(svgDir, name), drawInDefaultFrame(PETS["mochi-cat"], mood));
}
fs.copyFileSync(path.join(svgDir, "clawd-working-juggling.svg"), path.join(__dirname, "..", "assets", "juggling", "clawd-juggling-front.svg"));
