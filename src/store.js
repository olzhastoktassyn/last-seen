// Scores stay on this computer. Every window of the game hears about changes, without a network.
//
// Each score has its own storage key. Browsers copy localStorage between windows with a delay,
// so a shared list could be overwritten by a window that still sees an old copy.
import { cleanName, rank } from "./logic.js";

const PREFIX = "last-seen-score:";
const LIMIT = 20000;
const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel("last-seen-scores") : null;
// Used only when storage is blocked. Scores then last until the window closes.
const memory = new Map();

const fallback = {
  keys: () => [...memory.keys()],
  get: (key) => memory.get(key),
  set: (key, text) => memory.set(key, text),
  drop: (key) => memory.delete(key),
};

const saved = {
  keys: () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((key) => key?.startsWith(PREFIX)),
  get: (key) => localStorage.getItem(key),
  set: (key, text) => localStorage.setItem(key, text),
  drop: (key) => localStorage.removeItem(key),
};

function attempt(operation, otherwise) {
  try {
    return operation();
  } catch {
    return otherwise;
  }
}

function read(place, key) {
  const entry = attempt(() => JSON.parse(place.get(key)), null);
  return entry?.name && Number.isFinite(entry.score) && Number.isFinite(entry.at) ? { ...entry, id: key } : null;
}

function readAll() {
  return [saved, fallback].flatMap((place) => attempt(() => place.keys(), []).map((key) => read(place, key)).filter(Boolean));
}

function drop(id) {
  attempt(() => saved.drop(id));
  fallback.drop(id);
}

function dayOf(time) {
  return new Date(time).toDateString();
}

export const Store = {
  all() {
    return rank(readAll());
  },

  today() {
    const day = dayOf(Date.now());
    return this.all().filter((entry) => dayOf(entry.at) === day);
  },

  add(name, score, at = Date.now()) {
    const entry = { name: cleanName(name), score, at };
    const id = `${PREFIX}${at}-${Math.random().toString(36).slice(2, 12)}`;
    const text = JSON.stringify(entry);
    const isSaved = attempt(() => { saved.set(id, text); return true; }, false);
    if (!isSaved) fallback.set(id, text);
    this.trim();
    channel?.postMessage("changed");
    return { ...entry, id };
  },

  /** When the list is full, the oldest games go, so a new score is never dropped. */
  trim(limit = LIMIT) {
    if (attempt(() => saved.keys().length, 0) + memory.size <= limit) return;
    readAll().sort((a, b) => b.at - a.at).slice(limit).forEach((entry) => drop(entry.id));
  },

  remove(entry) {
    drop(entry.id);
    channel?.postMessage("changed");
  },

  clear() {
    readAll().forEach((entry) => drop(entry.id));
    channel?.postMessage("changed");
  },

  onChange(callback) {
    channel?.addEventListener("message", callback);
    addEventListener("storage", (event) => {
      if (event.key === null || event.key.startsWith(PREFIX)) callback();
    });
  },
};
