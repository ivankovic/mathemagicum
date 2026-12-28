// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Coins, prices, and counting what has been paid.
 *
 * Money is counted and never just deducted. Selling is adding up the coins the
 * shopkeeper puts down; buying is putting down coins that come to the price.
 * They are whole coins of no country: nobody should think real money is asked for.
 */

import { words } from "../lang";
import { BLUE, type Question, box, text } from "../spells/question";
import type { PieceName } from "../world/room";

export const COINS = [1, 2, 5, 10, 20, 50, 100, 200] as const;

/** What one crop fetches, by how hard the sums are: bigger numbers for bigger sums. */
export const CROP_PRICE = [2, 3, 7] as const;

/**
 * What furniture costs, in crops, so that it is the same work whatever the numbers are.
 * None of it comes to a single coin, which would leave nothing to count.
 */
export const COST_IN_CROPS: Record<PieceName, number> = {
  chair: 2,
  plant: 2,
  lamp: 3,
  table: 4,
  shelf: 6,
  sink: 6,
  bed: 7,
  bath: 8,
  stove: 9,
};

export const cropPrice = (band: number): number => CROP_PRICE[band] ?? CROP_PRICE[0];
export const priceOf = (piece: PieceName, band: number): number =>
  COST_IN_CROPS[piece] * cropPrice(band);

/** More than this and counting them is a chore. */
export const MOST_COINS = 12;

/**
 * The coins an amount is paid in, biggest first. The higher the rung, the more
 * kinds of coin; and bigger ones come in anyway when it would take too many.
 */
export function coinsFor(total: number, rung: number): number[] {
  for (let kinds = rung + 1; ; kinds++) {
    const paid: number[] = [];
    let left = total;
    for (const coin of COINS.slice(0, kinds).reverse())
      for (; left >= coin && paid.length <= MOST_COINS; left -= coin) paid.push(coin);
    if (left === 0 && paid.length <= MOST_COINS) return paid;
    if (kinds >= COINS.length) return paid;
  }
}

const METAL = ["#d08a52", "#d08a52", "#c9ccd6", "#c9ccd6", "#f2c545", "#f2c545"] as const;

/** A coin, as the inside of an SVG. Worth more, bigger; and three metals to tell them by. */
export function coin(x: number, y: number, value: number): string {
  const kind = COINS.indexOf(value as (typeof COINS)[number]);
  const r = 18 + kind * 1.6;
  const ring = `fill="none" stroke="rgb(59 42 92 / 0.35)" stroke-width="1.5"`;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${METAL[kind] ?? "#a994ee"}" stroke="#2e2140" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="${r - 4}" ${ring}/>${text(x, y + 1, value, value > 99 ? 16 : 20)}`;
}

/** How much is this? The hint counts on from coin to coin, and stops before the last. */
export function coinQuestion(total: number, rung: number): Question {
  const coins = coinsFor(total, rung);
  const rows = Math.ceil(coins.length / 4);
  const question: Question = {
    answers: [total],
    width: 360,
    height: rows * 80 + 56,
    say: ({ tries }) => (tries && coins.length > 1 ? words().coins.hint : words().coins.ask),
    draw(view) {
      let sum = 0;
      let out = "";
      for (const [i, value] of coins.entries()) {
        const row = Math.floor(i / 4);
        const inRow = Math.min(4, coins.length - row * 4);
        const [x, y] = [180 + ((i % 4) - (inRow - 1) / 2) * 82, 34 + row * 80];
        out += coin(x, y, value);
        sum += value;
        if (view.tries > 0 && i < coins.length - 1) out += text(x, y + 41, sum, 15, BLUE);
      }
      return out + box(question, view, 0, 180, rows * 80 + 30, 84);
    },
  };
  return question;
}
