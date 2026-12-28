// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * What every spell asks with: a picture with boxes in it, filled in order.
 *
 * There is no failing. A wrong answer empties the box and the next picture
 * gives a little more help, but never the answer itself.
 */

export interface View {
  /** How many boxes are filled already. */
  solved: number;
  /** What has been typed into the next one. */
  typed: string;
  /** Wrong answers given to the box being worked on. */
  tries: number;
}

export interface Question {
  /** What belongs in each box, in the order they are filled. */
  answers: readonly number[];
  /** The size of the picture. */
  width: number;
  height: number;
  /** The same in words: what to do next, or once it has gone wrong, how. Never the answer. */
  say(view: View): string;
  /** The picture, as the inside of an SVG. */
  draw(view: View): string;
}

export const INK = "#2e2140";
export const GOLD = "#d99a1e";
export const BLUE = "#3a7fb5";
export const RED = "#d0473f";
export const FAINT = "#cdbb95";

export function text(x: number, y: number, value: string | number, size = 22, color = INK): string {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="middle" dominant-baseline="central">${value}</text>`;
}

export function dot(x: number, y: number, r: number, color: string, extra = ""): string {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" ${extra}/>`;
}

/** The box for answer `index`: filled, being filled, or waiting its turn. */
export function box(
  question: Pick<Question, "answers">,
  view: View,
  index: number,
  x: number,
  y: number,
  width = 62,
): string {
  const state = index < view.solved ? "done" : index === view.solved ? "now" : "later";
  const value = state === "done" ? question.answers[index] : state === "now" ? view.typed : "";
  return `<g class="box ${state}"><rect x="${x - width / 2}" y="${y - 18}" width="${width}" height="36" rx="7"/>${text(x, y + 1, value ?? "", 22)}</g>`;
}
