const API = "https://br-misty-sun-bib5kxfv-reports.compute.c-5.ap-southeast-1.aws.neon.tech/";
const form = document.getElementById("report");
const status = document.getElementById("status");
const button = form.querySelector("button");
const say = (text, ok) => { status.textContent = text; status.className = ok ? "ok" : "bad"; };

form.onsubmit = async (event) => {
  event.preventDefault();
  const files = [...form.elements.images.files];
  if (files.length > 3) return say("Attach at most 3 images.");
  if (files.some((file) => file.size > 3 * 1024 * 1024)) return say("Each image must be under 3 MB.");
  button.disabled = true;
  say("Sending...", true);
  try {
    const response = await fetch(API, { method: "POST", body: new FormData(form) });
    const result = await response.json();
    if (!response.ok) say(result.error || "The report could not be sent.");
    else {
      form.reset();
      say(`Sent. Thank you. Your reference is ${result.id.slice(0, 8)}.`, true);
    }
  } catch {
    say("Could not reach the server. Please try again, or open an issue on GitHub.");
  }
  button.disabled = false;
};
