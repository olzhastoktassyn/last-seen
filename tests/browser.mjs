// Plays the real game in Chrome: a full game, saving, the second window, resets and offline start.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";

const ROOT = new URL("..", import.meta.url).pathname;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = createServer(async (request, response) => {
  const path = normalize(new URL(request.url, "http://localhost").pathname);
  try {
    const file = join(ROOT, path === "/" ? "index.html" : path);
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "text/plain" }).end(await readFile(file));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, done));
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const errors = [];
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(String(error)));
await page.goto(url);
const board = await context.newPage();
await board.goto(`${url}board.html`);
await page.bringToFront();

await page.click("#start");
await board.waitForFunction(() => document.querySelector("#live").textContent.startsWith("Now playing: round 1 of 8"));
console.log("ok  the scoreboard shows the game in progress");
await page.waitForFunction(() => lastSeen.phase === "mark" && lastSeen.index === 0);
await board.reload();
await board.waitForFunction(() => document.querySelector("#live").textContent.startsWith("Now playing: round 1 of 8"), null, { timeout: 1500 });
const secondBoard = await context.newPage();
await secondBoard.goto(`${url}board.html`);
await secondBoard.waitForFunction(() => document.querySelector("#live").textContent.startsWith("Now playing: round 1 of 8"), null, { timeout: 1500 });
assert.equal(await secondBoard.textContent("#live"), await board.textContent("#live"));
await secondBoard.close();
console.log("ok  reloaded and additional scoreboards get the current game state");
for (let round = 0; round < 8; round++) {
  await page.waitForFunction((r) => lastSeen.phase === "mark" && lastSeen.index === r, round, { timeout: 10000 });
  const spots = await page.evaluate(() => lastSeen.targets.filter((t) => t.kind === "hostile").map((t) => {
    const { scale, left, top, ratio } = lastSeen.view;
    return [(t.x * scale + left) / ratio, (t.y * scale + top) / ratio];
  }));
  for (const [x, y] of spots) await page.mouse.click(x, y);
}
await page.waitForFunction(() => lastSeen.phase === "end");
assert.equal(await page.textContent("#stat-found"), "30/30");
assert.equal(await page.textContent("#stat-span"), "6");
assert.equal(await page.evaluate(() => lastSeen.streak), 8);
await page.waitForFunction(() => document.querySelector("#final").textContent === String(lastSeen.score));
assert.match(await page.textContent("#rank"), /^(Eagle eye|Cloud nine)$/);
assert.match(await board.textContent("#live"), /^Just finished: \d+ points, (Eagle eye|Cloud nine)$/);
console.log("ok  a full game, every target found, with a streak and a rank");

assert.ok(await page.isDisabled("#save"));
const nameInput = page.locator("#name");
await nameInput.fill("👨‍👩‍👧‍👦🇰🇿🌟☀️🐈🎈");
assert.equal(await page.inputValue("#name"), "👨‍👩‍👧‍👦🇰🇿🌟☀️🐈");
await nameInput.evaluate((input) => {
  input.value = "👨‍👩‍👧‍👦🇰🇿🌟☀️🐈🎈";
  input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
});
assert.equal(await page.inputValue("#name"), "👨‍👩‍👧‍👦🇰🇿🌟☀️🐈🎈");
await nameInput.dispatchEvent("compositionend");
assert.equal(await page.inputValue("#name"), "👨‍👩‍👧‍👦🇰🇿🌟☀️🐈");
await nameInput.fill("");
await page.keyboard.type("Әсемгүл");
assert.equal(await page.inputValue("#name"), "Әсемг");
await page.keyboard.press("Enter");
await board.waitForFunction(() => document.querySelector("#scores li")?.textContent.includes("Әсемг"));
assert.ok(await board.isVisible("#stats"));
assert.match(await board.textContent("#stats"), /^Today: 1 game · Avg: \d+ · Busiest hour: \d{1,2} (AM|PM)$/);
console.log("ok  a five-letter name reaches the second window");

await board.hover("#scores li");
await board.click("#scores button");
await board.waitForFunction(() => document.querySelector("#empty").hidden === false);
assert.ok(await board.isVisible("#empty"));
assert.ok(await board.locator("#stats").isHidden());
console.log("ok  staff can remove an entry");

await page.click("#done");
assert.ok(await page.isVisible("#start"));
await page.click("#start");
await page.waitForFunction(() => lastSeen.phase === "title", null, { timeout: 30000 });
console.log("ok  the game resets when the player walks away");

