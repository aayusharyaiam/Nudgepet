"use strict";

const WAITING = {
  short: [
    "{waited}. {app} has been waiting, very patiently, unlike some people.",
    "Welcome back. {app} asked {waited} ago. No rush, apparently.",
    "{app} wanted a yes or a no {waited} ago. Either would do.",
  ],
  medium: [
    "{waited}, {user}. {app} has started talking to the other apps.",
    "It took you {waited}. {app} could have learned a language.",
    "Look who is back. {app} has been stuck for {waited}.",
  ],
  long: [
    "{waited}, {user}. {app} waited so long it considered a career change.",
    "{app} asked {waited} ago. I told it you were never coming back.",
    "{waited}. Empires have fallen faster than you answer {app}.",
  ],
};

const SPICY = [
  "{waited}? {app} has aged. I have aged. You, somehow, learned nothing.",
  "{waited}. Were you fetching permission from your own manager?",
];

const MISSED = [
  "{app} gave up after {waited}. I would have too.",
  "You missed {app}. It waited {waited}, then stopped believing in you.",
];

const MILD = [
  "Welcome back. {app} has been waiting {waited}.",
  "{app} asked for you {waited} ago.",
];

function formatWaited(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const plural = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (seconds < 60) return plural(seconds, "second");
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return plural(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${plural(hours, "hour")} ${plural(rest, "minute")}` : plural(hours, "hour");
}

function tierFor(ms) {
  if (ms < 5 * 60000) return "short";
  return ms <= 30 * 60000 ? "medium" : "long";
}

function fill(template, vars) {
  const text = template.replace(/\{(pet|user|app|waited)\}/g, (_, key) => vars[key] || "");
  // Tidy the gap left when there is no user name.
  const tidy = text.replace(/,\s*([.?!])/g, "$1").replace(/\s{2,}/g, " ").trim();
  return tidy.charAt(0).toUpperCase() + tidy.slice(1);
}

function createLineBook({ random = Math.random } = {}) {
  const recent = [];

  function pick(pool) {
    const fresh = pool.filter((line) => !recent.includes(line));
    const from = fresh.length ? fresh : pool;
    const line = from[Math.floor(random() * from.length)];
    recent.push(line);
    if (recent.length > 4) recent.shift();
    return line;
  }

  function asked({ app, maybe = false }) {
    return maybe ? `${app} might be waiting on you.` : `${app} needs you.`;
  }

  // report comes from tracker.returned(). Returns null when there is nothing to say.
  function comeback(report, { user = "", pet = "", level = "medium", lines = [] } = {}) {
    const waiting = report.waiting.length > 0;
    const items = waiting ? report.waiting : report.missed;
    if (!items.length) return null;
    const longest = items[0];
    let pool;
    if (!waiting) pool = MISSED;
    else if (level === "mild") pool = MILD;
    else {
      pool = [...WAITING[tierFor(longest.waitedMs)], ...lines];
      if (level === "spicy") pool.push(...SPICY);
    }
    const others = new Set(items.map((item) => item.app));
    others.delete(longest.app);
    const text = fill(pick(pool), { pet, user, app: longest.app, waited: formatWaited(longest.waitedMs) });
    if (!others.size) return text;
    return `${text} Also ${waiting ? "waiting" : "missed"}: ${[...others].join(", ")}.`;
  }

  return { asked, comeback };
}

module.exports = { createLineBook, formatWaited, tierFor };
