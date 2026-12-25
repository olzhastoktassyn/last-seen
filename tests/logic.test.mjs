import test from "node:test";
import assert from "node:assert/strict";
import { ROUNDS, HIT_RADIUS, boothStats, cleanName, placeTargets, positionAt, rank, scoreRound, sessionLength, skillReport, beats, rankFor, streakBonus } from "../src/logic.js";
import { MAPS } from "../src/maps.js";

const hostile = (x, y) => ({ kind: "hostile", x, y });
const ally = (x, y) => ({ kind: "ally", x, y });

test("a whole session stays under three minutes, near one", () => {
  assert.ok(sessionLength(700, 1500) < 75000);
});

test("targets land inside rooms and apart, on every map and round", () => {
  for (const map of MAPS) for (const round of ROUNDS) for (let i = 0; i < 300; i++) {
    const targets = placeTargets({ rooms: map.spawnRooms }, round);
    assert.equal(targets.length, round.hostiles + round.allies);
    targets.forEach((t, a) => {
      assert.ok(map.spawnRooms.some((r) => t.x > r.x + 40 && t.x < r.x + r.w - 40 && t.y > r.y + 40 && t.y < r.y + r.h - 40));
      targets.slice(a + 1).forEach((u) => assert.ok(Math.hypot(t.x - u.x, t.y - u.y) > 80));
    });
  }
});

test("a perfect mark beats a near one, which beats a miss", () => {
  const at = (x) => scoreRound([{ x, y: 100 }], [hostile(100, 100)], 0);
  assert.equal(at(100).results[0].verdict, "perfect");
  assert.equal(at(150).results[0].verdict, "hit");
  assert.equal(at(100 + HIT_RADIUS + 1).results[0].verdict, "miss");
  assert.ok(at(100).points > at(150).points && at(150).points > at(300).points);
});

test("two marks on one target find it once", () => {
  const outcome = scoreRound([{ x: 100, y: 100 }, { x: 105, y: 100 }], [hostile(100, 100), hostile(900, 500)], 3000);
  assert.equal(outcome.found, 1);
  assert.equal(outcome.speed, 0);
});

test("marking an ally costs points, but a round never goes below zero", () => {
  const outcome = scoreRound([{ x: 500, y: 500 }], [hostile(100, 100), ally(500, 500)], 0);
  assert.equal(outcome.results[0].points, -50);
  assert.equal(outcome.points, 0);
});

test("speed counts only when all are found", () => {
  assert.equal(scoreRound([{ x: 1, y: 1 }], [hostile(1, 1)], 2000).speed, 40);
  assert.equal(scoreRound([], [hostile(1, 1)], 2000).speed, 0);
});

test("names and ranking", () => {
  assert.equal(cleanName("  Олжас Т "), "Олжас");
  assert.equal(cleanName("Әсем"), "Әсем");
  assert.equal(cleanName("\n \t"), "");
  assert.deepEqual(rank([{ score: 5, at: 2 }, { score: 9, at: 3 }, { score: 5, at: 1 }]).map((e) => e.at), [3, 1, 2]);
});

test("booth stats count games, average scores, and the busiest hour", () => {
  const entries = [
    { score: 100, at: new Date(2026, 11, 25, 10, 5).getTime() },
    { score: 200, at: new Date(2026, 11, 25, 10, 45).getTime() },
    { score: 101, at: new Date(2026, 11, 25, 9, 30).getTime() },
  ];
  assert.deepEqual(boothStats(entries), { games: 3, averageScore: 401 / 3, busiestHour: 10 });
});

test("booth stats handle an empty day", () => {
  assert.deepEqual(boothStats([]), { games: 0, averageScore: 0, busiestHour: null });
});

test("moving targets start in the same room and stop at their final position", () => {
  const round = ROUNDS.find((r) => r.moving);
  for (const map of MAPS) for (let i = 0; i < 200; i++) {
    const targets = placeTargets({ rooms: map.spawnRooms }, round);
    assert.ok(targets.filter((t) => t.from).length >= targets.length - 1);
    for (const target of targets) {
      const { x, y } = positionAt(target, 1);
      assert.deepEqual({ x, y }, { x: target.x, y: target.y });
      const start = positionAt(target, 0);
      assert.ok(map.spawnRooms.some((r) => [start, target].every((p) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h)));
    }
  }
});

test("the skill report finds the span, the closeness and the weak spot", () => {
  const still = { hostiles: 2 };
  const moving = { hostiles: 3, moving: true };
  const targets = [hostile(100, 100), hostile(400, 100), hostile(700, 100)];
  const good = scoreRound([{ x: 100, y: 100 }, { x: 400, y: 100 }], targets.slice(0, 2), 0);
  const bad = scoreRound([{ x: 100, y: 100 }], targets, 0);
  const report = skillReport([{ round: still, outcome: good }, { round: moving, outcome: bad }]);
  assert.equal(report.span, 2);
  assert.equal(report.accuracy, 100);
  assert.match(report.tip, /Moving targets/);
  assert.match(skillReport([{ round: still, outcome: good }]).tip, /every target/);
  assert.equal(skillReport([{ round: moving, outcome: scoreRound([], targets, 0) }]).accuracy, 0);
});

test("a streak of clean rounds adds up to half the points", () => {
  assert.equal(streakBonus(0, 400), 0);
  assert.equal(streakBonus(2, 400), 80);
  assert.equal(streakBonus(9, 400), 200);
});

test("ranks climb with the score and name the next step", () => {
  assert.deepEqual(rankFor(0), { index: 0, name: "Fogged in", next: { name: "Low cloud", missing: 1000 } });
  assert.equal(rankFor(2999).name, "Clear sky");
  assert.equal(rankFor(3000).next.missing, 1200);
  assert.deepEqual(rankFor(9000), { index: 5, name: "Cloud nine", next: null });
});

test("a score is compared with the others saved today", () => {
  assert.equal(beats(500, []), null);
  assert.equal(beats(500, [100, 200, 500, 900]), 50);
});
