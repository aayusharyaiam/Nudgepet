"use strict";

const { spawn } = require("node:child_process");

// Reports when the user leaves and when their next mouse or keyboard input
// arrives. It only ever learns "idle" or "active", never what was typed.
function createPresence({ powerMonitor, idleSeconds, onBack, log = () => {}, platform = process.platform, env = process.env, spawnImpl = spawn }) {
  let awaySince = null;
  let child = null;
  let timer = null;

  function left() {
    if (awaySince === null) awaySince = Date.now() - idleSeconds * 1000;
  }

  function back() {
    if (awaySince === null) return;
    const since = awaySince;
    awaySince = null;
    onBack(since);
  }

  function startPolling() {
    timer = setInterval(() => {
      if (powerMonitor.getSystemIdleTime() >= idleSeconds) left();
      else back();
    }, 1000);
  }

  // Electron's idle time is not trustworthy on Wayland, swayidle is.
  function startSwayidle() {
    // setpriv makes the helper die with the app, even if the app is killed.
    const args = ["--pdeathsig", "TERM", "--", "swayidle", "timeout", String(idleSeconds), "echo AWAY", "resume", "echo BACK"];
    child = spawnImpl("setpriv", args, { stdio: ["ignore", "pipe", "ignore"] });
    let buffer = "";
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (line === "AWAY") left();
        else if (line === "BACK") back();
      }
    });
    const fallBack = () => {
      log("swayidle did not run; away detection may miss input on Wayland");
      child = null;
      if (!timer) startPolling();
    };
    child.on("error", fallBack);
    // 127 is setpriv's "command not found".
    child.on("exit", (code) => { if (code === 127) fallBack(); });
  }

  function start() {
    if (platform === "linux" && env.WAYLAND_DISPLAY) startSwayidle();
    else startPolling();
  }

  function stop() {
    if (child) child.kill();
    if (timer) clearInterval(timer);
    child = null;
    timer = null;
    awaySince = null;
  }

  return { start, stop, isAway: () => awaySince !== null };
}

module.exports = { createPresence };
