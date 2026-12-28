// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { expect, test } from "bun:test";
import { VARIETIES, buildIsland } from "./island";
import { giveOf, lagAt } from "./wind";

const GREEN = ["oak", "birch", "pine", "blossom", "bush", "flowers", "tuft"];

test("everything green gives way to the wind, and nothing else does", () => {
  for (const [kind, count] of Object.entries(VARIETIES))
    for (let i = 0; i < count; i++)
      expect([kind, giveOf(`${kind}.${i}`) > 0]).toEqual([kind, GREEN.includes(kind)]);
  for (const name of ["great-tree", "bramble", "crop.carrot.1", "crop.pumpkin.2"])
    expect(giveOf(name)).toBeGreaterThan(0);
  for (const name of ["crop.carrot.0", "house.1", "lamp", "rock.2", "mushrooms.0", "fence"])
    expect(giveOf(name)).toBe(0);
  expect(buildIsland().props.filter((p) => giveOf(p.sprite)).length).toBeGreaterThan(100);
});

test("a gust goes from the left to the right, and neighbours are nearly together", () => {
  expect(lagAt(2000, 0) - lagAt(0, 0)).toBeGreaterThan(6);
  expect(Math.abs(lagAt(64, 32) - lagAt(0, 0))).toBeLessThan(1.4);
  expect(lagAt(640, 320)).toBe(lagAt(640, 320));
});
