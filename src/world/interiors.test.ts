// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { BUILDINGS, type Building, SHOP, doorOf, isAtDoor, isHome } from "./buildings";
import { isRoomy } from "./furnish";
import { buildRoom } from "./interiors";
import { buildIsland } from "./island";
import { findPath } from "./path";
import { PEOPLE } from "./places";
import { PIECES, squaresOf } from "./room";
import { Walker } from "./walker";

const at = (b: Building) => `${b.name} at ${b.x},${b.y}`;

describe("behind every door", () => {
  for (const building of BUILDINGS)
    test(`${at(building)}: all of it fits, and can be walked up to`, () => {
      const room = buildRoom(building);
      const taken = room.pieces.flatMap(squaresOf);
      expect(taken.length).toBeGreaterThan(0);
      expect(new Set(taken.map((s) => `${s.x},${s.y}`)).size).toBe(taken.length);
      for (const { x, y } of taken) expect(room.hasFloor(x, y)).toBe(true);
      expect(room.pieceAt(room.entry.x, room.entry.y)).toBeUndefined();
      for (const { x, y } of room.squares()) {
        if (room.pieceAt(x, y)) continue;
        const end = findPath(room, room.spawn, { x: x + 0.5, y: y + 0.5 }).at(-1) ?? room.spawn;
        expect(end).toEqual({ x: x + 0.5, y: y + 0.5 });
      }
    });

  test("only the cottage is hers to change", () => {
    expect(BUILDINGS.filter((b) => buildRoom(b).own).map((b) => b.name)).toEqual(["cottage"]);
  });

  test("no two rooms are furnished alike, and each is the same every time", () => {
    const told = (b: Building) => {
      const { floor, pieces, style, dark, rug } = buildRoom(b);
      return JSON.stringify([[...floor], pieces, style, dark, rug]);
    };
    expect(new Set(BUILDINGS.map(told)).size).toBe(BUILDINGS.length);
    expect(BUILDINGS.map(told)).toEqual(BUILDINGS.map(told));
  });

  test("every home has a light, somewhere to sit, and a few things besides", () => {
    for (const building of BUILDINGS.filter((b) => isHome(b.name))) {
      const room = buildRoom(building);
      const names = room.pieces.map((p) => p.name);
      expect([at(building), names.includes("lamp"), names.includes("chair")]).toEqual([
        at(building),
        true,
        true,
      ]);
      expect(names.length).toBeGreaterThanOrEqual(5);
      expect(isRoomy(room)).toBe(true);
    }
  });

  test("everything Vera sells is on show, and there is room before the counter", () => {
    const room = buildRoom(SHOP);
    const shown = new Set<string>(room.pieces.map((p) => p.name));
    expect(PIECES.filter((name) => !shown.has(name))).toEqual([]);
    const vera = PEOPLE.find((p) => p.inside === "shop") ?? { x: 0, y: 0 };
    expect([room.isOpen(9, 7), room.isOpen(9, 9)]).toEqual([true, true]);
    expect([vera.x, vera.y]).toEqual([9.5, 7.5]);
  });

  test("every door can be walked in at, and is let go of on the doorstep", () => {
    const island = buildIsland();
    for (const building of BUILDINGS) {
      const { x, y } = doorOf(building);
      const mage = new Walker(island, { x, y });
      const steer = building.turn ? { x: -1, y: 0 } : { x: 0, y: -1 };
      let steps = 0;
      while (!isAtDoor(building, mage) && steps < 90) {
        mage.update(1 / 30, steer);
        steps++;
      }
      expect([building.name, x, y, steps < 90]).toEqual([building.name, x, y, true]);
      const others = BUILDINGS.filter((b) => b !== building && isAtDoor(b, mage));
      expect(others).toEqual([]);
    }
  });
});
