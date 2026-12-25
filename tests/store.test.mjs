import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

class MemoryStorage {
  values = new Map();

  getItem(key) {
    const value = this.values.get(key) ?? null;
    this.onGetItem?.();
    return value;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  clear() {
    this.values.clear();
  }
}

const hasBroadcastChannel = "BroadcastChannel" in globalThis;
const originalBroadcastChannel = globalThis.BroadcastChannel;
delete globalThis.BroadcastChannel;
const { Store } = await import("../src/store.js");
if (hasBroadcastChannel) globalThis.BroadcastChannel = originalBroadcastChannel;

let storage;

beforeEach(async () => {
  storage = new MemoryStorage();
  globalThis.localStorage = storage;
  await Store.clear();
  storage.clear();
});

test("saving an entry persists it and returns it", async () => {
  const saved = await Store.add(" Alice ", 125);

  assert.deepEqual(saved, { name: "Alice", score: 125, at: saved.at });
  assert.deepEqual(Store.all(), [saved]);
  assert.deepEqual(JSON.parse(storage.getItem("last-seen-scores")), [saved]);
});

test("simultaneous saves preserve both entries when Web Locks are available", async () => {
  let tail = Promise.resolve();
  const requested = [];
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      locks: {
        request(name, callback) {
          requested.push(name);
          const result = tail.then(callback);
          tail = result.catch(() => {});
          return result;
        },
      },
    },
  });

  try {
    storage.setItem("last-seen-scores", JSON.stringify([{ name: "Prior", score: 5, at: 1 }]));
    let second;
    storage.onGetItem = () => {
      storage.onGetItem = null;
      second = Store.add("Other", 20);
    };

    const first = Store.add("First", 10);
    await first;
    await second;

    assert.deepEqual(Store.all().map((entry) => entry.name).sort(), ["First", "Other", "Prior"]);
    assert.deepEqual(requested, ["last-seen-scores", "last-seen-scores"]);
  } finally {
    if (navigatorDescriptor) Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
    else delete globalThis.navigator;
  }
});

test("entries are ranked by score, then by earlier timestamp", async () => {
  const entries = [
    { name: "Later", score: 50, at: 20 },
    { name: "Top", score: 100, at: 30 },
    { name: "Earlier", score: 50, at: 10 },
  ];

  await Store.write(entries);

  assert.deepEqual(Store.all(), [entries[1], entries[2], entries[0]]);
});

test("removing one entry preserves another with the same score and timestamp", async () => {
  const selected = { name: "Selected", score: 50, at: 10 };
  const duplicate = { name: "Keep", score: 50, at: 10 };
  const other = { name: "Other", score: 20, at: 20 };
  await Store.write([selected, duplicate, other]);

  await Store.remove(selected);

  assert.deepEqual(Store.all(), [duplicate, other]);
});

test("clearing removes all saved entries", async () => {
  await Store.write([
    { name: "One", score: 10, at: 1 },
    { name: "Two", score: 20, at: 2 },
  ]);

  await Store.clear();

  assert.deepEqual(Store.all(), []);
  assert.deepEqual(JSON.parse(storage.getItem("last-seen-scores")), []);
});

test("broken JSON in storage does not break reading scores", () => {
  storage.setItem("last-seen-scores", "not JSON");

  assert.deepEqual(Store.all(), []);
});

test("scores remain available in memory when storage throws", async () => {
  globalThis.localStorage = {
    getItem() { throw new Error("storage unavailable"); },
    setItem() { throw new Error("storage unavailable"); },
  };

  const saved = await Store.add("Offline", 75);

  assert.deepEqual(Store.all(), [saved]);
});

test("removing a row picks it by name when time and score match", async () => {
  const first = { name: "First", score: 50, at: 10 };
  const second = { name: "Second", score: 50, at: 10 };
  await Store.write([first, second]);

  await Store.remove(second);

  assert.deepEqual(Store.all(), [first]);
});

test("a full list drops the oldest game, never a new low score", async () => {
  await Store.write(Array.from({ length: 20000 }, (_, at) => ({ name: "Old", score: 5000, at })));

  const saved = await Store.add("New", 1);

  assert.equal(Store.all().length, 20000);
  assert.deepEqual(Store.all().at(-1), saved);
  assert.ok(Store.all().every((entry) => entry.at !== 0));
});
