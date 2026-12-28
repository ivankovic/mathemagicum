// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * A wall of bricks, which is what a new square of house is built with.
 *
 * Six bricks in a triangle, each the sum of the two it rests on, and three are
 * missing. The number line hands over two numbers and asks for the total. This
 * asks what goes *here*, and a gap low down can only be got at backwards. That
 * is what the ladder climbs on, more than on how big the numbers are.
 */

import { words } from "../lang";
import { BLUE, FAINT, GOLD, INK, type Question, box, dot, text } from "./question";
import { type Rng, between } from "./spellbook";

interface Rung {
  low: number;
  high: number;
  /** How many of the three gaps have to be worked out backwards. */
  back: number;
}

const RUNGS: readonly Rung[] = [
  { low: 1, high: 3, back: 0 },
  { low: 1, high: 5, back: 0 },
  { low: 1, high: 5, back: 1 },
  { low: 2, high: 9, back: 1 },
  { low: 4, high: 15, back: 1 },
  { low: 6, high: 20, back: 2 },
  { low: 12, high: 40, back: 1 },
  { low: 20, high: 60, back: 2 },
  { low: 30, high: 99, back: 2 },
  { low: 40, high: 150, back: 3 },
];

/** Each brick that rests on two others. Bricks 0 to 2 are the bottom row, 5 the top. */
const RESTS = [
  [3, 0, 1],
  [4, 1, 2],
  [5, 3, 4],
] as const;

export interface Step {
  /** The brick to be filled, and the two it is got from. */
  brick: number;
  from: readonly [number, number];
  /** Taken away from the first rather than added to it. */
  back: boolean;
}

/** The order the gaps can be filled in, or null if they cannot all be. */
export function solve(gaps: readonly number[]): Step[] | null {
  const known = new Set([0, 1, 2, 3, 4, 5].filter((b) => !gaps.includes(b)));
  const steps: Step[] = [];
  while (known.size < 6) {
    const ways: Step[] = RESTS.flatMap(([top, a, b]) => [
      { brick: top, from: [a, b], back: false },
      { brick: a, from: [top, b], back: true },
      { brick: b, from: [top, a], back: true },
    ]);
    const open = ways.filter((w) => !known.has(w.brick) && w.from.every((f) => known.has(f)));
    // Adding first, wherever adding will do.
    const step = open.find((w) => !w.back) ?? open[0];
    if (!step) return null;
    known.add(step.brick);
    steps.push(step);
  }
  return steps;
}

const WAYS: readonly Step[][] = [0, 1, 2, 3].flatMap((a) =>
  [1, 2, 3, 4]
    .filter((b) => b > a)
    .flatMap((b) =>
      [2, 3, 4, 5].filter((c) => c > b).flatMap((c) => [solve([a, b, c])].filter((s) => !!s)),
    ),
);

export interface BrickProblem {
  bricks: number[];
  steps: Step[];
}

export function brickProblem(rungIndex: number, rng: Rng): BrickProblem {
  const { low, high, back } = RUNGS[rungIndex] ?? (RUNGS[0] as Rung);
  const [a, b, c] = [between(rng, low, high), between(rng, low, high), between(rng, low, high)];
  const ways = WAYS.filter((steps) => steps.filter((s) => s.back).length === back);
  return {
    bricks: [a, b, c, a + b, b + c, a + 2 * b + c],
    steps: ways[between(rng, 0, ways.length - 1)] as Step[],
  };
}

const [WIDE, TALL] = [104, 56];
const MIDDLES = [
  [72, 172],
  [180, 172],
  [288, 172],
  [126, 112],
  [234, 112],
  [180, 52],
] as const;

export function brickQuestion({ bricks, steps }: BrickProblem): Question {
  const value = (brick: number) => bricks[brick] ?? 0;
  const question: Question = {
    answers: steps.map((s) => value(s.brick)),
    width: 360,
    height: 270,
    say({ solved, tries }) {
      const { bricks } = words();
      if (!tries) return bricks.ask;
      return steps[solved]?.back ? bricks.back : bricks.add;
    },
    draw(view) {
      const now = steps[view.solved];
      let out = "";
      for (const [brick, [x, y]] of MIDDLES.entries()) {
        const asked = steps.findIndex((s) => s.brick === brick);
        // The two that this gap is worked out from, once somebody could use telling.
        const at = view.tries > 0 && now ? now.from.indexOf(brick) : -1;
        const edge = at === 0 ? GOLD : at === 1 ? BLUE : "#8c5f3c";
        out += `<rect x="${x - WIDE / 2}" y="${y - TALL / 2}" width="${WIDE}" height="${TALL}" rx="6" fill="${asked < 0 ? "#e9a97e" : "#f3dcb8"}" stroke="${edge}" stroke-width="${at < 0 ? 3 : 6}"/>`;
        out += asked < 0 ? text(x, y + 1, value(brick), 25) : box(question, view, asked, x, y, 76);
      }
      return now && view.tries > 0 ? out + hint(value(now.from[0]), value(now.from[1]), now) : out;
    },
  };
  return question;
}

/** How to get there, stopping short of the answer: counters, or the step in tens and ones. */
function hint(first: number, second: number, { back }: Step): string {
  const all = back ? first : first + second;
  if (all <= 20) {
    let out = "";
    for (let i = 0; i < all; i++) {
      const [x, y] = [72 + (i % 10) * 24 + (i % 10 > 4 ? 8 : 0), 224 + Math.floor(i / 10) * 24];
      if (back)
        out +=
          i < first - second
            ? dot(x, y, 8, GOLD)
            : dot(x, y, 7, "none", `stroke="${FAINT}" stroke-width="2.5" stroke-dasharray="3 3"`);
      else out += dot(x, y, 8, i < first ? GOLD : BLUE);
    }
    return out;
  }
  const parts = [100, 10, 1]
    .map((place) => (Math.floor(second / place) % 10) * place)
    .filter((part) => part > 0);
  const sum = [first, ...parts].join(back ? " − " : " + ");
  return text(180, 236, `${sum} = ?`, 21, INK);
}
