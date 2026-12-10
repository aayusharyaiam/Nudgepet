"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createTracker } = require("./tracker");
const { createPresence } = require("./presence");
const { createLineBook } = require("./lines");
const { parseProfile } = require("./profile");
const { createConfig } = require("./config");
const voices = require("./voices");
const { keepPinned } = require("./hyprland");
const { installHyprlandCursor } = require("./cursor");
const { placeBeside } = require("./placement");
const { watchNotifications } = require("./notifications");
const { createStallGuess } = require("./stall");
const { startBridge } = require("./bridge");
const { focusAgentWindow } = require("./focus-hyprland");
const PROFILE_PROMPT = require("./prompt");

const ANNOUNCE_DELAY_MS = 250;
const PREPARED_AGENTS = ["claude-code", "codex", "cursor-agent", "antigravity-cli"];
// The agents offered as one-click connections in "My Pet".
const AGENTS = ["claude-code", "codex", "opencode", "cursor-agent", "antigravity-cli"];
const PETS = ["mochi-cat", "biscuit-dog", "side-eye-shiba", "teary-cat"];
const MAX_PROFILE_BYTES = 100 * 1024;

const unpacked = (file) => file.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
const ASSETS = unpacked(path.join(__dirname, "..", "..", "assets", "companion"));

