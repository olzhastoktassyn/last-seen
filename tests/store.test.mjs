import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

class MemoryStorage {
  values = new Map();
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

// A BroadcastChannel would keep the test process open.
delete globalThis.BroadcastChannel;
const { Store } = await import("../src/store.js");
const names = () => Store.all().map((entry) => entry.name);

beforeEach(() => {
  Store.clear();
  globalThis.localStorage = new MemoryStorage();
});

test("a saved score can be read back", () => {
  const entry = Store.add(" Alice ", 125);
  assert.equal(entry.name, "Alice");
  assert.deepEqual(Store.all(), [entry]);
  assert.deepEqual(Store.today(), [entry]);
});

test("scores are ranked, and the earlier one wins a tie", () => {
  Store.add("Late", 50, 20);
  Store.add("Top", 100, 30);
  Store.add("Early", 50, 10);
  assert.deepEqual(names(), ["Top", "Early", "Late"]);
});

test("removing one entry keeps another with the same name, score and time", () => {
  const first = Store.add("Same", 50, 10);
  const second = Store.add("Same", 50, 10);
  Store.remove(first);
  assert.deepEqual(Store.all(), [second]);
});

test("clearing removes the scores and leaves other data alone", () => {
  localStorage.setItem("another-app", "keep");
  Store.add("One", 10);
  Store.clear();
  assert.deepEqual(Store.all(), []);
  assert.equal(localStorage.getItem("another-app"), "keep");
});

test("a broken record is skipped and the rest still load", () => {
  Store.add("Good", 10);
  localStorage.setItem("last-seen-score:bad", "not JSON");
  localStorage.setItem("last-seen-score:odd", "null");
  assert.deepEqual(names(), ["Good"]);
});

test("scores stay in memory when storage throws", () => {
  globalThis.localStorage = {
    get length() { throw new Error("storage unavailable"); },
    setItem() { throw new Error("storage unavailable"); },
  };
  const entry = Store.add("Off", 75);
  assert.deepEqual(Store.all(), [entry]);
  Store.remove(entry);
  assert.deepEqual(Store.all(), []);
});

test("a full list drops the oldest game, never a new low score", () => {
  for (let at = 1; at <= 5; at++) Store.add("Old", 5000, at);
  const fresh = Store.add("New", 1, 6);
  Store.trim(5);
  assert.equal(Store.all().length, 5);
  assert.deepEqual(Store.all().at(-1), fresh);
  assert.ok(Store.all().every((entry) => entry.at !== 1));
});
