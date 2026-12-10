"use strict";

// "Go to Terminal" for Hyprland: find the window belonging to the agent's
// process or one of its parents, and switch to it.
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

function parentOf(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
    // The process name may contain spaces, so read after its closing bracket.
    return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
  } catch {
    return 0;
  }
}

// Nearest process first, so the closest window wins.
function lineage(pids, parent = parentOf) {
  const seen = [];
  for (let pid of pids) {
    for (let depth = 0; Number.isInteger(pid) && pid > 1 && depth < 15; depth++, pid = parent(pid)) {
      if (!seen.includes(pid)) seen.push(pid);
    }
  }
  return seen;
}

function focusAgentWindow(pids, { env = process.env, run = execFileSync, parent = parentOf } = {}) {
  if (!env.HYPRLAND_INSTANCE_SIGNATURE) return false;
  try {
    const clients = JSON.parse(run("hyprctl", ["clients", "-j"], { encoding: "utf8", timeout: 1000 }));
    const found = lineage(pids, parent).map((pid) => clients.find((c) => c.pid === pid)).find(Boolean);
    if (!found || !/^0x[0-9a-f]+$/.test(found.address)) return false;
    const dispatch = (...args) => run("hyprctl", ["dispatch", ...args], { encoding: "utf8", timeout: 1000 });
    try {
      if (/^ok/.test(dispatch(`hl.dsp.focus({ window = 'address:${found.address}' })`))) return true;
    } catch {}
    return /^ok/.test(dispatch("focuswindow", `address:${found.address}`));
  } catch {
    return false;
  }
}

module.exports = { focusAgentWindow, lineage };