function initCompanion(ctx) {
  const { app, BrowserWindow, ipcMain, clipboard, net, powerMonitor, utilityProcess, screen } = ctx;
  const tracker = createTracker();
  const lineBook = createLineBook();
  const log = (message) => console.warn(`Pet: ${message}`);

  let dir = null;
  let config = null;
  let presence = null;
  let worker = null;
  let nextJob = 0;
  const jobs = new Map();
  let bubble = null;
  let bubbleTimer = null;
  let followTimer = null;
  let openRequests = [];
  let panel = null;
  let speechQueue = Promise.resolve();
  let unpin = () => {};
  let restoreCursor = () => {};
  const spoken = new Map(); // "voice|text" -> wav, so repeat lines play at once

  const voiceDir = () => path.join(dir, "voices");
  const profileFile = () => path.join(dir, "pet-profile.md");

  function readProfile() {
    try {
      return parseProfile(fs.readFileSync(profileFile(), "utf8"));
    } catch {
      return parseProfile("");
    }
  }

  // ── Speech ──

  function startWorker() {
    const env = { ...process.env };
    if (process.platform === "linux") {
      const libs = unpacked(path.dirname(require.resolve(`sherpa-onnx-linux-${process.arch}/package.json`)));
      env.LD_LIBRARY_PATH = [libs, env.LD_LIBRARY_PATH].filter(Boolean).join(":");
    }
    worker = utilityProcess.fork(path.join(__dirname, "voice-worker.js"), [], { env });
    worker.on("message", ({ id, wav, error }) => {
      const job = jobs.get(id);
      jobs.delete(id);
      if (error) log(error);
      if (job) job(wav || null);
    });
    worker.on("exit", () => {
      worker = null;
      for (const job of jobs.values()) job(null);
      jobs.clear();
    });
  }

  function synthesize(text) {
    const { voice } = config.get();
    if (!voice || !voices.isInstalled(voiceDir(), voice)) return Promise.resolve(null);
    const key = `${voice}|${text}`;
    if (spoken.has(key)) return Promise.resolve(spoken.get(key));
    if (!worker) startWorker();
    const id = ++nextJob;
    return new Promise((resolve) => {
      jobs.set(id, (wav) => {
        if (wav) spoken.set(key, wav);
        if (spoken.size > 40) spoken.delete(spoken.keys().next().value);
        resolve(wav);
      });
      worker.postMessage({
        id,
        text,
        model: voices.voicePath(voiceDir(), voice),
        tokens: path.join(ASSETS, `tokens-${voice}.txt`),
        dataDir: path.join(ASSETS, "espeak-ng-data"),
        out: path.join(app.getPath("temp"), `pet-speech-${process.pid}-${id}.wav`),
      });
    });
  }

  // Load the voice and the usual lines ahead of time, so sound and popup arrive together.
  async function prepare() {
    for (const agent of PREPARED_AGENTS) {
      await synthesize(lineBook.asked({ app: ctx.resolveAgentName(agent) || agent }));
    }
  }

  // Used until a voice is downloaded, or if generating one fails.
  function systemSpeech(text) {
    if (process.platform === "linux") {
      spawn("spd-say", ["--", text], { stdio: "ignore" }).on("error", () => {});
    } else if (bubble && !bubble.isDestroyed()) {
      bubble.webContents.send("pet-bubble:system-voice", text);
    }
  }

  // ── Speech bubble ──

  function bubbleWindow() {
    if (bubble && !bubble.isDestroyed()) return Promise.resolve(bubble);
    bubble = new BrowserWindow({
      width: 230,
      height: 84,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      focusable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      type: process.platform === "linux" ? "notification" : undefined,
      webPreferences: {
        preload: path.join(__dirname, "preload-pet.js"),
        autoplayPolicy: "no-user-gesture-required",
      },
    });
    const created = bubble;
    return created.loadFile(path.join(__dirname, "bubble.html")).then(() => created);
  }

  // Allow/Deny popups currently on screen.
  function popups() {
    return openRequests
      .map((entry) => entry.bubble)
      .filter((win) => win && !win.isDestroyed() && win.isVisible())
      .map((win) => win.getBounds());
  }

  function placeBubble(win) {
    const pet = ctx.getPetBounds();
    if (!pet || win.isDestroyed()) return;
    const { width, height } = win.getBounds();
    const area = screen.getDisplayMatching(pet).workArea;
    const spot = placeBeside(pet, { width, height }, area, popups());
    const now = win.getBounds();
    if (now.x !== spot.x || now.y !== spot.y) win.setPosition(spot.x, spot.y);
  }

  function hideBubble() {
    clearInterval(followTimer);
    if (bubble && !bubble.isDestroyed()) bubble.hide();
  }

  // announce: a "needs you" line. The Allow/Deny popup already shows it, so
  // only the voice is added when that popup is on screen.
  function say(text, { announce = false } = {}) {
    speechQueue = speechQueue.then(async () => {
      if (ctx.isDoNotDisturb()) return;
      const audible = config.get().speak && !ctx.isMuted();
      const [win, wav] = await Promise.all([bubbleWindow(), audible ? synthesize(text) : null]);
      const quiet = announce && popups().length > 0;
      hideBubble();
      win.webContents.send("pet-bubble:show", { name: config.get().petName, text, wav });
      if (!quiet) {
        placeBubble(win);
        win.showInactive();
        setTimeout(() => unpin.check?.(), 150);
        followTimer = setInterval(() => placeBubble(win), 100);
      }
      if (process.env.PET_DEBUG) log(`${quiet ? "voice only" : "bubble"} ${wav ? "with" : "without"} audio at ${Date.now()}: ${text}`);
      if (audible && !wav) systemSpeech(text);
      clearTimeout(bubbleTimer);
      const ms = Math.min(14000, 3500 + text.length * 65);
      bubbleTimer = setTimeout(hideBubble, ms);
      // 22050 Hz, 16-bit mono: wait for the audio itself before the next line.
      const playing = wav ? (wav.length / 44100) * 1000 + 300 : 2500;
      await new Promise((resolve) => setTimeout(resolve, Math.min(ms, playing)));
    }).catch((error) => log(error.message));
  }

  // ── Requests and returning ──

  // Requests found without a hook: notifications, the browser and the guess.
  const external = new Map();
  let stopWatching = null;
  let bridge = null;
  const stalls = createStallGuess({
    onStall: (key, app) => config?.get().guessStalls && openExternal(key, app, { maybe: true }),
    onClear: closeExternal,
  });

  function appName(entry) {
    return entry.app || ctx.resolveAgentName(entry.agentId) || "An agent";
  }

  function syncRequests() {
    return tracker.sync([...openRequests, ...external.values()], (entry) => ({ app: appName(entry) }));
  }

  function openExternal(key, app, { maybe = false, once = false } = {}) {
    if (external.has(key)) return;
    const entry = { app, once };
    external.set(key, entry);
    syncRequests();
    say(lineBook.asked({ app, maybe }));
  }

  function closeExternal(key) {
    if (external.delete(key)) syncRequests();
  }

  // A notification never says when it was answered, so it expires: right away
  // if the user is around, otherwise after it has been reported on return.
  function onNotification(app) {
    const family = app.split(" ")[0].toLowerCase();
    const known = [...openRequests, ...external.values()].some((entry) => appName(entry).toLowerCase().startsWith(family));
    if (known) return;
    const key = `note|${app}`;
    openExternal(key, app, { once: true });
    setTimeout(() => {
      if (!presence?.isAway()) closeExternal(key);
    }, config.get().idleMinutes * 60000 + 30000);
  }

  // Some prompts stay inside the agent (Codex in "auto" mode), with no popup of
  // ours. They are announced, and end with the agent's next event.
  function onAgentEvent(sessionId, event, opts = {}) {
    const key = `native|${sessionId}`;
    if (event === "PermissionRequest" && opts.transientPermissionEvent) {
      closeExternal(key);
      openExternal(key, ctx.resolveAgentName(opts.agentId) || "An agent");
    } else {
      closeExternal(key);
    }
    stalls.event(sessionId, event, opts.agentId);
  }

  function restartWatching() {
    if (stopWatching) stopWatching();
    stopWatching = config.get().watchNotifications ? watchNotifications(onNotification, { log }) : null;
  }

  function onPendingChanged(entries) {
    openRequests = [...entries];
    const added = syncRequests();
    if (!config || !added.length) return;
    // Wait a moment: requests approved automatically need no announcement.
    setTimeout(() => {
      const apps = [...new Set(added.filter((entry) => tracker.isOpen(entry)).map(appName))];
      for (const name of apps) say(lineBook.asked({ app: name }), { announce: true });
    }, ANNOUNCE_DELAY_MS);
  }

  function onBack(awaySince) {
    const profile = readProfile();
    const text = lineBook.comeback(tracker.returned(awaySince), {
      user: profile.callMe,
      pet: config.get().petName,
      level: profile.level,
      lines: profile.lines,
    });
    if (text) say(text);
    for (const [key, entry] of external) if (entry.once) closeExternal(key);
  }

  function restartPresence() {
    if (presence) presence.stop();
    presence = createPresence({ powerMonitor, idleSeconds: config.get().idleMinutes * 60, onBack, log });
    presence.start();
  }

  // ── "My Pet" window ──

  function openPanel() {
    if (panel && !panel.isDestroyed()) return panel.focus();
    panel = new BrowserWindow({
      width: 520,
      height: 720,
      title: "My Pet",
      autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, "preload-pet.js") },
    });
    panel.loadFile(path.join(__dirname, "panel.html"));
    return panel;
  }

  function state() {
    const hasProfile = fs.existsSync(profileFile());
    return {
      config: config.get(),
      installed: Object.fromEntries(Object.keys(voices.VOICES).map((id) => [id, voices.isInstalled(voiceDir(), id)])),
      profile: hasProfile ? readProfile() : null,
      agents: AGENTS.map((id) => ({ id, name: ctx.resolveAgentName(id) || id, connected: ctx.isAgentConnected(id) })),
    };
  }

  const actions = {
    state,
    save(patch) {
      const before = config.get().idleMinutes;
      const { petName, idleMinutes, speak, watchNotifications: watch, guessStalls } = patch || {};
      const next = {};
      if (petName !== undefined) next.petName = petName;
      if (idleMinutes !== undefined) next.idleMinutes = idleMinutes;
      if (speak !== undefined) next.speak = speak;
      if (guessStalls !== undefined) next.guessStalls = guessStalls;
      if (watch !== undefined) next.watchNotifications = watch;
      config.update(next);
      if (config.get().idleMinutes !== before) restartPresence();
      if (watch !== undefined) restartWatching();
      return state();
    },
    async voice(id) {
      if (!Object.hasOwn(voices.VOICES, id)) throw new Error("Unknown voice");
      await voices.download(voiceDir(), id, {
        fetchImpl: (url) => net.fetch(url),
        onProgress: (percent) => panel?.isDestroyed() || panel.webContents.send("pet:progress", percent),
      });
      config.update({ voice: id });
      prepare();
      return state();
    },
    async pet(id) {
      if (!PETS.includes(id)) throw new Error("Unknown pet");
      await ctx.applyTheme(id);
      config.update({ petChosen: true });
      return state();
    },
    profile(text) {
      if (text === null) fs.rmSync(profileFile(), { force: true });
      else {
        if (typeof text !== "string" || Buffer.byteLength(text) > MAX_PROFILE_BYTES) {
          throw new Error("That file is too large to be a profile.");
        }
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(profileFile(), text);
      }
      return state();
    },
    async connect(id) {
      if (!AGENTS.includes(id)) throw new Error("Unknown agent");
      await ctx.connectAgent(id);
      return state();
    },
    copyToken() {
      clipboard.writeText(config.get().pairToken);
      return state();
    },
    copyPrompt() {
      clipboard.writeText(PROFILE_PROMPT);
      return state();
    },
    test() {
      const profile = readProfile();
      const report = { waiting: [{ app: "Claude Code", waitedMs: 47 * 60000 }], missed: [] };
      say(lineBook.comeback(report, { user: profile.callMe, level: profile.level, lines: profile.lines }));
      return state();
    },
  };

  ipcMain.handle("pet:invoke", (event, action, payload) => {
    if (!panel || event.sender !== panel.webContents) throw new Error("Not allowed");
    if (!Object.hasOwn(actions, action)) throw new Error("Unknown action");
    return actions[action](payload);
  });

  function start() {
    dir = app.getPath("userData");
    config = createConfig(dir);
    restartPresence();
    if (!config.get().pairToken) config.update({ pairToken: crypto.randomBytes(16).toString("hex") });
    restartWatching();
    bridge = startBridge({
      token: () => config.get().pairToken,
      onWaiting: (key, app) => openExternal(key, app),
      onResolved: closeExternal,
      log,
    });
    unpin = keepPinned();
    restoreCursor = installHyprlandCursor(screen);
    if (!config.get().petChosen) {
      ctx.applyTheme(PETS[0]).then(() => config.update({ petChosen: true })).catch((error) => log(error.message));
    }
    // Once: popups sit beside the pet, at the smallest built-in size.
    if (!config.get().popupSetup) {
      ctx.compactPopups().then(() => config.update({ popupSetup: true })).catch((error) => log(error.message));
    }
    bubbleWindow().catch((error) => log(error.message));
    prepare();
    if (!config.get().voice) openPanel();
  }

  function stop() {
    clearInterval(followTimer);
    unpin();
    restoreCursor();
    stalls.stop();
    stopWatching?.();
    bridge?.close();
    if (presence) presence.stop();
    if (worker) worker.kill();
  }

  return { start, stop, openPanel, onPendingChanged, onAgentEvent, focusAgent: focusAgentWindow };
}

module.exports = { initCompanion };
