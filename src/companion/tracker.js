"use strict";

// Keeps its own record of agent requests, so one that is answered or times out
// while the user is away can still be reported when they come back.
function createTracker({ now = Date.now } = {}) {
  const records = new Map();

  function add(key, { app }) {
    if (records.has(key)) return;
    records.set(key, { app, askedAt: now(), endedAt: null });
  }

  function resolve(key) {
    const record = records.get(key);
    if (record && record.endedAt === null) record.endedAt = now();
  }

  // awaySince is the time of the user's last input before they went idle.
  function returned(awaySince) {
    const report = { waiting: [], missed: [] };
    for (const [key, record] of records) {
      const waitedMs = (record.endedAt === null ? now() : record.endedAt) - record.askedAt;
      const item = { app: record.app, waitedMs };
      if (record.endedAt === null) report.waiting.push(item);
      else {
        if (record.endedAt > awaySince) report.missed.push(item);
        records.delete(key);
      }
    }
    const longestFirst = (a, b) => b.waitedMs - a.waitedMs;
    report.waiting.sort(longestFirst);
    report.missed.sort(longestFirst);
    return report;
  }

  // Mirrors the app's list of open requests: new ones are added, gone ones end.
  function sync(entries, describe) {
    const open = new Set(entries);
    const added = [];
    for (const entry of open) {
      if (records.has(entry)) continue;
      add(entry, describe(entry));
      added.push(entry);
    }
    for (const key of records.keys()) {
      if (!open.has(key)) resolve(key);
    }
    return added;
  }

  function isOpen(key) {
    return records.get(key)?.endedAt === null;
  }

  return { add, resolve, sync, isOpen, returned, size: () => records.size };
}

module.exports = { createTracker };
