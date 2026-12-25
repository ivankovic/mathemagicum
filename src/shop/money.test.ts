// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { TOP } from "../spells/ladder";
import { PIECES } from "../world/room";
import { COINS, CROP_PRICE, MOST_COINS, coinQuestion, coinsFor, cropPrice, priceOf } from "./money";

describe("money", () => {
  test("any amount is paid in full, in no more coins than can be counted", () => {
    for (let rung = 0; rung <= TOP.coins; rung++)
      for (let total = 1; total <= 700; total++) {
        const coins = coinsFor(total, rung);
        expect(coins.reduce((a, b) => a + b, 0)).toBe(total);
        expect(coins.length).toBeLessThanOrEqual(MOST_COINS);
      }
  });

  test("the first rung is all ones, while there are few enough of them", () => {
    expect(coinsFor(4, 0)).toEqual([1, 1, 1, 1]);
    expect(Math.max(...coinsFor(20, 0))).toBeGreaterThan(1);
  });

  test("the hint counts on, and never says the total", () => {
    const question = coinQuestion(18, 3);
    expect(question.answers).toEqual([18]);
    const drawn = question.draw({ solved: 0, typed: "", tries: 4 });
    expect(drawn).toContain(">15<");
    expect(drawn).not.toContain(">18<");
  });

  test("harder sums mean bigger numbers for the same work, and no price is a single coin", () => {
    expect([...CROP_PRICE]).toEqual([...CROP_PRICE].sort((a, b) => a - b));
    for (const band of [0, 1, 2])
      for (const piece of PIECES) {
        const price = priceOf(piece, band);
        expect(price % cropPrice(band)).toBe(0);
        expect(COINS as readonly number[]).not.toContain(price);
      }
  });
});
