// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Division, as a heap dealt into baskets.
 *
 * The heap is the ripe patch that was tapped. Dealing one to each basket and
 * going round again is how anybody shares things out, and it makes a remainder
 * plain: it is the ones that will not go round.
 */

import { words } from "../lang";
import { BLUE, FAINT, GOLD, INK, type Question, box, dot, text } from "./question";
import { type Rng, between } from "./spellbook";

interface Rung {
  parts: number;
  most: number;
  /** Rounds already dealt when the parchment opens. */
  dealt: number;
  remainders: boolean;
  drawn: boolean;
}

const RUNGS: readonly Rung[] = [
  { parts: 3, most: 12, dealt: 1, remainders: false, drawn: true },
  { parts: 4, most: 16, dealt: 1, remainders: false, drawn: true },
  { parts: 5, most: 24, dealt: 0, remainders: false, drawn: true },
  { parts: 5, most: 24, dealt: 0, remainders: true, drawn: true },
  { parts: 6, most: 30, dealt: 0, remainders: true, drawn: false },
];

export interface ShareProblem {
  /** How many are shared, which may be fewer than were ripe so that it comes out even. */
  total: number;
  parts: number;
  rung: number;
}

/** `ripe` is at least 2: one thing cannot be shared. */
export function shareProblem(ripe: number, rungIndex: number, rng: Rng): ShareProblem {
  const rung = RUNGS[rungIndex] ?? (RUNGS[0] as Rung);
  const heap = Math.min(ripe, rung.most);
  // Two or more each, or it is hardly sharing; a small heap has to make do with one.
  const parts = between(rng, 2, Math.max(2, Math.min(rung.parts, Math.floor(heap / 2))));
  return { total: rung.remainders ? heap : heap - (heap % parts), parts, rung: rungIndex };
}

export function shareQuestion({ total, parts, rung: rungIndex }: ShareProblem): Question {
  const rung = RUNGS[rungIndex] ?? (RUNGS[0] as Rung);
  const each = Math.floor(total / parts);
  const over = total % parts;
  const question: Question = {
    answers: rung.remainders ? [each, over] : [each],
    width: 360,
    height: 262,
    say({ solved, tries }) {
      const { share } = words();
      if (solved) return share.over;
      return tries ? share.hint : share.ask(total, parts);
    },
    draw(view) {
      const drawn = rung.drawn || view.tries > 1 || view.solved > 0;
      // Dealt all the way only once the share is known.
      const rounds = view.solved ? each : Math.min(each - 1, rung.dealt + (drawn ? view.tries : 0));
      let out = text(180, 20, `${total} ${words().signs.share} ${parts}`, 28);
      const left = total - rounds * parts;
      if (drawn)
        for (let i = 0; i < left; i++) {
          const inRow = Math.min(15, left - Math.floor(i / 15) * 15);
          out += dot(
            180 + ((i % 15) - (inRow - 1) / 2) * 20,
            52 + Math.floor(i / 15) * 19,
            7.5,
            BLUE,
          );
        }
      const width = Math.min(84, 344 / parts);
      for (let p = 0; p < parts; p++) {
        const cx = 180 + (p - (parts - 1) / 2) * width;
        out += `<rect x="${cx - width / 2 + 4}" y="100" width="${width - 8}" height="88" rx="14" fill="none" stroke="${drawn ? INK : FAINT}" stroke-width="3"/>`;
        const across = width < 62 ? 3 : 4;
        for (let i = 0; i < rounds && drawn; i++)
          out += dot(
            cx + ((i % across) - (across - 1) / 2) * 14,
            115 + Math.floor(i / across) * 14,
            5.8,
            GOLD,
          );
      }
      if (!rung.remainders) return out + box(question, view, 0, 180, 228);
      // How many each, under a basket; how many over, beside a loose one.
      out += `<rect x="78" y="216" width="26" height="24" rx="6" fill="none" stroke="${INK}" stroke-width="3"/>`;
      out += box(question, view, 0, 144, 228) + dot(222, 228, 7.5, BLUE);
      return out + box(question, view, 1, 266, 228);
    },
  };
  return question;
}
