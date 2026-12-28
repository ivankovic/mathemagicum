// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Telling the time: how many hours from this face to that one.
 *
 * Twelve and a circle, where everything else here is ten and a line. The
 * child points the clock at the hour they want before they are asked how far
 * away it is.
 */

import { words } from "../lang";
import { BLUE, GOLD, INK, type Question, box, dot, text } from "./question";

interface Rung {
  /** Which numerals are printed round the face. */
  numerals: "all" | "quarters" | "none";
  /** The hours between drawn as dots to be counted. */
  dots: boolean;
  /** Both faces stand at half past. */
  half: boolean;
}

const RUNGS: readonly Rung[] = [
  { numerals: "all", dots: true, half: false },
  { numerals: "all", dots: false, half: false },
  { numerals: "quarters", dots: false, half: false },
  { numerals: "none", dots: false, half: false },
  { numerals: "none", dots: false, half: true },
];

const spot = (cx: number, cy: number, r: number, hour: number) => {
  const angle = (hour / 6) * Math.PI;
  return [cx + Math.sin(angle) * r, cy - Math.cos(angle) * r] as const;
};

export function face(
  cx: number,
  cy: number,
  r: number,
  hour: number,
  numerals: Rung["numerals"],
): string {
  let out = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fffaf0" stroke="${INK}" stroke-width="4"/>`;
  for (let h = 1; h <= 12; h++) {
    const shown = numerals === "all" || (numerals === "quarters" && h % 3 === 0);
    const [x, y] = spot(cx, cy, r * 0.8, h);
    out += shown ? text(x, y, h, r * 0.24) : dot(x, y, h % 3 ? 2 : 3.4, INK);
  }
  const hand = (at: readonly [number, number], width: number, color: string) =>
    `<path d="M${cx} ${cy}L${at[0]} ${at[1]}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  out += hand(spot(cx, cy, r * 0.62, (hour % 1) * 12), 3.5, INK);
  return out + hand(spot(cx, cy, r * 0.42, hour), 6, BLUE) + dot(cx, cy, 5, INK);
}

export function clockQuestion(now: number, hours: number, rungIndex: number): Question {
  const rung = RUNGS[rungIndex] ?? (RUNGS[0] as Rung);
  const from = Math.floor(now) + (rung.half ? 0.5 : 0);
  const question: Question = {
    answers: [hours],
    width: 360,
    height: 236,
    say: ({ tries }) => (tries ? words().clock.hint : words().clock.ask),
    draw(view) {
      let out =
        face(84, 94, 70, from, rung.numerals) + face(276, 94, 70, from + hours, rung.numerals);
      out += `<path d="M176 94h20m-7 -7l7 7l-7 7" fill="none" stroke="${GOLD}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (rung.dots || view.tries || view.solved)
        for (let i = 1; i <= hours; i++) {
          const [x, y] = spot(84, 94, 79, from + i);
          out += dot(x, y, 6, GOLD, `stroke="${INK}" stroke-width="1.5"`);
        }
      out += `<path d="M118 194h28l-28 28h28z" fill="${GOLD}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
      return out + box(question, view, 0, 188, 208);
    },
  };
  return question;
}
