// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { expect, test } from "bun:test";
import { renderFigure } from "../../tools/assets/figure";
import { LOOKS, person } from "../../tools/assets/models/people";
import { SPARE } from "../engine/atlas";
import { OPTIONS, USUAL, anybody, lookOf } from "./choice";
import { everyShot } from "./wardrobe";

test("left as she is, she is the mage in the atlas", () => {
  expect(lookOf(USUAL)).toEqual(LOOKS.mage as never);
});

test("every option makes a different look", () => {
  for (const [key, options] of Object.entries(OPTIONS)) {
    const looks = options.map((value) => JSON.stringify(lookOf({ ...USUAL, [key]: value })));
    expect([key, new Set(looks).size]).toEqual([key, options.length]);
  }
});

test("the dice can land on anything", () => {
  expect(anybody(() => 0)).toEqual(USUAL);
  expect(anybody(() => 0.999).wears).toBe("waistcoat");
});

test("whatever she wears, there is room for all her pictures", () => {
  for (const hat of OPTIONS.hat) {
    const shots = [...everyShot(lookOf({ ...USUAL, hat, style: "afro" })).values()];
    expect(shots).toHaveLength(50);
    for (const { look, facing } of shots.filter((s) => s.pose === "idle" && s.facing < 2)) {
      const { width, height } = renderFigure(person(look, "idle"), (facing / 8) * Math.PI * 2);
      expect(height).toBeLessThanOrEqual(SPARE);
      // All fifty, on three pages' spare rows, with some to spare for swinging arms.
      expect(width).toBeLessThan(200);
    }
  }
});
