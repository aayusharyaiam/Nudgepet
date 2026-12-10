"use strict";

const { execFile } = require("node:child_process");

// Hyprland keeps a window on one workspace unless it is pinned. Pin the pet's
// small floating windows so it follows the user around.
function keepPinned({ env = process.env, pid = process.pid, run = execFile } = {}) {
  if (!env.HYPRLAND_INSTANCE_SIGNATURE) return () => {};
  const dispatch = (args, done) => run("hyprctl", ["dispatch", ...args], (error, stdout) => done(!error && /^ok/.test(stdout)));

  const styled = new Set();
  // The user's blur, dim and border effects would smear a transparent pet.
  const PROPS = { no_blur: 1, no_shadow: 1, no_dim: 1, opaque: 1, no_anim: 1, border_size: 0, rounding: 0 };

  function check() {
    run("hyprctl", ["clients", "-j"], (error, stdout) => {
      let clients = [];
      try {
        clients = JSON.parse(stdout);
      } catch {
        return;
      }
      for (const client of clients) {
        const small = client.size && client.size[0] <= 400 && client.size[1] <= 400;
        if (client.pid !== pid || !client.floating || !small) continue;
        if (!/^0x[0-9a-f]+$/.test(client.address)) continue;
        if (!styled.has(client.address)) {
          styled.add(client.address);
          for (const [prop, value] of Object.entries(PROPS)) {
            dispatch([`hl.dsp.window.set_prop({ window = 'address:${client.address}', prop = '${prop}', value = '${value}' })`], () => {});
          }
        }
        if (client.pinned) continue;
        // "pin" toggles, hence the client.pinned check above. Newer Hyprland
        // wants Lua syntax, older versions the plain dispatcher.
        dispatch([`hl.dsp.window.pin({ window = 'address:${client.address}' })`], (ok) => {
          if (!ok) dispatch(["pin", `address:${client.address}`], () => {});
        });
      }
    });
  }

  const timer = setInterval(check, 3000);
  const stop = () => clearInterval(timer);
  stop.check = check;
  return stop;
}

module.exports = { keepPinned };
