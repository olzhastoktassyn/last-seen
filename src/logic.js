// Pure game rules: rounds, target placement and scoring. No DOM here, so tests can run in Node.

// moving: targets walk while visible, so only the last position counts.
// blackout: thick cloud hides the floor plan too.
export const ROUNDS = [
  { hostiles: 2, allies: 0, show: 900, mark: 4000 },
  { hostiles: 3, allies: 1, show: 850, mark: 4500 },
  { hostiles: 3, allies: 2, show: 750, mark: 4500 },
  { hostiles: 3, allies: 1, show: 1100, mark: 4500, moving: true },
  { hostiles: 4, allies: 2, show: 1000, mark: 5000, moving: true },
  { hostiles: 4, allies: 3, show: 700, mark: 5000, blackout: true },
  { hostiles: 5, allies: 3, show: 950, mark: 5500, moving: true, blackout: true },
  { hostiles: 6, allies: 3, show: 900, mark: 6000, moving: true, blackout: true },
];

export const HIT_RADIUS = 80;
export const PERFECT_RADIUS = 20;
const POINTS = { hit: 100, perfect: 50, ally: -50, speedPerSecond: 20 };
const MIN_GAP = 115;
const WALK = { min: 110, max: 210 };
export const NAME_LIMIT = 5;
const EDGE = 42;
// An old browser without Intl.Segmenter must still run the game, so it counts code points instead.
const NAME_SEGMENTER = "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const graphemes = (text) => NAME_SEGMENTER ? Array.from(NAME_SEGMENTER.segment(text), ({ segment }) => segment) : Array.from(text);
// Something a person can see: a letter, a digit, a sign or an emoji.
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}\p{Extended_Pictographic}]/u;
const safeNameText = (name) => String(name ?? "").normalize("NFC")
  .replace(/\p{C}/gu, (character) => character === "\u200d" ? character : "")
  // The joiner stays only inside an emoji, so a name cannot be made of invisible characters.
  .replace(/(?<![\p{Extended_Pictographic}\ufe0f\p{Emoji_Modifier}])\u200d|\u200d(?!\p{Extended_Pictographic})/gu, "")
  // More than two marks stacked on one letter is not a name, it is a tower that covers its neighbours.
  .replace(/(\p{M}{2})\p{M}+/gu, "$1");

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Longest possible session in ms, given the pauses between phases. */
export function sessionLength(intro, reveal) {
  return ROUNDS.reduce((sum, r) => sum + intro + r.show + r.mark + reveal, 0);
}

/** Place targets inside rooms, apart from each other. */
export function placeTargets(map, round, random = Math.random) {
  const kinds = [
    ...Array(round.hostiles).fill("hostile"),
    ...Array(round.allies).fill("ally"),
  ];
  const placed = [];
  for (const kind of kinds) {
    let best = null;
    let bestGap = -1;
    for (let i = 0; i < 80; i++) {
      const room = map.rooms[Math.floor(random() * map.rooms.length)];
      const spot = {
        kind,
        x: room.x + EDGE + random() * (room.w - 2 * EDGE),
        y: room.y + EDGE + random() * (room.h - 2 * EDGE),
      };
      const gap = Math.min(Infinity, ...placed.map((p) => distance(p, spot)));
      if (gap > bestGap) {
        best = spot;
        bestGap = gap;
      }
      if (gap >= MIN_GAP) break;
    }
    placed.push(best);
  }
  return round.moving ? placed.map((target) => withWalk(map, target, random)) : placed;
}

/** Give a target a starting point in the same room, so it walks to its final position. */
function withWalk(map, target, random) {
  const room = map.rooms.find((r) => target.x > r.x && target.x < r.x + r.w && target.y > r.y && target.y < r.y + r.h);
  const fits = (p) => p.x > room.x + EDGE && p.x < room.x + room.w - EDGE && p.y > room.y + EDGE && p.y < room.y + room.h - EDGE;
  for (let i = 0; i < 60; i++) {
    const angle = random() * Math.PI * 2;
    const length = WALK.min + random() * (WALK.max - WALK.min);
    const from = { x: target.x + Math.cos(angle) * length, y: target.y + Math.sin(angle) * length };
    if (fits(from)) return { ...target, from };
  }
  return target;
}

/** Where a target is on its walk. progress runs from 0 to 1. */
export function positionAt(target, progress) {
  if (!target.from) return target;
  const mix = (a, b) => a + (b - a) * progress;
  return { ...target, x: mix(target.from.x, target.x), y: mix(target.from.y, target.y) };
}

/** Pair marks with hostiles, closest pairs first, each used once. */
function pairUp(marks, hostiles) {
  const pairs = [];
  marks.forEach((mark, m) => hostiles.forEach((target, t) => {
    const d = distance(mark, target);
    if (d <= HIT_RADIUS) pairs.push({ m, t, d });
  }));
  pairs.sort((a, b) => a.d - b.d);
  const usedMarks = new Set();
  const usedTargets = new Set();
  return pairs.filter(({ m, t }) => {
    if (usedMarks.has(m) || usedTargets.has(t)) return false;
    usedMarks.add(m);
    usedTargets.add(t);
    return true;
  });
}

