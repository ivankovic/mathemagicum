// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { MARKS, TILES_PER_MARK, toMark } from "../spells/portal";
import { BUILDINGS, doorOf } from "./buildings";
import { buildIsland } from "./island";
import { facingOf, project, screenToGround, unproject } from "./iso";
import { findPath } from "./path";
import { PEOPLE, PLACES } from "./places";
import { cliffsAt, shoreAt } from "./terrain";
import { Walker } from "./walker";
import { World } from "./world";

const island = buildIsland();
const arrive = (mage: Walker) => {
  for (let i = 0; i < 2000 && mage.travelling; i++) mage.update(1 / 30, { x: 0, y: 0 });
};

describe("projection", () => {
  test("unproject undoes project at any height", () => {
    for (const [x, y, z] of [
      [3.25, 7.5, 0],
      [12, 1, 2],
      [0.1, 40, 3],
    ] as const) {
      const at = project(x, y, z);
      const back = unproject(at.x, at.y, z);
      expect(back.x).toBeCloseTo(x);
      expect(back.y).toBeCloseTo(y);
    }
  });

  test("steering goes the way it looks on the screen", () => {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const way = screenToGround(dx, dy);
      const seen = project(way.x, way.y, 0);
      expect(Math.sign(Math.round(seen.x))).toBe(dx);
      expect(Math.sign(Math.round(seen.y))).toBe(dy);
    }
  });

  test("facings go round from +x towards +y", () => {
    expect([
      facingOf(1, 0),
      facingOf(1, 1),
      facingOf(0, 1),
      facingOf(-1, 0),
      facingOf(1, -1),
    ]).toEqual([0, 1, 2, 4, 7]);
  });
});

describe("walking", () => {
  /** Low ground, then a cliff at row 3 with stairs through it at column 2. */
  const terrace = () => {
    const world = new World(6);
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 6; col++)
        world.setTile(col, row, { kind: "land", level: row < 3 ? 2 : 1 });
    world.setTile(2, 3, { kind: "stairs", level: 1, towards: "-y" });
    return world;
  };

  test("a cliff stops you from below and from above", () => {
    for (const [y, dy] of [
      [4.5, -1],
      [1.5, 1],
    ] as const) {
      const world = terrace();
      const mage = new Walker(world, { x: 4.5, y });
      const level = mage.z;
      for (let i = 0; i < 60; i++) mage.update(1 / 30, { x: 0, y: dy });
      expect(mage.z).toBe(level);
    }
  });

  test("stairs carry you up smoothly", () => {
    const mage = new Walker(terrace(), { x: 2.5, y: 4.5 });
    let last = mage.z;
    for (let i = 0; i < 40; i++) {
      mage.update(1 / 30, { x: 0, y: -1 });
      expect(mage.z - last).toBeLessThan(0.2);
      last = mage.z;
    }
    expect(mage.z).toBe(2);
  });

  test("a path finds the stairs", () => {
    const mage = new Walker(terrace(), { x: 5.5, y: 4.5 });
    expect(mage.sendTo({ x: 5.5, y: 1.5 })).toEqual({ x: 5.5, y: 1.5 });
    arrive(mage);
    expect(mage.x).toBeCloseTo(5.5);
    expect(mage.y).toBeCloseTo(1.5);
    expect(mage.z).toBe(2);
  });

  test("one very slow frame cannot jump a cliff", () => {
    const mage = new Walker(terrace(), { x: 4.5, y: 4.5 });
    mage.update(2, { x: 0, y: -1 });
    expect(mage.z).toBe(1);
  });
});

describe("the island", () => {
  test("a tap picks the ground that is seen there", () => {
    for (const [x, y] of [
      [24.5, 31.5],
      [13.5, 13.5],
      [18.5, 20.5],
      [39.5, 19.5],
    ] as const) {
      const at = project(x, y, island.heightAt(x, y) ?? 0);
      const picked = island.pick(at.x, at.y);
      expect(picked?.x).toBeCloseTo(x);
      expect(picked?.y).toBeCloseTo(y);
    }
  });

  test.each([
    ["the hilltop", 13.5, 13.5, 3],
    ["the orchard over the bridge", 38.5, 13.5, 1],
    ["the garden", 30.5, 28.5, 1],
    ["the beach", 24.5, 40.5, 1],
  ] as const)("%s can be walked to", (_, x, y, level) => {
    const mage = new Walker(island, island.spawn);
    mage.sendTo({ x, y });
    arrive(mage);
    expect(Math.hypot(mage.x - x, mage.y - y)).toBeLessThan(0.1);
    expect(mage.z).toBe(level);
  });

  test("every place, and every door, can be walked to", () => {
    for (const { x, y } of [...PLACES, ...BUILDINGS.map(doorOf)]) {
      const end = findPath(island, island.spawn, { x, y }, Number.POSITIVE_INFINITY).at(-1);
      expect([x, y, end]).toEqual([x, y, { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 }]);
    }
  });

  test("the map covers the island, with every place on a mark of its own", () => {
    expect(MARKS * TILES_PER_MARK).toBe(island.size);
    const marks = PLACES.map(({ x, y }) => toMark(x, y)).map((m) => `${m.x},${m.y}`);
    expect(new Set(marks).size).toBe(PLACES.length);
  });

  test("the sea leads as near as it can and no further", () => {
    const end = findPath(island, island.spawn, { x: 24.5, y: 60.5 }).at(-1);
    expect(end && island.heightAt(end.x, end.y)).toBe(1);
  });

  test("a tap out at sea is given up on quickly", () => {
    const before = performance.now();
    for (let i = 0; i < 5; i++) findPath(island, { x: 24.5, y: 41.5 }, { x: 4.5, y: 50.5 });
    expect((performance.now() - before) / 5).toBeLessThan(150);
  });

  test("nothing but boats stands in water or on stairs", () => {
    for (const prop of island.props.filter((p) => !/^(boat|ship)$/.test(p.sprite)))
      expect(island.tile(Math.floor(prop.x), Math.floor(prop.y)).kind).toBe("land");
  });

  test("nothing and nobody is where a cliff comes down", () => {
    for (const { sprite, x, y } of island.props.filter(
      (p) =>
        !/^(cottage|house|town|warehouse|observatory|rampart|bastion|gatetower|shop|fence|boat|ship)/.test(
          p.sprite,
        ),
    ))
      expect([sprite, island.isBlocked(Math.floor(x), Math.floor(y))]).toEqual([sprite, false]);
    for (const { x, y } of [...PLACES, ...PEOPLE.filter((p) => !p.inside)])
      expect(island.heightAt(x, y)).not.toBeNull();
  });

  test("nothing grows wild in the garden beds", () => {
    const onSoil = island.props.filter((p) =>
      island.soil.has(Math.floor(p.x) + Math.floor(p.y) * island.size),
    );
    expect(onSoil.map((p) => p.sprite)).toEqual([]);
  });

  test("a shore or a cliff carries on from each tile into the next", () => {
    // The right-hand corners of one tile are the left-hand corners of its neighbour.
    for (let row = 0; row < island.size; row++)
      for (let col = 0; col < island.size; col++) {
        const [here, next] = [shoreAt(island, col, row), shoreAt(island, col + 1, row)];
        if (here && next) {
          expect([(here.mask >> 1) & 1, here.mask >> 3]).toEqual([
            next.mask & 1,
            (next.mask >> 2) & 1,
          ]);
          expect(here.kinds[1]).toBe(next.kinds[0]);
        }
        expect(here?.mask).not.toBe(15);
        expect(cliffsAt(island, col, row).length).toBeLessThan(3);
      }
  });
});
