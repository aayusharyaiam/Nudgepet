"use strict";

const $ = (id) => document.getElementById(id);
const status = (text) => { $("status").textContent = text; };

function renderAgents(agents) {
  $("agents").replaceChildren(...agents.map(({ id, name, connected }) => {
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("b");
    label.textContent = name;
    const button = document.createElement("button");
    button.textContent = connected ? "Connected" : "Connect";
    button.disabled = connected;
    button.onclick = () => run("connect", id, `${name} connected. Restart it so it picks up the hook.`);
    row.append(label, button);
    return row;
  }));
}

function render({ config, installed, profile, agents }) {
  renderAgents(agents);
  $("petName").value = config.petName;
  $("speak").checked = config.speak;
  $("watchNotifications").checked = config.watchNotifications;
  $("guessStalls").checked = config.guessStalls;
  $("idleMinutes").value = config.idleMinutes;
  for (const id of ["female", "male"]) {
    $(id).textContent = config.voice === id && installed[id] ? "In use" : "";
  }
  $("removeProfile").hidden = !profile;
  $("profileView").hidden = !profile;
  if (profile) {
    $("profileView").textContent = [
      `Calls you: ${profile.callMe || "(not set)"}`,
      `Roast level: ${profile.level}`,
      `Your own lines (${profile.lines.length}):`,
      ...profile.lines,
    ].join("\n");
  }
}

async function run(action, payload, done = "") {
  try {
    render(await window.petAPI.invoke(action, payload));
    status(done);
  } catch (error) {
    status(error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ""));
  }
}

$("saveName").onclick = () => run("save", { petName: $("petName").value }, "Saved.");
$("speak").onchange = () => run("save", { speak: $("speak").checked });
$("idleMinutes").onchange = () => run("save", { idleMinutes: Number($("idleMinutes").value) }, "Saved.");
for (const id of ["watchNotifications", "guessStalls"]) {
  $(id).onchange = () => run("save", { [id]: $(id).checked });
}
$("copyToken").onclick = () => run("copyToken", undefined, "Pairing code copied. Paste it into the extension.");
$("copyPrompt").onclick = () => run("copyPrompt", undefined, "Prompt copied. Paste it into your AI agent.");
$("removeProfile").onclick = () => run("profile", null, "Profile removed.");
$("test").onclick = () => run("test");

$("profile").onchange = async () => {
  const [file] = $("profile").files;
  if (file) await run("profile", await file.text(), "Profile added.");
  $("profile").value = "";
};

for (const button of document.querySelectorAll("[data-pet]")) {
  button.onclick = () => run("pet", button.dataset.pet, "Your pet has a new look.");
}

for (const button of document.querySelectorAll("[data-preview]")) {
  button.onclick = () => new Audio(`../../assets/companion/preview-${button.dataset.preview}.wav`).play();
}

for (const button of document.querySelectorAll("[data-voice]")) {
  button.onclick = async () => {
    $("progress").hidden = false;
    status("Downloading the voice...");
    await run("voice", button.dataset.voice, "Voice ready.");
    $("progress").hidden = true;
  };
}

window.petAPI.onProgress((percent) => { $("progress").value = percent; });

run("state");