/** Score one round. timeLeft is in ms and counts only when every hostile was found. */
export function scoreRound(marks, targets, timeLeft) {
  const hostiles = targets.filter((t) => t.kind === "hostile");
  const allies = targets.filter((t) => t.kind === "ally");
  const pairs = pairUp(marks, hostiles);
  const results = marks.map((mark, m) => {
    const pair = pairs.find((p) => p.m === m);
    if (pair) {
      const perfect = pair.d <= PERFECT_RADIUS;
      const base = Math.round(POINTS.hit * (1 - (pair.d / HIT_RADIUS) * 0.6));
      return {
        ...mark,
        target: hostiles[pair.t],
        verdict: perfect ? "perfect" : "hit",
        points: base + (perfect ? POINTS.perfect : 0),
      };
    }
    const ally = allies.some((a) => distance(a, mark) <= HIT_RADIUS / 2);
    return { ...mark, verdict: ally ? "ally" : "miss", points: ally ? POINTS.ally : 0 };
  });
  const clean = pairs.length === hostiles.length;
  const speed = clean ? Math.round((Math.max(0, timeLeft) / 1000) * POINTS.speedPerSecond) : 0;
  const points = results.reduce((sum, r) => sum + r.points, 0) + speed;
  return { results, clean, speed, found: pairs.length, total: hostiles.length, points: Math.max(0, points) };
}

/** Limit text to five grapheme clusters. */
export function limitName(name) {
  return graphemes(safeNameText(name)).slice(0, NAME_LIMIT).join("");
}

/** Tidy a player's name: any alphabet, at most five visible characters. */
export function cleanName(name) {
  const text = limitName(safeNameText(name).replace(/\s+/g, " ").trim()).trim();
  return VISIBLE.test(text) ? text : "";
}

/** Highest score first; the earlier entry wins a tie. */
export function rank(entries) {
  return [...entries].sort((a, b) => b.score - a.score || a.at - b.at);
}

/** Export scores as spreadsheet-safe CSV, ranked from highest score to lowest. */
export function toCsv(entries) {
  const datePart = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const timePart = (date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`;
  const quote = (value) => `"${value.replaceAll('"', '""')}"`;
  const rows = rank(entries).map((entry, index) => {
    const name = String(entry.name ?? "");
    const safeName = /^\s*[=+\-@]/u.test(name) ? `'${name}` : name;
    const date = new Date(entry.at);
    return [index + 1, quote(safeName), entry.score, datePart(date), timePart(date)].join(",");
  });
  return ["place,name,score,date,time", ...rows].join("\n");
}

/** Summarize the games saved during one day. */
export function boothStats(entries) {
  const hours = Array(24).fill(0);
  const scoreTotal = entries.reduce((sum, entry) => sum + entry.score, 0);
  for (const entry of entries) hours[new Date(entry.at).getHours()] += 1;
  const busiestCount = Math.max(...hours);
  return {
    games: entries.length,
    averageScore: entries.length ? scoreTotal / entries.length : 0,
    busiestHour: entries.length ? hours.indexOf(busiestCount) : null,
  };
}

/**
 * Turn a finished game into feedback about the skill.
 *
 * span is the most targets the player held in one round without a miss.
 * accuracy is the average closeness of the hits, from 0 to 100.
 */
export function skillReport(played) {
  const hits = played.flatMap(({ outcome }) => outcome.results.filter((r) => r.target));
  const closeness = hits.map((r) => 1 - distance(r, r.target) / HIT_RADIUS);
  const span = Math.max(0, ...played.filter(({ outcome }) => outcome.clean).map(({ round }) => round.hostiles));
  const accuracy = hits.length ? Math.round((closeness.reduce((a, b) => a + b, 0) / hits.length) * 100) : 0;
  return { span, accuracy, tip: tipFor(played) };
}

function foundRate(played, test) {
  const rounds = played.filter(({ round }) => test(round));
  const total = rounds.reduce((sum, { outcome }) => sum + outcome.total, 0);
  return total ? rounds.reduce((sum, { outcome }) => sum + outcome.found, 0) / total : 1;
}

function tipFor(played) {
  const kinds = [
    { rate: foundRate(played, (r) => !r.moving && !r.blackout), tip: "Look at the whole map first, then count the diamonds." },
    { rate: foundRate(played, (r) => r.moving), tip: "Moving targets cost you the most. Watch where they stop, not where they start." },
    { rate: foundRate(played, (r) => r.blackout), tip: "Thick cloud cost you the most. Remember targets by their distance from each other." },
  ];
  const allies = played.some(({ outcome }) => outcome.results.some((r) => r.verdict === "ally"));
  const worst = kinds.reduce((a, b) => (b.rate < a.rate ? b : a));
  if (worst.rate === 1) return "You found every target. Try to click faster for a bigger bonus.";
  if (allies && worst.rate > 0.8) return "You marked an ally. Check the shape before you click.";
  return worst.tip;
}

/** Extra points for a clean round after other clean rounds. streak counts the clean rounds before this one. */
export function streakBonus(streak, points) {
  return Math.round(points * Math.min(streak, 5) * 0.1);
}

export const RANKS = [
  { name: "Fogged in", from: 0 },
  { name: "Low cloud", from: 1000 },
  { name: "Clear sky", from: 2000 },
  { name: "Hawk eye", from: 3000 },
  { name: "Eagle eye", from: 4200 },
  { name: "Cloud nine", from: 5600 },
];

/** The rank for a score, and how far the next rank is. */
export function rankFor(score) {
  const index = RANKS.findLastIndex((rank) => score >= rank.from);
  const next = RANKS[index + 1];
  return { index, name: RANKS[index].name, next: next ? { name: next.name, missing: next.from - score } : null };
}

/** The share of saved scores that this score beats, from 0 to 100. Null when there are none. */
export function beats(score, scores) {
  if (!scores.length) return null;
  return Math.round((scores.filter((other) => other < score).length / scores.length) * 100);
}
