// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Addition and subtraction, on a number line.
 *
 * The second number is broken into ones, tens and hundreds, and each is one
 * jump. Subtraction is the same line walked backwards, with its start on the
 * right, because smaller numbers live on the left.
 */

import { words } from "../lang";
import { BLUE, FAINT, GOLD, INK, type Question, box, dot, text } from "./question";
import { type Rng, between } from "./spellbook";

interface Rung {
  places: number;
  /** Whether a jump may cross a ten. */
  crossing: boolean;
  /** How many jumps arrive already made. */
  given: number;
}

const RUNGS: readonly Rung[] = [
  { places: 1, crossing: false, given: 0 }, // 3 + 4
  { places: 1, crossing: true, given: 0 }, // 7 + 5
  { places: 2, crossing: false, given: 1 }, // 34 + 25, ones done
  { places: 2, crossing: false, given: 0 },
  { places: 2, crossing: true, given: 1 }, // 27 + 45, ones done
  { places: 2, crossing: true, given: 0 },
  { places: 3, crossing: false, given: 1 }, // 142 + 236, ones done
  { places: 3, crossing: false, given: 0 },
  { places: 3, crossing: true, given: 1 }, // 347 + 265, ones done
  { places: 3, crossing: true, given: 0 },
];

export interface LineProblem {
  start: number;
  /** Smallest place first; negative when taking away. */
  jumps: number[];
  given: number;
  counters: boolean;
}

const digits = (value: number, places: number) =>
  Array.from({ length: places }, (_, i) => Math.floor(value / 10 ** i) % 10);

export function lineProblem(sign: 1 | -1, rungIndex: number, rng: Rng): LineProblem {
  const { places, crossing, given } = RUNGS[rungIndex] ?? (RUNGS[0] as Rung);
  const low = places === 1 ? 2 : 10 ** (places - 1);
  const high = 10 ** places - 1;
  for (;;) {
    const [a, b] = [between(rng, low, high), between(rng, low, high)];
    const [as, bs] = [digits(a, places), digits(b, places)];
    // A place with nothing in it would be a jump that lands where it started.
    if (bs.includes(0)) continue;
    if (places > 1 && a + b > high) continue;
    if (as.some((d, i) => d + (bs[i] ?? 0) > 9) !== crossing) continue;
    return {
      start: sign > 0 ? a : a + b,
      jumps: bs.map((d, i) => sign * d * 10 ** i),
      given,
      counters: places === 1,
    };
  }
}

export function lineQuestion(problem: LineProblem): Question {
  const { start, jumps, given, counters } = problem;
  const back = (jumps[0] ?? 0) < 0;
  const stops = [start];
  for (const jump of jumps) stops.push((stops.at(-1) ?? 0) + jump);
  const total = jumps.reduce((sum, jump) => sum + jump, 0);
  const question: Question = {
    answers: stops.slice(1 + given),
    width: 360,
    height: counters ? 270 : 245,
    say({ solved, tries }) {
      const at = given + solved;
      const { line } = words();
      if (tries && counters) return back ? line.countLeft : line.countAll;
      if (tries) return line.hops;
      return line.ask(stops[at] ?? 0, Math.abs(jumps[at] ?? 0), back);
    },
    draw(view) {
      const base = 168;
      const x = (i: number) => {
        const along = 48 + (i * 264) / jumps.length;
        return back ? 360 - along : along;
      };
      const reached = given + view.solved;
      let out = text(180, 20, `${start} ${back ? "−" : "+"} ${Math.abs(total)}`, 28);
      out += `<path d="M14 ${base}H346" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
      jumps.forEach((jump, i) => {
        const [from, to] = [x(i), x(i + 1)];
        const color = i < reached ? GOLD : i === reached ? BLUE : FAINT;
        // Taller for a bigger place: the line itself is not to scale.
        const top = base - 62 - i * 26;
        const lean = back ? 1 : -1;
        out += `<path d="M${from} ${base}C${from} ${top} ${to} ${top} ${to} ${base}m${lean * 9} -11l${-lean * 9} 11l${-lean * 5} -13" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
        out += text(
          (from + to) / 2,
          base - 62 - i * 19,
          `${back ? "−" : "+"}${Math.abs(jump)}`,
          19,
          color,
        );
      });
      for (const i of stops.keys()) out += dot(x(i), base, 5, INK);
      out += text(x(0), base + 30, start, 22);
      for (let i = 1; i < stops.length; i++)
        out +=
          i <= given
            ? text(x(i), base + 30, stops[i] ?? 0, 22, GOLD)
            : box(question, view, i - 1 - given, x(i), base + 30);

      const jump = jumps[reached];
      const from = stops[reached] ?? start;
      if (counters) out += tally(start, Math.abs(total), back);
      else if (jump && view.tries > 0) {
        // The same jump in single hops, stopping one short of the landing.
        const place = 10 ** reached;
        const hops = Math.abs(jump) / place;
        const seen = Array.from({ length: hops }, (_, k) => from + Math.sign(jump) * k * place);
        out += text(180, 230, `${seen.join(" · ")} · ?`, seen.length > 7 ? 14 : 17, BLUE);
      }
      return out;
    },
  };
  return question;
}

/** The sum in counters, in rows of ten. What is taken away is left as an outline. */
function tally(start: number, change: number, back: boolean): string {
  const all = back ? start : start + change;
  const first = back ? start - change : start;
  let out = "";
  for (let i = 0; i < all; i++) {
    const [cx, cy] = [72 + (i % 10) * 24 + (i % 10 > 4 ? 8 : 0), 226 + Math.floor(i / 10) * 24];
    out +=
      i < first
        ? dot(cx, cy, 8, GOLD)
        : back
          ? dot(cx, cy, 7, "none", `stroke="${FAINT}" stroke-width="2.5" stroke-dasharray="3 3"`)
          : dot(cx, cy, 8, BLUE);
  }
  return out;
}
