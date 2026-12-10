"use strict";

// Reads pet-profile.md. The file is written by an AI agent, so it is treated as
// untrusted data: only known headings are read and everything is length-capped.
const MAX_FILE_CHARS = 20000;
const MAX_LINE_CHARS = 160;
const LIMITS = { "call me": 1, "about me": 5, "habits to tease": 5, "off limits": 10, "roast level": 1, "my lines": 10 };
const LEVELS = ["mild", "medium", "spicy"];

function clean(raw) {
  return raw
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, " ")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
    .replace(/[*_`]/g, "")
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .slice(0, MAX_LINE_CHARS);
}

function parseProfile(markdown) {
  const sections = {};
  let current = null;
  const text = String(markdown || "").slice(0, MAX_FILE_CHARS).replace(/<!--[\s\S]*?-->/g, "");
  for (const raw of text.split(/\r?\n/)) {
    const heading = raw.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      const name = heading[1].toLowerCase();
      current = Object.hasOwn(LIMITS, name) ? name : null;
      continue;
    }
    if (!current || raw.startsWith("#")) continue;
    const line = clean(raw);
    // "(one name or nickname)" is the prompt's own placeholder text.
    if (!line || /^\(.*\)$/.test(line)) continue;
    const list = (sections[current] ||= []);
    if (list.length < LIMITS[current]) list.push(line);
  }
  const level = (sections["roast level"]?.[0] || "").toLowerCase();
  const offLimits = sections["off limits"] || [];
  const banned = offLimits.map((topic) => topic.toLowerCase());
  return {
    callMe: (sections["call me"]?.[0] || "").slice(0, 40),
    about: sections["about me"] || [],
    habits: sections["habits to tease"] || [],
    offLimits,
    level: LEVELS.includes(level) ? level : "medium",
    lines: (sections["my lines"] || []).filter(
      (line) => !banned.some((topic) => line.toLowerCase().includes(topic)),
    ),
  };
}

module.exports = { parseProfile };
