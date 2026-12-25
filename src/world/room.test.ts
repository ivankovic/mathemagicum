// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { Room, TO_UNPACK, buildCottage, squaresOf } from "./room";
import { Walker } from "./walker";

const DOOR = { x: 9, y: 10 };

describe("the house", () => {
  test("is found with everything standing on floor, and nothing on anything else", () => {
    const room = buildCottage();
    const taken = room.pieces.flatMap(squaresOf).map((s) => `${s.x},${s.y}`);
    expect(new Set(taken).size).toBe(taken.length);
    for (const { x, y } of room.pieces.flatMap(squaresOf)) expect(room.hasFloor(x, y)).toBe(true);
    expect(room.pieceAt(room.entry.x, room.entry.y)).toBeUndefined();
  });

  test("has somewhere for each thing that is waiting to be unpacked", () => {
    const room = buildCottage();
    for (const name of TO_UNPACK) {
      const place = [...room.squares()]
        .map((s) => room.placing(name, s.x, s.y, DOOR))
        .find((p) => p);
      expect(place).toBeTruthy();
      if (place) room.put(place);
    }
  });

  test("grows only from its own edge, and never over the doorstep", () => {
    const room = new Room();
    expect(room.canBuild(12, 8)).toBe(true);
    expect(room.canBuild(13, 8)).toBe(false);
    expect(room.canBuild(8, 8)).toBe(false);
    expect(room.canBuild(room.mat.x, room.mat.y)).toBe(false);
    room.build(12, 8);
    expect(room.canBuild(13, 8)).toBe(true);
    expect(room.heightAt(12.5, 8.5)).toBe(0);
  });

  test("a square cannot be taken up from under anything, or if it would cut the house in two", () => {
    const room = buildCottage();
    expect(room.canRemove(7, 7, DOOR)).toBe(false);
    expect(room.canRemove(DOOR.x, DOOR.y, { x: 8, y: 9 })).toBe(false);
    expect(room.canRemove(7, 10, { x: 7, y: 10 })).toBe(false);
    expect(room.canRemove(7, 10, DOOR)).toBe(true);
    room.build(12, 10);
    room.build(13, 10);
    expect(room.canRemove(12, 10, DOOR)).toBe(false);
    expect(room.canRemove(13, 10, DOOR)).toBe(true);
  });

  test("a rectangle is built outwards from the wall it touches, and rehearsing changes nothing", () => {
    const room = new Room();
    const squares = [14, 13, 12].flatMap((x) => [8, 9].map((y) => ({ x, y })));
    const before = [room.version, room.floor.size];
    const order = room.inOrder(squares, "plus", DOOR);
    expect(order).toHaveLength(6);
    expect(order[0]?.x).toBe(12);
    expect([room.version, room.floor.size]).toEqual(before);
    for (const { x, y } of order) {
      expect(room.canBuild(x, y)).toBe(true);
      room.build(x, y);
    }
    expect(room.inOrder(squares, "minus", DOOR)).toHaveLength(6);
  });

  test("a full wall never hides floor behind it", () => {
    const room = new Room();
    expect([...room.squares()].flatMap((s) => room.wallsOf(s.x, s.y)).some((w) => w.low)).toBe(
      false,
    );
    // A wing coming back up past the room leaves a gap with floor on its far side.
    for (const [x, y] of [
      [12, 10],
      [13, 10],
      [13, 9],
    ] as const)
      room.build(x, y);
    expect(room.wallsOf(13, 9)).toContainEqual({ side: 0, low: true });
  });

  test("furniture stands in the way, turns where there is room, and keeps the door clear", () => {
    const room = new Room();
    const bed = room.placing("bed", 7, 7, DOOR);
    expect(bed).toEqual({ name: "bed", col: 7, row: 7, turn: 0 });
    if (bed) room.put(bed);
    expect([room.isOpen(7, 7), room.isOpen(7, 8), room.isOpen(8, 7)]).toEqual([false, false, true]);
    const piece = room.pieces[0];
    if (!piece) throw new Error("no bed");
    expect(room.turnRound(piece, DOOR)).toBe(true);
    expect(squaresOf(piece)).toEqual([
      { x: 7, y: 7 },
      { x: 8, y: 7 },
    ]);
    expect(room.placing("chair", DOOR.x, DOOR.y, { x: 7, y: 9 })).toBeNull();
    // With only its far half on floor, a bed is moved back to where it fits.
    expect(room.placing("bed", 11, 10, DOOR)).toEqual({ name: "bed", col: 11, row: 9, turn: 0 });
  });

  test("somebody can walk to every piece, and to the mat", () => {
    const room = buildCottage();
    for (const at of [...room.pieces.flatMap(squaresOf), room.mat]) {
      const who = new Walker(room, room.spawn);
      const end = who.sendTo({ x: at.x + 0.5, y: at.y + 0.5 });
      const there = end ?? who;
      expect(Math.hypot(there.x - at.x - 0.5, there.y - at.y - 0.5)).toBeLessThan(1.7);
    }
  });
});
