// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Multiplication, as rows and columns.
 *
 * The child drew the rectangle on the ground, so the numbers are theirs. The
 * ladder never touches them: it only takes help away, from three rows counted
 * down to no dots at all.
 */

import { words } from "../lang";
import { BLUE, FAINT, GOLD, type Question, box, dot, text } from "./question";

/** The longest side that can be marked out. */
export const LONGEST = 10;

const RUNGS = [
  { counted: 3, dots: true },
  { counted: 2, dots: true },
  { counted: 1, dots: true },
  { counted: 0, dots: true },
  { counted: 0, dots: false },
] as const;

export function arrayQuestion(rows: number, cols: number, rungIndex: number): Question {
  const rung = RUNGS[rungIndex] ?? RUNGS[0];
  const cell = Math.min(26, 250 / cols, 190 / rows);
  const question: Question = {
    answers: [rows * cols],
    width: 360,
    height: 100 + rows * cell,
    say: ({ tries }) =>
      tries && rows > 1 ? words().array.hint(cols) : words().array.ask(rows, cols),
    draw(view) {
      // Never the last row: its running total is the answer.
      const counted = view.solved ? rows : Math.min(rows - 1, rung.counted + view.tries);
      const [left, top] = [165 - (cols * cell) / 2, 44];
      let out = text(180, 20, `${rows} ${words().signs.times} ${cols}`, 28);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const [x, y] = [left + c * cell, top + r * cell];
          out += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="none" stroke="${FAINT}"/>`;
          if (rung.dots || r < counted)
            out += dot(x + cell / 2, y + cell / 2, cell * 0.34, r < counted ? GOLD : BLUE);
        }
        if (r < counted)
          out += text(
            left + cols * cell + 22,
            top + (r + 0.5) * cell,
            (r + 1) * cols,
            Math.min(18, cell),
            GOLD,
          );
      }
      return out + box(question, view, 0, 180, top + rows * cell + 32, 76);
    },
  };
  return question;
}
