const api = globalThis.browser || globalThis.chrome;
const input = document.getElementById("token");
api.storage.local.get("token").then(({ token }) => { input.value = token || ""; });
document.getElementById("save").onclick = async () => {
  await api.storage.local.set({ token: input.value.trim() });
  document.getElementById("status").textContent = "Saved.";
};
