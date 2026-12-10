"use strict";

const net = require("node:net");
const path = require("node:path");
const { execFile } = require("node:child_process");

// On Hyprland the app only sees the mouse over its own windows, which stops the
// eyes following and breaks dragging. Ask the compositor instead.
function installHyprlandCursor(screen, { env = process.env, intervalMs = 40 } = {}) {
  const signature = env.HYPRLAND_INSTANCE_SIGNATURE;
  if (!signature || !env.XDG_RUNTIME_DIR) return () => {};
  const socketPath = path.join(env.XDG_RUNTIME_DIR, "hypr", signature, ".socket.sock");
  const original = screen.getCursorScreenPoint.bind(screen);
  let point = null;
  let monitors = [];
  let zeroScaling = false;
  let busy = false;

  function ask(command, done) {
    let reply = "";
    const socket = net.connect(socketPath, () => socket.write(command));
    socket.setTimeout(500, () => socket.destroy());
    socket.on("data", (chunk) => { reply += chunk; });
    socket.on("error", () => {});
    socket.on("close", () => done(reply));
  }

  function refreshLayout() {
    execFile("hyprctl", ["getoption", "xwayland:force_zero_scaling", "-j"], (error, stdout) => {
      try {
        const option = JSON.parse(stdout);
        zeroScaling = Boolean(option.int ?? option.bool);
      } catch {}
    });
    ask("j/monitors", (reply) => {
      try {
        monitors = JSON.parse(reply);
      } catch {}
    });
  }

  function poll() {
    if (busy) return;
    busy = true;
    ask("cursorpos", (reply) => {
      busy = false;
      const match = reply.match(/^(-?\d+), (-?\d+)/);
      if (match) point = toScreenPoint(Number(match[1]), Number(match[2]), monitors, zeroScaling, screen.getPrimaryDisplay().scaleFactor);
    });
  }

  screen.getCursorScreenPoint = () => point || original();
  refreshLayout();
  const timers = [setInterval(poll, intervalMs), setInterval(refreshLayout, 10000)];
  return () => {
    timers.forEach(clearInterval);
    screen.getCursorScreenPoint = original;
  };
}

// Hyprland reports logical pixels. Convert to the units Electron windows use.
function toScreenPoint(x, y, monitors, zeroScaling, deviceScale) {
  const monitor = monitors.find((m) => x >= m.x && y >= m.y && x < m.x + m.width / m.scale && y < m.y + m.height / m.scale);
  const factor = (zeroScaling && monitor ? monitor.scale : 1) / (deviceScale || 1);
  return { x: Math.round(x * factor), y: Math.round(y * factor) };
}

module.exports = { installHyprlandCursor, toScreenPoint };
