"use strict";

// Cursor sends no permission signal. A tool that started and has not finished
// for a while is the best available hint that it is waiting for the user.
const GUESSED = { "cursor-agent": "Cursor" };

function createStallGuess({ onStall, onClear, delayMs = 60000 }) {
  const timers = new Map();
  const stalled = new Set();

  function event(sessionId, name, agentId) {
    if (!Object.hasOwn(GUESSED, agentId)) return;
    const key = `${agentId}|${sessionId}`;
    clearTimeout(timers.get(key));
    timers.delete(key);
    if (stalled.delete(key)) onClear(key);
    if (name !== "PreToolUse") return;
    timers.set(key, setTimeout(() => {
      timers.delete(key);
      stalled.add(key);
      onStall(key, GUESSED[agentId]);
    }, delayMs));
  }

  function stop() {
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    stalled.clear();
  }

  return { event, stop };
}

module.exports = { createStallGuess };
