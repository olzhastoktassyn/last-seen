// The scoreboard window for a second monitor.
import { Store } from "./store.js";
import { Live } from "./live.js";
import { boothStats, toCsv } from "./logic.js";

const $ = (id) => document.getElementById(id);
let mode = "today";
let armed = 0;

function draw() {
  const today = Store.today();
  const selected = mode === "today" ? today : Store.all();
  const entries = selected.slice(0, 10);
  const rows = entries.map((entry) => {
    const row = document.createElement("li");
    // A score saved a moment ago flashes, so the crowd sees it land.
    if (Date.now() - entry.at < 15000) row.className = "fresh";
    const name = document.createElement("span");
    const score = document.createElement("strong");
    name.textContent = entry.name;
    score.textContent = entry.score;
    // For booth staff: names are free text, so one entry can be taken down.
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${entry.name}, ${entry.score}`);
    remove.addEventListener("click", () => {
      Store.remove(entry);
      draw();
    });
    row.append(name, score, remove);
    return row;
  });
  $("scores").replaceChildren(...rows);
  $("empty").hidden = rows.length > 0;
  $("download").hidden = selected.length === 0;
  const stats = boothStats(today);
  $("stats").hidden = today.length === 0;
  if (today.length) {
    const hour = stats.busiestHour;
    const hourLabel = `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
    const gamesLabel = stats.games === 1 ? "game" : "games";
    $("stats").textContent = `Today: ${stats.games} ${gamesLabel} · Avg: ${Math.round(stats.averageScore)} · Busiest hour: ${hourLabel}`;
  }
  $("heading").textContent = mode === "today" ? "Best today" : "Best of all time";
  $("switch").textContent = mode === "today" ? "Show all time" : "Show today";
}

$("switch").addEventListener("click", () => {
  mode = mode === "today" ? "all" : "today";
  draw();
});

function localDate(date) {
  const part = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

$("download").addEventListener("click", () => {
  const entries = mode === "today" ? Store.today() : Store.all();
  if (!entries.length) return;
  // Excel reads a CSV as UTF-8 only when it starts with this mark. Without it, names that are not Latin break.
  const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(entries)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `last-seen-${localDate(new Date())}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("clear").addEventListener("click", () => {
  if (!armed) {
    $("clear").textContent = "Click again to clear all scores";
    armed = setTimeout(() => { armed = 0; $("clear").textContent = "Clear scores"; }, 4000);
    return;
  }
  clearTimeout(armed);
  armed = 0;
  $("clear").textContent = "Clear scores";
  Store.clear();
  draw();
});

// Show what the player at the game screen is doing right now.
let quiet = 0;
Live.onState((state) => {
  const text = {
    playing: `Now playing: round ${state.round} of ${state.rounds}, ${state.score} points`,
    finished: `Just finished: ${state.score} points, ${state.rank}`,
  }[state.phase];
  clearTimeout(quiet);
  $("live").hidden = !text;
  $("live").textContent = text ?? "";
  // If the game window closes, the line goes away by itself.
  if (text) quiet = setTimeout(() => { $("live").hidden = true; }, 30000);
});

Store.onChange(draw);
setInterval(draw, 60000);
draw();