await board.evaluate(() => import("/src/store.js").then(({ Store }) => Store.add("Top", 1234)));
await page.waitForFunction(() => document.querySelector("#top li")?.textContent === "Top1234");
assert.ok(await page.isVisible("#top"));
console.log("ok  the title shows today's best scores");

const filenameDate = await board.evaluate(() => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
});
await board.evaluate(() => import("/src/store.js").then(({ Store }) => {
  Store.clear();
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  for (let i = 0; i < 12; i++) Store.add(`E${String(i).padStart(4, "0")}`, 1000 - i, today.getTime() + i * 1000);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  Store.add("Yesterday", 99999, yesterday.getTime());
  Store.add("Әсем", 5, today.getTime());
}));
await board.reload();
await board.waitForFunction(() => document.querySelectorAll("#scores li").length === 10);
assert.ok(await board.isVisible("#download"));
const downloadBox = await board.locator("#download").boundingBox();
assert.ok(downloadBox.width >= 44 && downloadBox.height >= 44);
const todayDownloadEvent = board.waitForEvent("download");
await board.click("#download");
const todayDownload = await todayDownloadEvent;
assert.equal(todayDownload.suggestedFilename(), `last-seen-${filenameDate}.csv`);
const todayFile = await readFile(await todayDownload.path());
assert.deepEqual([...todayFile.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
const todayCsv = todayFile.subarray(3).toString("utf8");
const todayLines = todayCsv.split("\n");
assert.equal(todayLines.length, 14);
assert.equal(todayLines[0], "place,name,score,date,time");
assert.match(todayLines[1], /^1,"E0000",1000,/);
assert.match(todayLines.at(-2), /^12,"E0011",989,/);
assert.match(todayLines.at(-1), /^13,"Әсем",5,/);
assert.ok(!todayCsv.includes("Yesterday"));

await board.click("#switch");
assert.equal(await board.textContent("#heading"), "Best of all time");
const allTimeDownloadEvent = board.waitForEvent("download");
await board.click("#download");
const allTimeDownload = await allTimeDownloadEvent;
const allTimeCsv = await readFile(await allTimeDownload.path(), "utf8");
assert.equal(allTimeCsv.split("\n").length, 15);
assert.match(allTimeCsv.split("\n")[1], /^1,"Yeste",99999,/);
await board.evaluate(() => import("/src/store.js").then(({ Store }) => Store.clear()));
await board.reload();
assert.ok(await board.locator("#download").isHidden());
console.log("ok  downloads the selected scores as a file that Excel can read");

const clean = await page.evaluate(() => {
  let count = 0;
  for (let i = 0; i < 200; i++) {
    lastSeen.start();
    for (let round = 0; round < 8; round++) {
      lastSeen.enter("mark");
      lastSeen.marks = lastSeen.targets.filter((t) => t.kind === "hostile").map(({ x, y }) => ({ x, y }));
      lastSeen.reveal();
      lastSeen.next();
    }
    if (lastSeen.phase === "end" && lastSeen.found === 30 && lastSeen.played.length === 8) count += 1;
    lastSeen.toTitle();
  }
  return count;
});
assert.equal(clean, 200);
console.log("ok  200 games in a row start clean");

await page.click("#start");
await page.waitForFunction(() => lastSeen.phase === "show", null, { timeout: 5000 });
await page.evaluate(() => lastSeen.toTitle());
console.log("ok  the screen keeps drawing after a long stall");

const windows = [page];
while (windows.length < 4) {
  const extra = await context.newPage();
  await extra.goto(url);
  windows.push(extra);
}
const before = await page.evaluate(() => import("/src/store.js").then(({ Store }) => Store.all().length));
await Promise.all(windows.map((window, index) => window.evaluate((name) => import("/src/store.js").then(({ Store }) => {
  for (let score = 0; score < 25; score++) Store.add(name, score);
}), `W${index}`)));
for (const window of windows) {
  await window.waitForFunction((total) => import("/src/store.js").then(({ Store }) => Store.all().length === total), before + 100);
}
for (const extra of windows.slice(1)) await extra.close();
console.log("ok  four windows save at once and keep every score");

await context.setOffline(true);
await page.reload();
assert.ok(await page.isVisible("#start"));
console.log("ok  opens without a network");

assert.deepEqual(errors, []);
await browser.close();
server.close();
