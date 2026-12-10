// Tells the extension when this tab starts or stops waiting for approval.
// Only that one fact leaves the page, never any text from it.
const api = globalThis.browser || globalThis.chrome;
const sites = { "claude.ai": "claude", "chatgpt.com": "chatgpt", "gemini.google.com": "gemini" };
const site = sites[location.hostname];
let waiting = false;
let pending = null;

function check() {
  pending = null;
  const buttons = [...document.querySelectorAll("button, [role=button]")].filter((b) => b.getClientRects().length);
  const now = globalThis.hasApprovalPrompt(buttons);
  if (now === waiting) return;
  waiting = now;
  api.runtime.sendMessage({ site, status: now ? "waiting" : "resolved" });
}

if (site) {
  new MutationObserver(() => { pending ||= setTimeout(check, 500); })
    .observe(document.body, { childList: true, subtree: true, attributes: true });
  check();
}
