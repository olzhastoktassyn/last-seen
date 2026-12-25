// Scores stay on this computer. Every window of the game hears about changes, without a network.
import { cleanName, rank } from "./logic.js";

const KEY = "last-seen-scores";
const LIMIT = 500;
const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel(KEY) : null;
let memory = [];

function dayOf(time) {
  return new Date(time).toDateString();
}

export const Store = {
  all() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(saved)) memory = saved.filter((entry) => entry.name);
    } catch {
      // Without storage, scores last until the window closes.
    }
    return rank(memory);
  },

  today() {
    const day = dayOf(Date.now());
    return this.all().filter((entry) => dayOf(entry.at) === day);
  },

  write(entries) {
    memory = rank(entries).slice(0, LIMIT);
    try {
      localStorage.setItem(KEY, JSON.stringify(memory));
    } catch {
      // Keep the scores in memory.
    }
    channel?.postMessage("changed");
  },

  add(name, score) {
    const entry = { name: cleanName(name), score, at: Date.now() };
    this.write([...this.all(), entry]);
    return entry;
  },

  remove(entry) {
    const entries = this.all();
    const index = entries.findIndex((e) => e.at === entry.at && e.score === entry.score);
    if (index !== -1) entries.splice(index, 1);
    this.write(entries);
  },

  clear() {
    this.write([]);
  },

  onChange(callback) {
    channel?.addEventListener("message", callback);
    addEventListener("storage", (event) => {
      if (event.key === KEY) callback();
    });
  },
};
