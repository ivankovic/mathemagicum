// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Measuring: how far is it, on a map with rulers along its edges.
 *
 * The map is turned so that up on it is up on the screen, which leaves the
 * ground's two directions running along its lower edges. Every rung asks how
 * far, and differs in how much of the answer is drawn; the last asks for the
 * crow's way instead of the walker's.
 */

import { words } from "../lang";
import { BLUE, FAINT, GOLD, INK, type Question, box, dot, text } from "./question";

export interface Mark {
  x: number;
  y: number;
}

/** Tiles to one mark of the ruler, and marks along one edge. */
export const TILES_PER_MARK = 12;
export const MARKS = 12;

/** One mark, in the picture's units, and the map's top corner. */
const UNIT = 19;
const TOP = { x: 180, y: 14 };

export const toMark = (x: number, y: number): Mark => ({
  x: Math.round(x / TILES_PER_MARK),
  y: Math.round(y / TILES_PER_MARK),
});

/** Where a mark is in the picture. */
export const onMap = ({ x, y }: Mark): readonly [number, number] => [
  TOP.x + (x - y) * UNIT * Math.SQRT1_2,
  TOP.y + (x + y) * UNIT * Math.SQRT1_2,
];

/** The map itself: `picture` is the island seen from straight above, one pixel to a tile. */
export function mapSheet(picture: string): string {
  const side = MARKS * UNIT;
  let out = `<g transform="translate(${TOP.x} ${TOP.y}) rotate(45)"><image href="${picture}" width="${side}" height="${side}" preserveAspectRatio="none" style="image-rendering:pixelated"/>`;
  out += `<rect width="${side}" height="${side}" fill="none" stroke="${INK}" stroke-width="4"/></g>`;
  return out;
}

const RUNGS = ["stones", "legs", "rulers", "edges", "crow"] as const;

export function portalQuestion(from: Mark, to: Mark, rungIndex: number, picture: string): Question {
  const rung = RUNGS[rungIndex] ?? "stones";
  const [dx, dy] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
  const answers =
    rung === "stones" || rung === "edges" || rung === "rulers"
      ? [dx + dy]
      : rung === "legs"
        ? [dx, dy, dx + dy]
        : [dx * dx, dy * dy, Math.round(Math.hypot(dx, dy))];
  const bend = { x: to.x, y: from.y };
  const line = (a: Mark, b: Mark, color: string, dash = "") =>
    `<path d="M${onMap(a).join(" ")}L${onMap(b).join(" ")}" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${dash}"/>`;

  const question: Question = {
    answers,
    width: 360,
    height: 414,
    say({ solved, tries }) {
      const { portal } = words();
      if (rung === "crow")
        return [portal.squareGold, portal.squareBlue, portal.root][solved] ?? portal.root;
      if (rung === "legs") {
        if (solved > 1) return portal.add;
        if (tries) return solved ? portal.dotsBlue : portal.dotsGold;
        return solved ? portal.blue : portal.gold;
      }
      return tries || rung === "stones" ? portal.dots : portal.both;
    },
    draw(view) {
      let out = mapSheet(picture);
      // Rulers down the two lower edges, counted from the traveller or from the map's corner.
      const origin = rung === "edges" ? { x: 0, y: 0 } : from;
      if (rung !== "stones")
        for (let i = 0; i <= MARKS; i++) {
          for (const [at, value] of [
            [{ x: i, y: MARKS + 0.7 }, i - origin.x],
            [{ x: MARKS + 0.7, y: i }, i - origin.y],
          ] as const)
            out += text(...onMap(at), Math.abs(value), 12, value === 0 ? GOLD : INK);
          out += `<g opacity="0.3">${line({ x: i, y: 0 }, { x: i, y: MARKS }, "#fff").replace('"4"', '"1"')}${line({ x: 0, y: i }, { x: MARKS, y: i }, "#fff").replace('"4"', '"1"')}</g>`;
        }
      out += line(from, bend, GOLD) + line(bend, to, BLUE);
      if (rung === "crow") out += line(from, to, "#fff", "2 8");
      if (rung === "stones" || view.tries)
        for (let i = 1; i <= dx + dy; i++) {
          const at =
            i <= dx
              ? { x: from.x + Math.sign(to.x - from.x) * i, y: from.y }
              : { x: to.x, y: from.y + Math.sign(to.y - from.y) * (i - dx) };
          out += dot(...onMap(at), 5.5, "#fffaf0", `stroke="${INK}" stroke-width="2"`);
        }
      out += dot(...onMap(from), 7, "#8f6fe0", `stroke="#fff" stroke-width="3"`);
      out += dot(...onMap(to), 7, "#e0463e", `stroke="#fff" stroke-width="3"`);

      const y = 390;
      const plus = (x: number) => text(x, y, "+", 22);
      if (rung === "legs" || rung === "crow") {
        const square = rung === "crow";
        const tag = (x: number, side: number, color: string) =>
          square
            ? text(x, y - 27, `${side} ${words().signs.times} ${side}`, 14, color)
            : `<path d="M${x - 16} ${y - 26}h32" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
        out += tag(66, dx, GOLD) + box(question, view, 0, 66, y) + plus(116);
        out += tag(166, dy, BLUE) + box(question, view, 1, 166, y);
        if (square) {
          // The side of the square that both of them together would make.
          const sum = view.solved > 1 ? dx * dx + dy * dy : "?";
          out += text(236, y, `= ${sum}`, 19) + box(question, view, 2, 312, y);
          out += text(312, y - 27, `? ${words().signs.times} ? ≈ ${sum}`, 14);
        } else out += text(216, y, "=", 22) + box(question, view, 2, 266, y);
        return out;
      }
      return `${out}<path d="M108 ${y - 7}h34v14" fill="none" stroke="${FAINT}" stroke-width="5" stroke-linecap="round"/>${box(question, view, 0, 188, y)}`;
    },
  };
  return question;
}
