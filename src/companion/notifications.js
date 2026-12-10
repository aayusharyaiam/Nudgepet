"use strict";

// Notices "needs your approval" notifications from agent apps that have no hook.
// Everything else is dropped immediately: nothing is stored or logged.
const { spawn } = require("node:child_process");

const AGENTS = [
  [/antigravity/i, "Antigravity"],
  [/cursor/i, "Cursor"],
  [/claude/i, "Claude"],
  [/codex/i, "Codex"],
  [/chatgpt/i, "ChatGPT"],
  [/windsurf/i, "Windsurf"],
  [/visual studio code|vs ?code|copilot/i, "VS Code"],
  [/gemini/i, "Gemini"],
  [/\bzed\b/i, "Zed"],
];
// Browsers carry other sites' notifications, so the agent must be named in the text.
const BROWSERS = /chrom|firefox|edge|brave|zen|vivaldi|opera|librewolf/i;
const NEEDS_YOU = /\b(permission|approv\w*|allow|confirm\w*|waiting (for|on) (you|your)|needs? (your )?(input|attention|review|approval|permission)|action required)\b/i;

function match(appName, summary, body) {
  const text = `${summary} ${body}`;
  if (!NEEDS_YOU.test(text)) return null;
  const source = BROWSERS.test(appName) ? text : appName;
  const found = AGENTS.find(([pattern]) => pattern.test(source));
  return found ? found[1] : null;
}

// One line of `busctl monitor --json=short`.
function parseBusLine(line) {
  try {
    const message = JSON.parse(line);
    if (message.member !== "Notify") return null;
    const [appName, , , summary, body] = message.payload.data;
    return match(String(appName), String(summary), String(body));
  } catch {
    return null;
  }
}

const decode = (value) => value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// One row of the Windows notification database.
function parseToast(appId, payload) {
  const texts = [...String(payload).matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => decode(m[1]));
  return match(String(appId), texts[0] || "", texts.slice(1).join(" "));
}

function watchLinux(onAgent, log) {
  const child = spawn("setpriv", ["--pdeathsig", "TERM", "--", "busctl", "--user", "monitor", "--json=short",
    "--match=type='method_call',interface='org.freedesktop.Notifications',member='Notify'"],
  { stdio: ["ignore", "pipe", "ignore"] });
  let buffer = "";
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop().slice(-100000);
    for (const line of lines) {
      const app = parseBusLine(line);
      if (app) onAgent(app);
    }
  });
  child.on("error", () => log("cannot watch notifications"));
  return () => child.kill();
}

// Not yet tried on a real Windows machine.
function watchWindows(onAgent, log, env = process.env) {
  const file = `${env.LOCALAPPDATA}\\Microsoft\\Windows\\Notifications\\wpndatabase.db`;
  let last = null;
  const check = () => {
    let db = null;
    try {
      const { DatabaseSync } = require("node:sqlite");
      db = new DatabaseSync(file, { readOnly: true });
      if (last === null) {
        last = db.prepare("SELECT COALESCE(MAX(\"Order\"), 0) AS n FROM Notification").get().n;
        return;
      }
      const rows = db.prepare(
        "SELECT n.\"Order\" AS seq, h.PrimaryId AS app, CAST(n.Payload AS TEXT) AS payload FROM Notification n " +
        "JOIN NotificationHandler h ON h.RecordId = n.HandlerId WHERE n.Type = 'toast' AND n.\"Order\" > ? ORDER BY n.\"Order\"",
      ).all(last);
      for (const row of rows) {
        last = row.seq;
        const app = parseToast(row.app, row.payload);
        if (app) onAgent(app);
      }
    } catch (error) {
      log(`cannot read Windows notifications: ${error.message}`);
      clearInterval(timer);
    } finally {
      db?.close();
    }
  };
  const timer = setInterval(check, 2000);
  check();
  return () => clearInterval(timer);
}

function watchNotifications(onAgent, { log = () => {}, platform = process.platform } = {}) {
  if (platform === "linux") return watchLinux(onAgent, log);
  if (platform === "win32") return watchWindows(onAgent, log);
  return () => {};
}

module.exports = { watchNotifications, match, parseBusLine, parseToast };
