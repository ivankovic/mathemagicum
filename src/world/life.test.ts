// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { AFLOAT, ANIMALS, ANIMAL_KINDS, pacesOf, swims, waterOf } from "./animals";
import { BUILDINGS, isHome } from "./buildings";
import { FOLK, RESIDENTS } from "./folk";
import { buildIsland } from "./island";
import { PEOPLE } from "./places";
import { Walker } from "./walker";

const island = buildIsland();
const water = waterOf(island);

describe("people", () => {
  test("nobody is in two places", () => {
    const ids = [...PEOPLE, ...RESIDENTS].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("everybody who lives somewhere has a home of their own", () => {
    expect(RESIDENTS).toHaveLength(BUILDINGS.filter((b) => isHome(b.name)).length);
  });

  test("townsfolk stand where there is room to", () => {
    for (const at of FOLK) expect([at.id, island.canStep(at, at)]).toEqual([at.id, true]);
  });
});

describe("animals", () => {
  test("each begins where it can stand, or swim", () => {
    for (const { id, kind, ...at } of ANIMALS)
      expect([id, kind, (swims(kind) ? water : island).canStep(at, at)]).toEqual([id, kind, true]);
  });

  test("every kind is out there somewhere", () => {
    const seen = new Set(ANIMALS.map((a) => a.kind));
    for (const kind of ANIMAL_KINDS) expect(seen).toContain(kind);
  });

  test("a duck keeps to the water", () => {
    const home = ANIMALS.find((a) => swims(a.kind));
    if (!home) throw new Error("there are no ducks");
    const duck = new Walker(water, home, home.speed, pacesOf(home.kind));
    for (const [dx, dy] of [
      [9, 0],
      [0, 9],
      [-9, 0],
      [0, -9],
    ] as const) {
      duck.sendTo({ x: home.x + dx, y: home.y + dy });
      for (let i = 0; i < 400; i++) {
        duck.update(0.05, { x: 0, y: 0 });
        expect(island.tile(Math.floor(duck.x), Math.floor(duck.y)).kind).toBe("water");
        expect(duck.z).toBe(AFLOAT);
      }
    }
  });
});
