// The scoreboard window for a second monitor.
import { Store } from "./store.js";
import { boothStats } from "./logic.js";

const $ = (id) => document.getElementById(id);
let mode = "today";
let armed = 0;

function draw() {
  const today = Store.today();
  const entries = (mode === "today" ? today : Store.all()).slice(0, 10);
  const rows = entries.map((entry) => {
    const row = document.createElement("li");
    const name = document.createElement("span");
    const score = document.createElement("strong");
    name.textContent = entry.name;
    score.textContent = entry.score;
    // For booth staff: names are free text, so one entry can be taken down.
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${entry.name}, ${entry.score}`);
    remove.addEventListener("click", async () => {
      await Store.remove(entry);
      draw();
    });
    row.append(name, score, remove);
    return row;
  });
  $("scores").replaceChildren(...rows);
  $("empty").hidden = rows.length > 0;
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

$("clear").addEventListener("click", () => {
  if (!armed) {
    $("clear").textContent = "Click again to clear all scores";
    armed = setTimeout(() => { armed = 0; $("clear").textContent = "Clear scores"; }, 4000);
    return;
  }
  clearTimeout(armed);
  armed = 0;
  $("clear").textContent = "Clear scores";
  Store.clear().then(draw);
});

Store.onChange(draw);
setInterval(draw, 60000);
draw();
