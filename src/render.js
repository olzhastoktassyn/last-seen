// Draws the board. The whole look flips between lights on and lights off.
import { BOARD } from "./maps.js";
import { HIT_RADIUS } from "./logic.js";

const LIT = { ground: [190, 224, 244], floor: [247, 251, 253], wall: [22, 50, 79], text: [84, 118, 146], crate: [214, 230, 240] };
const DARK = { ground: [9, 20, 36], floor: [16, 33, 56], wall: [62, 96, 134], text: [86, 122, 160], crate: [24, 46, 74] };
const INK = "#16324f";
const HOSTILE = "#f2541b";
const ALLY = "#1474c4";
const MARK = "#ffd23f";
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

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
  }

  /** Turn a pointer event into board coordinates. */
  toBoard(event) {
    const box = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * this.ratio - this.left) / this.scale,
      y: ((event.clientY - box.top) * this.ratio - this.top) / this.scale,
    };
  }

  /**
   * @param light 1 for lights on, 0 for lights off.
   * @param walls 0 hides the floor plan.
   */
  begin(map, light, walls = 1) {
    const { ctx } = this;
    const tone = (name) => mix(DARK[name], LIT[name], light);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = tone("ground");
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.left, this.top);

    ctx.globalAlpha = walls;
    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    for (const room of map.rooms) {
      ctx.fillStyle = tone("floor");
      ctx.strokeStyle = tone("wall");
      ctx.fillRect(room.x, room.y, room.w, room.h);
      ctx.strokeRect(room.x, room.y, room.w, room.h);
    }
    ctx.fillStyle = tone("floor");
    for (const door of map.doors) ctx.fillRect(door.x, door.y, door.w, door.h);
    ctx.fillStyle = tone("crate");
    for (const crate of map.crates) ctx.fillRect(crate.x, crate.y, crate.w, crate.h);
    ctx.fillStyle = tone("text");
    ctx.font = `600 24px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    for (const room of map.rooms) ctx.fillText(room.label, room.x + 20, room.y + room.h - 20);
    ctx.globalAlpha = 1;
  }

  /** Hostiles are orange diamonds; allies are blue circles, so color is never the only cue. */
  target(target, alpha = 1) {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(target.x, target.y);
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#ffffff";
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

  mark(mark, number) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, 24, 0, Math.PI * 2);
    ctx.fillStyle = MARK;
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `800 26px ${FONT}`;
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
}
