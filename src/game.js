// Runs the loop: title, rounds, result, name entry, and back to the title for the next player.
import { ROUNDS, beats, cleanName, limitName, placeTargets, positionAt, rankFor, scoreRound, skillReport, streakBonus } from "./logic.js";
import { MAPS } from "./maps.js";
import { Renderer } from "./render.js";
import { Sound } from "./audio.js";
import { Store } from "./store.js";
import { Live } from "./live.js";

const INTRO = 900;
const FIRST_INTRO = 1700;
const REVEAL = 1900;
// How long the clouds take to roll in or out.
const ROLL = 340;
const DRIFT = 0.012;
const END_IDLE = 25000;
const COUNT_UP = 900;
// The title screen shows the idea in a loop: watch, clouds, clear.
const DEMO = { watch: 2400, covered: 5200, loop: 6400 };
const $ = (id) => document.getElementById(id);
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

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
    const nameInput = $("name");
    const updateName = (composing = false) => {
      // Write the value back only when it changes, or the caret jumps to the end in some browsers.
      const limited = limitName(nameInput.value);
      if (!composing && limited !== nameInput.value) nameInput.value = limited;
      $("save").disabled = !cleanName(nameInput.value);
    };
    nameInput.addEventListener("input", (event) => updateName(event.isComposing));
    nameInput.addEventListener("compositionend", () => updateName());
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
    Store.onChange(() => this.showTop());
    requestAnimationFrame(() => this.frame());
  }

  show(screen) {
    for (const id of ["title", "hud", "end"]) $(id).hidden = id !== screen;
    $("banner").hidden = true;
  }

  toTitle() {
    this.phase = "title";
    this.demoFrom = performance.now();
    this.demoLap = -1;
    this.show("title");
    this.showTop();
    Live.send({ phase: "idle" });
  }

  /** The title shows today's five best scores, so the next player has something to beat. */
  showTop() {
    const top = Store.today().slice(0, 5);
    $("best").hidden = top.length > 0;
    $("top").hidden = top.length === 0;
    $("top").replaceChildren(...top.map((entry) => {
      const row = document.createElement("li");
      const name = document.createElement("span");
      const score = document.createElement("strong");
      name.textContent = entry.name;
      score.textContent = entry.score;
      row.append(name, score);
      return row;
    }));
  }

  start() {
    Sound.unlock();
    Object.assign(this, { score: 0, found: 0, total: 0, idleRounds: 0, streak: 0, played: [] });
    this.firstMap = Math.floor(Math.random() * MAPS.length);
    $("streak").hidden = true;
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
    $("banner-round").textContent = `Round ${index + 1}`;
    $("banner-note").textContent = this.noteFor(this.round);
    this.tellScoreboard();
    this.enter("intro");
  }

  /** One line about this round for the banner. */
  noteFor(round) {
    const count = plural(round.hostiles, "diamond");
    const news = [round.moving && "they move", round.blackout && "thick cloud"].filter(Boolean);
    if (news.length) return `${count}, ${news.join(", ")}`;
    return round.allies ? `${count}, ignore the blue circles` : count;
  }

  tellScoreboard() {
    Live.send({ phase: "playing", round: this.index + 1, rounds: ROUNDS.length, score: this.score });
  }

  enter(phase) {
    this.phase = phase;
    this.since = performance.now();
    const count = this.round.hostiles;
    const say = {
      intro: `Watch for ${plural(count, "orange diamond")}`,
      show: this.round.moving ? "They are moving" : this.round.allies ? "Ignore the blue circles" : "Remember where",
      mark: `Click where you last saw all ${count}`,
    };
    if (say[phase]) $("say").textContent = say[phase];
    $("banner").hidden = phase !== "intro";
    $("timer").className = phase;
    if (phase === "show") Sound.play("spot");
    if (phase === "mark") Sound.play("clouds");
  }

  press(event) {
    if (this.phase !== "mark" || event.button > 0) return;
    this.marks.push({ ...this.view.toBoard(event), at: performance.now() });
    Sound.play("mark");
    if (this.marks.length === this.round.hostiles) this.reveal();
  }

  reveal() {
    const waited = performance.now() - this.since;
    const outcome = scoreRound(this.marks, this.targets, this.round.mark - waited);
    const flawless = outcome.clean && !outcome.results.some((result) => result.verdict === "ally");
    const bonus = flawless ? streakBonus(this.streak, outcome.points) : 0;
    this.streak = flawless ? this.streak + 1 : 0;
    this.outcome = outcome;
    this.played.push({ round: this.round, outcome });
    this.score += outcome.points + bonus;
    this.found += outcome.found;
    this.total += outcome.total;
    this.idleRounds = this.marks.length ? 0 : this.idleRounds + 1;
    this.drift = waited * DRIFT * this.view.ratio;
    $("score").textContent = this.score;
    $("streak").hidden = this.streak < 2;
    $("streak").textContent = `Streak ${this.streak}`;
    $("timer").style.transform = "scaleX(0)";
    const extras = [outcome.speed && `speed ${outcome.speed}`, bonus && `streak ${bonus}`].filter(Boolean).join(", ");
    $("say").textContent = `${outcome.found} of ${outcome.total} found: +${outcome.points + bonus}${extras ? ` (${extras})` : ""}`;
    const perfect = outcome.results.some((result) => result.verdict === "perfect");
    this.verdictSound = !outcome.clean ? "miss" : bonus ? "streak" : perfect ? "perfect" : "hit";
    this.tellScoreboard();
    this.enter("reveal");
    Sound.play("clouds");
  }

  finish() {
    this.phase = "end";
    this.lastTouch = this.countFrom = performance.now();
    this.saved = this.counted = false;
    const today = Store.today();
    const place = today.filter((entry) => entry.score >= this.score).length + 1;
    const ahead = beats(this.score, today.map((entry) => entry.score));
    const report = skillReport(this.played);
    const rank = rankFor(this.score);
    const standing = ahead === null ? `Place ${place} today.` : `Place ${place} today, ahead of ${ahead}% of players.`;
    const climb = rank.next ? `${rank.next.missing} more points for ${rank.next.name}.` : "That is the top rank.";
    $("rank").textContent = rank.name;
    $("found").textContent = `${standing} ${climb}`;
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
    Live.send({ phase: "finished", score: this.score, rank: rank.name });
  }

  save() {
    const name = cleanName($("name").value);
    if (this.saved || !name) return;
    this.saved = true;
    const entry = Store.add(name, this.score);
    const place = Store.today().findIndex((e) => e.id === entry.id) + 1;
    $("entry").hidden = true;
    $("saved").hidden = false;
    $("saved").textContent = `Saved as ${entry.name}, place ${place} today.`;
  }

  frame() {
    // One bad frame must not freeze a booth screen, so the next frame is always asked for.
    // The clock is read here because a frame's own timestamp can be older than a click.
    try {
      this.step(performance.now());
    } finally {
      requestAnimationFrame(() => this.frame());
    }
  }

  step(now) {
    if (this.phase === "title") return this.drawDemo(now);
    const { round, view } = this;
    view.begin(this.map);
    if (this.phase === "end") {
      this.countUp(now);
      if (now - this.lastTouch > END_IDLE) this.toTitle();
      return;
    }
    const passed = now - this.since;
    if (this.phase === "intro") {
      if (passed >= (this.index === 0 ? FIRST_INTRO : INTRO)) this.enter("show");
    } else if (this.phase === "show") {
      const progress = Math.min(1, passed / round.show);
      const size = 0.6 + 0.4 * Math.min(1, passed / 160);
      for (const target of this.targets) view.target(positionAt(target, progress), 1, size);
      view.pulse(passed);
      $("timer").style.transform = `scaleX(${1 - progress})`;
      if (passed >= round.show) this.enter("mark");
    } else if (this.phase === "mark") {
      const fade = 1 - passed / 120;
      if (fade > 0) for (const target of this.targets) view.target(target, fade);
      view.cloudCover(Math.min(1, passed / ROLL), round.blackout, passed * DRIFT * view.ratio);
      this.marks.forEach((mark, i) => view.mark(mark, i + 1, now - mark.at));
      $("timer").style.transform = `scaleX(${Math.max(0, 1 - passed / round.mark)})`;
      if (passed >= round.mark) this.reveal();
    } else if (this.phase === "reveal") {
      this.drawReveal(passed);
      if (passed >= REVEAL) this.next();
    }
  }

  next() {
    // Two rounds without a click: the player has walked away.
    if (this.idleRounds >= 2) this.toTitle();
    else if (this.index + 1 < ROUNDS.length) this.beginRound(this.index + 1);
    else this.finish();
  }

  /** The clouds roll away and show how close each mark was. */
  drawReveal(passed) {
    const { view, outcome } = this;
    const paired = new Set(outcome.results.map((result) => result.target));
    for (const target of this.targets) {
      view.target(target);
      if (target.kind === "hostile" && !paired.has(target)) view.missed(target);
    }
    outcome.results.forEach((result) => view.result(result));
    const open = passed / ROLL;
    view.cloudCover(1 + Math.min(1, open), this.round.blackout, this.drift);
    if (open < 1) {
      this.marks.forEach((mark, i) => view.mark(mark, i + 1));
      return;
    }
    for (const result of outcome.results) {
      if (result.target) view.burst(result.target, passed - ROLL, result.verdict === "perfect");
    }
    if (this.verdictSound) Sound.play(this.verdictSound);
    this.verdictSound = null;
  }

  countUp(now) {
    if (this.counted) return;
    const t = Math.min(1, (now - this.countFrom) / COUNT_UP);
    $("final").textContent = Math.round(this.score * (1 - (1 - t) ** 3));
    this.counted = t === 1;
  }

  /** Behind the title, show the idea: targets, then clouds, then where they were. */
  drawDemo(now) {
    const lap = Math.floor((now - this.demoFrom) / DEMO.loop);
    const passed = (now - this.demoFrom) % DEMO.loop;
    if (lap !== this.demoLap) {
      this.demoLap = lap;
      this.map = MAPS[Math.floor(Math.random() * MAPS.length)];
      this.targets = placeTargets({ rooms: this.map.spawnRooms }, ROUNDS[4]);
    }
    const { view } = this;
    view.begin(this.map);
    const progress = Math.min(1, passed / 1000);
    for (const target of this.targets) view.target(positionAt(target, progress));
    view.pulse(passed);
    if (passed > DEMO.covered) view.cloudCover(1 + Math.min(1, (passed - DEMO.covered) / ROLL), false);
    else if (passed > DEMO.watch) view.cloudCover(Math.min(1, (passed - DEMO.watch) / ROLL), false);
  }
}

const game = new Game();
// Tests drive the game through this handle.
globalThis.lastSeen = game;

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
