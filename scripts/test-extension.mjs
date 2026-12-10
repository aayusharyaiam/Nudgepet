// End to end: loads the built extension in a real Chromium-based browser, serves
// a stand-in claude.ai page, and checks what reaches the pet.
// Usage: node scripts/test-extension.mjs <unpacked-extension-dir> [browser]
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";

const { startBridge } = createRequire(import.meta.url)("../src/companion/bridge.js");
const [, , extensionDir, browser = "brave"] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const events = [];
const server = startBridge({ token: () => "test-token", onWaiting: (id, app) => events.push(`waiting ${app}`), onResolved: () => events.push("resolved") });

const profile = mkdtempSync(path.join(homedir(), ".cache", "ext-test-"));
const child = spawn(browser, ["--headless=new", "--remote-debugging-port=9444", `--user-data-dir=${profile}`, "--no-first-run",
  `--load-extension=${path.resolve(extensionDir)}`, `--disable-extensions-except=${path.resolve(extensionDir)}`, "about:blank"], { stdio: "ignore" });

async function connect(find) {
  for (let i = 0; i < 80; i++) {
    try {
      const target = (await (await fetch("http://127.0.0.1:9444/json")).json()).find(find);
      if (target) {
        const ws = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((r) => (ws.onopen = r));
        let n = 0;
        const waiting = new Map();
        const listeners = [];
        ws.onmessage = (e) => { const m = JSON.parse(e.data); m.id ? waiting.get(m.id)?.(m.result) : listeners.forEach((f) => f(m)); };
        const send = (method, params = {}) => new Promise((r) => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
        return { send, on: (f) => listeners.push(f), url: target.url, close: () => ws.close() };
      }
    } catch {}
    await sleep(250);
  }
  throw new Error("browser target not found (did the extension load?)");
}

let failed = false;
const expect = (label, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); failed ||= !ok; };
try {
  const worker = await connect((t) => t.type === "service_worker" && t.url.endsWith("background.js"));
  await worker.send("Runtime.evaluate", { expression: "chrome.storage.local.set({ token: 'test-token' })", awaitPromise: true });
  const page = await connect((t) => t.type === "page" && t.url === "about:blank");
  const html = `<!doctype html><body><h1>stand-in</h1><div id="box"></div></body>`;
  page.on((m) => {
    if (m.method !== "Fetch.requestPaused") return;
    page.send("Fetch.fulfillRequest", { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: "content-type", value: "text/html" }], body: Buffer.from(html).toString("base64") });
  });
  await page.send("Fetch.enable", { patterns: [{ urlPattern: "https://claude.ai/*" }] });
  await page.send("Page.enable");
  await page.send("Page.navigate", { url: "https://claude.ai/test" });
  await sleep(2500);
  expect("an ordinary page reports nothing", events.length === 0);
  const set = (value) => page.send("Runtime.evaluate", { expression: `document.getElementById("box").innerHTML = ${JSON.stringify(value)}` });
  await set("<p>Allow Claude to run this tool?</p><button>Allow once</button><button>Deny</button>");
  await sleep(2000);
  expect("an approval prompt reports waiting", events.join() === "waiting Claude in your browser");
  await set("<p>Done</p>");
  await sleep(2000);
  expect("answering it reports resolved", events.join() === "waiting Claude in your browser,resolved");
} catch (error) {
  expect(error.message, false);
} finally {
  child.kill();
  server.close();
  await sleep(1000);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  process.exit(failed ? 1 : 0);
}
