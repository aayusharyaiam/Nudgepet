const api = globalThis.browser || globalThis.chrome;
const URL_ = "http://127.0.0.1:23340/event";

async function tell(tabId, site, status) {
  const { token } = await api.storage.local.get("token");
  if (!token) return;
  try {
    await fetch(URL_, {
      method: "POST",
      headers: { "content-type": "application/json", "x-pet-token": token },
      body: JSON.stringify({ id: `tab-${tabId}`, site, status }),
    });
  } catch {
    // The pet is not running.
  }
}

api.runtime.onMessage.addListener((message, sender) => {
  if (!sender.tab) return;
  api.storage.session.set({ [sender.tab.id]: message.status === "waiting" ? message.site : null });
  tell(sender.tab.id, message.site, message.status);
});

// Closing a tab that was waiting ends the request.
api.tabs.onRemoved.addListener(async (tabId) => {
  const stored = await api.storage.session.get(String(tabId));
  if (stored[tabId]) tell(tabId, stored[tabId], "resolved");
});
