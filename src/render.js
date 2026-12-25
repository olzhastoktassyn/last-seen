// Draws the board: the floor plan, the targets, the marks and the cloud cover.
import { BOARD } from "./maps.js";
import { HIT_RADIUS } from "./logic.js";

const GROUND = "#bee0f4";
const FLOOR = "#f7fbfd";
const LINES = "#e4f0f8";
const CRATE = "#d6e6f1";
const TEXT = "#6f8fa8";
const INK = "#16324f";
const HOSTILE = "#f2541b";
const ALLY = "#1474c4";
const MARK = "#ffd23f";
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
const CELL = 50;
// The cloud picture is kept at half size. Clouds are soft, and this saves memory on big screens.
const CLOUD_SCALE = 0.5;

const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t ** 3;

/** A random number generator with a seed, so the clouds look the same on every screen. */
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.resize();
    addEventListener("resize", () => this.resize());
  }

  resize() {
    const box = this.canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(box.width * ratio));
    this.canvas.height = Math.max(1, Math.round(box.height * ratio));
    this.scale = Math.min(this.canvas.width / BOARD.w, this.canvas.height / BOARD.h);
    this.left = (this.canvas.width - BOARD.w * this.scale) / 2;
    this.top = (this.canvas.height - BOARD.h * this.scale) / 2;
    this.ratio = ratio;
    this.clouds = this.paintClouds();
  }

  /**
   * Paint the cloud layer once: bands of scalloped cloud, like cut paper, in three near-white shades.
   * It is wider than the screen, and the bands end at different places, so its edges look loose.
   */
  paintClouds() {
    const width = this.canvas.width * CLOUD_SCALE;
    const height = this.canvas.height * CLOUD_SCALE;
    const margin = width * 0.3;
    const layer = document.createElement("canvas");
    layer.width = Math.ceil(width + margin * 2);
    layer.height = Math.ceil(height);
    const ctx = layer.getContext("2d");
    const random = seeded(9);
    const shades = ["#ffffff", "#e9f3fa", "#f7fbfe"];
    const rows = 7;
    const step = height / (rows - 1);
    for (let row = 0; row < rows; row++) {
      const top = (row - 0.6) * step;
      const from = margin * (0.1 + random() * 0.4);
      const to = layer.width - margin * (0.1 + random() * 0.4);
      ctx.fillStyle = shades[row % shades.length];
      ctx.beginPath();
      ctx.roundRect(from, top, to - from, step * 1.4, step * 0.6);
      for (let x = from; x < to;) {
        const r = step * (0.34 + random() * 0.3);
        ctx.moveTo(x + r * 2, top + r * 0.35);
        ctx.arc(x + r, top + r * 0.35, r, 0, Math.PI * 2);
        x += r * (1.1 + random() * 0.5);
      }
      ctx.fill();
    }
    return layer;
  }

  /** Turn a pointer event into board coordinates. */
  toBoard(event) {
    const box = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * this.ratio - this.left) / this.scale,
      y: ((event.clientY - box.top) * this.ratio - this.top) / this.scale,
    };
  }

  /** Clear the screen and draw the floor plan. */
  begin(map) {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.left, this.top);
    ctx.fillStyle = FLOOR;
    for (const room of map.rooms) ctx.fillRect(room.x, room.y, room.w, room.h);
    ctx.strokeStyle = LINES;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const room of map.rooms) {
      for (let x = (Math.floor(room.x / CELL) + 1) * CELL; x < room.x + room.w; x += CELL) {
        ctx.moveTo(x, room.y);
        ctx.lineTo(x, room.y + room.h);
      }
      for (let y = (Math.floor(room.y / CELL) + 1) * CELL; y < room.y + room.h; y += CELL) {
        ctx.moveTo(room.x, y);
        ctx.lineTo(room.x + room.w, y);
      }
    }
    ctx.stroke();
    ctx.lineJoin = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    for (const room of map.rooms) ctx.strokeRect(room.x, room.y, room.w, room.h);
    ctx.fillStyle = FLOOR;
    for (const door of map.doors) ctx.fillRect(door.x, door.y, door.w, door.h);
    ctx.fillStyle = CRATE;
    for (const crate of map.crates) ctx.fillRect(crate.x, crate.y, crate.w, crate.h);
    ctx.fillStyle = TEXT;
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    for (const room of map.rooms) ctx.fillText(room.label, room.x + 20, room.y + room.h - 20);
  }

  /** Hostiles are orange diamonds; allies are blue circles, so color is never the only cue. */
  target(target, alpha = 1, scale = 1) {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(target.x, target.y);
    ctx.scale(scale, scale);
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.beginPath();
    if (target.kind === "hostile") {
      ctx.fillStyle = HOSTILE;
      ctx.moveTo(0, -36);
      ctx.lineTo(36, 0);
      ctx.lineTo(0, 36);
      ctx.lineTo(-36, 0);
      ctx.closePath();
    } else {
      ctx.fillStyle = ALLY;
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  /** A ring that sweeps out from the middle when the targets appear. passed is in ms. */
  pulse(passed) {
    const t = passed / 450;
    if (t < 0 || t >= 1) return;
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(BOARD.w / 2, BOARD.h / 2, 60 + 1000 * easeOut(t), 0, Math.PI * 2);
    ctx.strokeStyle = ALLY;
    ctx.globalAlpha = 0.5 * (1 - t);
    ctx.lineWidth = 6 + 24 * (1 - t);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /**
   * Draw the cloud cover over everything drawn so far.
   *
   * @param cover from 0 to 1 the clouds roll in from the right; from 1 to 2 they roll out to the left.
   * @param thick thin cloud lets the walls show through a little.
   * @param drift how far the clouds have drifted, in screen pixels.
   */
  cloudCover(cover, thick, drift = 0) {
    if (cover <= 0 || cover >= 2) return;
    const { ctx, canvas, clouds } = this;
    const width = clouds.width / CLOUD_SCALE;
    const margin = (width - canvas.width) / 2;
    const x = cover <= 1
      ? canvas.width - (canvas.width + margin) * easeOut(cover)
      : -margin - (canvas.width + margin) * easeIn(cover - 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = thick ? 1 : 0.87;
    ctx.drawImage(clouds, Math.round(x - Math.min(drift, margin * 0.3)), 0, width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.setTransform(this.scale, 0, 0, this.scale, this.left, this.top);
  }

  /** A numbered pin where the player clicked. age is in ms since the click. */
  mark(mark, number, age = 1000) {
    const { ctx } = this;
    const size = age < 160 ? 0.5 + 0.5 * easeOut(Math.max(0, age) / 160) : 1;
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, 24 * size, 0, Math.PI * 2);
    ctx.fillStyle = MARK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `800 ${Math.round(26 * size)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(number), mark.x, mark.y + 1);
  }

  /** Show how far a mark was from its target. */
  result(result) {
    const { ctx } = this;
    if (result.target) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(result.x, result.y);
      ctx.lineTo(result.target.x, result.target.y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(result.x, result.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = MARK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fill();
    const words = { perfect: `Perfect +${result.points}`, hit: `+${result.points}`, ally: `Ally ${result.points}`, miss: "Miss" };
    this.label(words[result.verdict], result.x, result.y - 58);
  }

  label(text, x, y) {
    const { ctx } = this;
    ctx.font = `800 28px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = ctx.measureText(text).width + 28;
    const left = Math.min(Math.max(x - width / 2, 10), BOARD.w - width - 10);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(left, y - 22, width, 44, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, left + width / 2, y + 1);
  }

  /** Ring around a target nobody marked. */
  missed(target) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(target.x, target.y, HIT_RADIUS / 2 + 6, 0, Math.PI * 2);
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = HOSTILE;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** A ring that bursts from a target that was found. age is in ms. */
  burst(spot, age, perfect) {
    const t = age / 520;
    if (t < 0 || t >= 1) return;
    const { ctx } = this;
    ctx.globalAlpha = 1 - t;
    for (const [extra, color, width] of perfect ? [[0, INK, 6], [16, MARK, 10]] : [[0, INK, 6]]) {
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 44 + extra + 60 * easeOut(t), 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
