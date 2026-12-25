// Runs the loop: title, rounds, result, name entry, and back to the title for the next player.
import { ROUNDS, cleanName, placeTargets, positionAt, scoreRound, skillReport } from "./logic.js";
import { MAPS } from "./maps.js";
import { Renderer } from "./render.js";
import { Sound } from "./audio.js";
import { Store } from "./store.js";

const INTRO = 700;
const FIRST_INTRO = 1600;
const REVEAL = 1500;
const FADE = 140;
const END_IDLE = 25000;
const $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    this.view = new Renderer($("board"));
    this.toTitle();
    $("start").addEventListener("click", () => this.start());
    $("again").addEventListener("click", () => this.start());
    $("done").addEventListener("click", () => this.toTitle());
    $("entry").addEventListener("submit", (event) => {
      event.preventDefault();
      this.save();
    });
    $("name").addEventListener("input", () => { $("save").disabled = !cleanName($("name").value); });
    $("sound").addEventListener("click", () => {
      const muted = Sound.toggle();
      $("sound").textContent = muted ? "Sound off" : "Sound on";
      $("sound").setAttribute("aria-pressed", String(!muted));
    });
    $("fullscreen").hidden = !document.fullscreenEnabled;
    $("fullscreen").addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    });
    $("board").addEventListener("pointerdown", (event) => this.press(event));
    for (const type of ["pointerdown", "keydown", "input"]) {
      addEventListener(type, () => { this.lastTouch = performance.now(); });
    }
    addEventListener("contextmenu", (event) => event.preventDefault());
    Store.onChange(() => this.showBest());
    requestAnimationFrame((now) => this.frame(now));
  }

  show(screen) {
    for (const id of ["title", "hud", "end"]) $(id).hidden = id !== screen;
  }

  toTitle() {
    this.phase = "title";
    this.demoAt = 0;
    this.show("title");
    this.showBest();
  }

  showBest() {
    const best = Store.today()[0];
    $("best").textContent = best ? `Today's best: ${best.name}, ${best.score}` : "No scores yet today. Set the first one.";
  }

  start() {
    Sound.unlock();
    this.score = 0;
    this.found = 0;
    this.total = 0;
    this.idleRounds = 0;
    this.played = [];
    this.firstMap = Math.floor(Math.random() * MAPS.length);
    this.show("hud");
    this.beginRound(0);
  }

  beginRound(index) {
    this.index = index;
    this.round = ROUNDS[index];
    this.map = MAPS[(this.firstMap + index) % MAPS.length];
    this.targets = placeTargets({ rooms: this.map.spawnRooms }, this.round);
    this.marks = [];
    this.outcome = null;
    $("round").textContent = `Round ${index + 1} of ${ROUNDS.length}`;
    $("score").textContent = this.score;
    this.enter("intro");
  }

  enter(phase) {
    this.phase = phase;
    this.since = performance.now();
    const count = this.round.hostiles;
    const say = {
      intro: `Watch for ${count} orange diamonds`,
      show: this.round.moving ? "They are moving" : this.round.allies ? "Ignore the blue circles" : "Remember where",
      mark: this.round.moving ? `Click where you last saw all ${count}` : `Click where all ${count} were`,
    };
    if (say[phase]) $("say").textContent = say[phase];
    if (phase === "show") Sound.play("lights");
    if (phase === "mark") Sound.play("dark");
  }

  press(event) {
    if (this.phase !== "mark" || event.button > 0) return;
    this.marks.push(this.view.toBoard(event));
    Sound.play("mark");
    if (this.marks.length === this.round.hostiles) this.reveal();
  }

  reveal() {
    const timeLeft = this.round.mark - (performance.now() - this.since);
    const outcome = scoreRound(this.marks, this.targets, timeLeft);
    this.outcome = outcome;
    this.played.push({ round: this.round, outcome });
    this.score += outcome.points;
    this.found += outcome.found;
    this.total += outcome.total;
    this.idleRounds = this.marks.length ? 0 : this.idleRounds + 1;
    $("score").textContent = this.score;
    $("timer").style.transform = "scaleX(0)";
    const speed = outcome.speed ? `, speed bonus ${outcome.speed}` : "";
    $("say").textContent = `${outcome.found} of ${outcome.total} found: +${outcome.points}${speed ? speed + " included" : ""}`;
    const perfect = outcome.results.some((r) => r.verdict === "perfect");
    Sound.play(outcome.clean ? (perfect ? "perfect" : "hit") : "miss");
    this.enter("reveal");
  }

  finish() {
    this.phase = "end";
    this.lastTouch = performance.now();
    this.saved = false;
    const place = Store.today().filter((entry) => entry.score >= this.score).length + 1;
    $("final").textContent = this.score;
    const report = skillReport(this.played);
    $("found").textContent = `Place ${place} today`;
    $("stat-found").textContent = `${this.found}/${this.total}`;
    $("stat-span").textContent = report.span;
    $("stat-accuracy").textContent = `${report.accuracy}%`;
    $("tip").textContent = report.tip;
    $("entry").hidden = this.score === 0;
    $("saved").hidden = true;
    $("name").value = "";
    $("save").disabled = true;
    this.show("end");
    if (this.score > 0) $("name").focus();
    Sound.play("end");
  }

  async save() {
    const name = cleanName($("name").value);
    if (this.saved || !name) return;
    this.saved = true;
    const entry = await Store.add(name, this.score);
    const place = Store.today().findIndex((e) => e.at === entry.at && e.name === entry.name) + 1;
    $("entry").hidden = true;
    $("saved").hidden = false;
    $("saved").textContent = `Saved as ${entry.name}, place ${place} today.`;
  }

  frame(now) {
    this.step(now);
    requestAnimationFrame((next) => this.frame(next));
  }

  step(now) {
    if (this.phase === "title") return this.drawDemo(now);
    if (this.phase === "end") {
      if (now - this.lastTouch > END_IDLE) this.toTitle();
      return this.draw(1);
    }
    const passed = now - this.since;
    if (this.phase === "intro") {
      this.draw(1);
      if (passed >= (this.index === 0 ? FIRST_INTRO : INTRO)) this.enter("show");
    } else if (this.phase === "show") {
      const progress = Math.min(1, passed / this.round.show);
      this.draw(1, this.targets.map((target) => positionAt(target, progress)));
      if (passed >= this.round.show) this.enter("mark");
    } else if (this.phase === "mark") {
      const fade = Math.min(1, passed / FADE);
      this.draw(1 - fade, [], this.round.blackout ? 1 - fade : 1);
      this.marks.forEach((mark, i) => this.view.mark(mark, i + 1));
      $("timer").style.transform = `scaleX(${Math.max(0, 1 - passed / this.round.mark)})`;
      if (passed >= this.round.mark) this.reveal();
    } else if (this.phase === "reveal") {
      this.drawReveal(Math.min(1, passed / FADE));
      if (passed >= REVEAL) this.next();
    }
  }

  next() {
    // Two rounds without a click: the player has walked away.
    if (this.idleRounds >= 2) this.toTitle();
    else if (this.index + 1 < ROUNDS.length) this.beginRound(this.index + 1);
    else this.finish();
  }

  draw(light, targets = [], walls = 1) {
    this.view.begin(this.map, light, walls);
    targets.forEach((target) => this.view.target(target));
  }

  drawReveal(light) {
    this.draw(light);
    const paired = new Set(this.outcome.results.map((r) => r.target));
    for (const target of this.targets) {
      this.view.target(target, light);
      if (target.kind === "hostile" && !paired.has(target)) this.view.missed(target);
    }
    this.outcome.results.forEach((result) => this.view.result(result));
  }

  /** Behind the title, show the idea: lights on, lights off. */
  drawDemo(now) {
    if (now >= this.demoAt) {
      this.demoAt = now + 5200;
      this.map = MAPS[Math.floor(Math.random() * MAPS.length)];
      this.targets = placeTargets({ rooms: this.map.spawnRooms }, ROUNDS[4]);
    }
    const passed = 5200 - (this.demoAt - now);
    const light = passed < 2600 ? 1 : 1 - Math.min(1, (passed - 2600) / 500);
    this.view.begin(this.map, light);
    if (passed < 2600) this.targets.forEach((target) => this.view.target(target));
  }
}

const game = new Game();
// Tests drive the game through this handle.
globalThis.lastSeen = game;

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
