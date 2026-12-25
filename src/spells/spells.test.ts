// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { arrayQuestion } from "./array";
import { brickProblem, brickQuestion, solve } from "./bricks";
import { clockQuestion } from "./clock";
import { BANDS, Ladder, TOP, fence } from "./ladder";
import { lineProblem, lineQuestion } from "./line";
import { MARKS, portalQuestion } from "./portal";
import type { Question } from "./question";
import { shareProblem, shareQuestion } from "./share";
import { SPELLS } from "./spellbook";

/** A small seeded generator, so a failure can be had again. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rungs = (top: number) => Array.from({ length: top + 1 }, (_, i) => i);

/** Every text a child can see that is not a box they filled in themselves. */
const printed = (question: Question, solved: number, tries: number) =>
  question.draw({ solved, typed: "", tries });

describe("the number line", () => {
  test.each(rungs(TOP.plus))("rung %i sets sums that hold together, both ways", (rung) => {
    const rng = seeded(rung + 1);
    for (let i = 0; i < 300; i++)
      for (const sign of [1, -1] as const) {
        const problem = lineProblem(sign, rung, rng);
        const landings = lineQuestion(problem).answers;
        const total = problem.jumps.reduce((a, b) => a + b, problem.start);
        expect(landings.at(-1)).toBe(total);
        expect(landings).toHaveLength(problem.jumps.length - problem.given);
        for (const landing of landings) expect(landing).toBeGreaterThan(0);
        expect(problem.jumps.every((jump) => Math.sign(jump) === sign)).toBe(true);
      }
  });

  test("the hint counts up to the landing and stops before it", () => {
    const question = lineQuestion({ start: 352, jumps: [4, 60], given: 0, counters: false });
    expect(question.answers).toEqual([356, 416]);
    expect(printed(question, 0, 3)).not.toContain("356");
    expect(printed(question, 1, 3)).toContain("406");
    expect(printed(question, 1, 3)).not.toContain("416");
  });
});

describe("the wall of bricks", () => {
  test.each(rungs(TOP.bricks))("rung %i stands up, and can be worked out in order", (rung) => {
    const rng = seeded(rung + 40);
    const back = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const problem = brickProblem(rung, rng);
      const [a = 0, b = 0, c = 0, d = 0, e = 0, top = 0] = problem.bricks;
      expect([d, e, top]).toEqual([a + b, b + c, d + e]);
      expect(problem.steps).toHaveLength(3);
      const known = new Set([0, 1, 2, 3, 4, 5]);
      for (const { brick } of problem.steps) known.delete(brick);
      for (const { brick, from, back } of problem.steps) {
        const [x, y] = from.map((f) => problem.bricks[f] ?? 0) as [number, number];
        expect(from.every((f) => known.has(f))).toBe(true);
        expect(problem.bricks[brick]).toBe(back ? x - y : x + y);
        known.add(brick);
      }
      back.add(problem.steps.filter((s) => s.back).length);
      for (const answer of brickQuestion(problem).answers) expect(answer).toBeGreaterThan(0);
    }
    expect(back.size).toBe(1);
  });

  test("three gaps that would leave more than one wall standing are never set", () => {
    expect(solve([0, 1, 2])).toBeNull();
    expect(solve([0, 2, 4])?.filter((s) => s.back)).toHaveLength(3);
  });
});

describe("the others", () => {
  test("however much help is asked for, an array never counts its last row", () => {
    for (const rung of rungs(TOP.times))
      for (let tries = 0; tries < 15; tries++) {
        const question = arrayQuestion(4, 7, rung);
        expect(question.answers).toEqual([28]);
        expect(printed(question, 0, tries)).not.toContain(">28<");
      }
  });

  test("a heap is shared evenly until remainders come in, and never beyond what is ripe", () => {
    const rng = seeded(5);
    for (const rung of rungs(TOP.share))
      for (let ripe = 2; ripe <= 40; ripe++) {
        const problem = shareProblem(ripe, rung, rng);
        const [each = 0, over = 0] = shareQuestion(problem).answers;
        expect(each).toBeGreaterThan(0);
        expect(problem.total).toBeLessThanOrEqual(ripe);
        expect(each * problem.parts + over).toBe(problem.total);
        expect(over).toBeLessThan(problem.parts);
        if (rung < 3) expect(problem.total % problem.parts).toBe(0);
      }
  });

  test("the clock asks how far it was turned", () => {
    for (const rung of rungs(TOP.clock)) expect(clockQuestion(22.4, 5, rung).answers).toEqual([5]);
  });

  test("a map asks for the way round, and at the top for the way the crow goes", () => {
    const [from, to] = [
      { x: 2, y: 7 },
      { x: 5, y: 3 },
    ];
    const ask = (rung: number) => portalQuestion(from, to, rung, "").answers;
    expect([0, 1, 2, 3, 4].map(ask)).toEqual([[7], [3, 4, 7], [7], [7], [9, 16, 5]]);
    expect(MARKS).toBe(12);
  });
});

describe("the ladder", () => {
  test("bands meet, and between them cover every ladder", () => {
    for (const spell of SPELLS) {
      expect(fence(spell, 0).from).toBe(0);
      expect(fence(spell, BANDS.length - 1).to).toBe(TOP[spell]);
      for (let b = 1; b < BANDS.length; b++)
        expect(fence(spell, b).from).toBe(fence(spell, b - 1).to);
    }
  });

  test("four clean casts climb, two stumbles ease, and nothing leaves the band", () => {
    const ladder = new Ladder(1);
    const { from, to } = fence("plus", 1);
    for (let i = 0; i < 3; i++) ladder.record("plus", true);
    expect(ladder.rung("plus")).toBe(from);
    ladder.record("plus", true);
    expect(ladder.rung("plus")).toBe(from + 1);
    for (let i = 0; i < 100; i++) ladder.record("plus", true);
    expect(ladder.rung("plus")).toBe(to);
    ladder.record("plus", false);
    ladder.record("plus", false);
    expect(ladder.rung("plus")).toBe(to - 1);
    for (let i = 0; i < 100; i++) ladder.record("plus", false);
    expect(ladder.rung("plus")).toBe(from);
    expect(ladder.rung("share")).toBe(fence("share", 1).from);
  });
});
