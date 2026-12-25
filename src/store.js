// Scores stay on this computer. Every window of the game hears about changes, without a network.
import { cleanName, rank } from "./logic.js";

const KEY = "last-seen-scores";
const LIMIT = 20000;
const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel(KEY) : null;
let memory = [];

function dayOf(time) {
  return new Date(time).toDateString();
}

function withLock(operation) {
  const locks = globalThis.navigator?.locks;
  return typeof locks?.request === "function" ? locks.request(KEY, operation) : Promise.resolve().then(operation);
}

function readEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) memory = saved.filter((entry) => entry.name);
  } catch {
    // Without storage, scores last until the window closes.
  }
  return rank(memory);
}

function writeEntries(entries) {
  // When the list is full, the oldest games go, so a new score is never dropped.
  memory = rank([...entries].sort((a, b) => b.at - a.at).slice(0, LIMIT));
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // Keep the scores in memory.
  }
  channel?.postMessage("changed");
}

export const Store = {
  all() {
    return readEntries();
  },

  today() {
    const day = dayOf(Date.now());
    return this.all().filter((entry) => dayOf(entry.at) === day);
  },

  write(entries) {
    return withLock(() => writeEntries(entries));
  },

  add(name, score) {
    return withLock(() => {
      const entry = { name: cleanName(name), score, at: Date.now() };
      writeEntries([...readEntries(), entry]);
      return entry;
    });
  },

  remove(entry) {
    return withLock(() => {
      const entries = readEntries();
      const index = entries.findIndex((e) => e.at === entry.at && e.score === entry.score && e.name === entry.name);
      if (index !== -1) entries.splice(index, 1);
      writeEntries(entries);
    });
  },

  clear() {
    return withLock(() => writeEntries([]));
  },

  onChange(callback) {
    channel?.addEventListener("message", callback);
    addEventListener("storage", (event) => {
      if (event.key === KEY) callback();
    });
  },
};
