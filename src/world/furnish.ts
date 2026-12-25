// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * A home for everybody: no two alike, and each always the same.
 *
 * Somebody lives in each, and what they like to do decides what stands in it.
 * The rest is chance, from the number of the house. Nothing is put where it
 * would close off a corner of the room.
 */

import type { Point } from "./iso";
import { FRONT, PAPERS, type PieceKind, RUGS, Room, TINTS } from "./room";

/** What each kind of household has, the things it cannot do without first. */
const HOUSEHOLDS: readonly (readonly PieceKind[])[] = [
  // Cooks.
  ["stove", "sink", "barrel", "shelf", "bed", "crate"],
  // Reads.
  ["shelf", "shelf", "globe", "bed", "shelf", "plant"],
  // Grows things.
  ["plant", "plant", "sink", "bed", "plant", "chest"],
  // Paints.
  ["easel", "bed", "easel", "chest", "plant", "stove"],
  // Likes a bath.
  ["bath", "sink", "plant", "chest", "bed", "shelf"],
  // Collects clocks.
  ["clock", "clock", "bed", "shelf", "stove", "clock"],
  // A family.
  ["bed", "bed", "stove", "chest", "sink", "shelf"],
  // Has been to sea.
  ["chest", "globe", "bed", "barrel", "crate", "stove"],
];

/** The same numbers every time, from one to start with. */
export function chance(seed: number): () => number {
  let at = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    at = (at + 0x6d2b79f5) | 0;
    let t = Math.imul(at ^ (at >>> 15), 1 | at);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Whether all the bare floor can still be walked to, and everything standing on it reached. */
export function isRoomy(room: Room): boolean {
  const open = (x: number, y: number) => room.hasFloor(x, y) && !room.pieceAt(x, y);
  const seen = new Set([`${room.entry.x},${room.entry.y}`]);
  const queue = [room.entry];
  for (let at = queue.pop(); at; at = queue.pop())
    for (const { x: dx, y: dy } of FRONT) {
      const next = { x: at.x + dx, y: at.y + dy };
      const key = `${next.x},${next.y}`;
      if (seen.has(key) || !open(next.x, next.y)) continue;
      seen.add(key);
      queue.push(next);
    }
  const squares = [...room.squares()];
  return (
    squares.every(({ x, y }) => !open(x, y) || seen.has(`${x},${y}`)) &&
    room.pieces.every((piece) =>
      squares.some(
        ({ x, y }) => open(x, y) && Math.abs(x - piece.col) < 2 && Math.abs(y - piece.row) < 2,
      ),
    )
  );
}

/** The home with this number. A big house has a bigger room than a small one. */
export function furnish(number: number, big: boolean): Room {
  const rng = chance(number);
  const pick = (count: number) => Math.floor(rng() * count);
  const shuffled = <T>(from: Iterable<T>): T[] =>
    [...from]
      .map((value) => ({ value, at: rng() }))
      .sort((a, b) => a.at - b.at)
      .map(({ value }) => value);

  const wide = (big ? 5 : 4) + pick(2);
  const deep = (big ? 4 : 3) + pick(2);
  const paper = PAPERS[(number * 3 + pick(2)) % PAPERS.length] ?? "home";
  const room = new Room(wide, deep, paper, false);
  room.dark = rng() < 0.4;
  const { entry } = room;
  // Some have a corner less.
  if (rng() < 0.4) {
    const cols = [...room.squares()].map((s) => s.x);
    const col = rng() < 0.5 ? Math.min(...cols) : Math.max(...cols);
    if (Math.abs(col - entry.x) > 1) room.remove(col, entry.y);
  }

  const doorway = { x: entry.x, y: entry.y - 1 };
  /** Put it there if it is in nobody's way. */
  const settle = (name: PieceKind, at: Point, turn?: number): boolean => {
    const place = room.placing(name, at.x, at.y, doorway);
    if (!place) return false;
    room.put({ ...place, turn: turn ?? place.turn, tint: pick(TINTS) });
    if (isRoomy(room)) return true;
    room.pieces.pop();
    return false;
  };
  const byWall = () =>
    shuffled(room.squares()).filter(
      ({ x, y }) => !room.hasFloor(x - 1, y) || !room.hasFloor(x, y - 1),
    );
  const stand = (name: PieceKind) => byWall().some((at) => settle(name, at));

  const wanted = HOUSEHOLDS[number % HOUSEHOLDS.length] ?? [];
  for (const name of wanted.slice(0, 2)) stand(name);
  stand("lamp");
  // Somewhere to sit, drawn up to a table where there is room for both.
  const table = shuffled(room.squares()).some((at) => {
    if (!settle("table", at)) return false;
    const seats = shuffled([0, 1, 2, 3]).filter((turn) => {
      const front = FRONT[turn] as Point;
      return settle("chair", { x: at.x - front.x, y: at.y - front.y }, turn);
    });
    if (!seats.length) room.pieces.pop();
    // One chair, or two: any more and there is no floor left.
    while (seats.length > 1 + (number % 2)) {
      room.pieces.pop();
      seats.pop();
    }
    return seats.length > 0;
  });
  if (!table) stand("chair");
  // As much of the rest as leaves it half empty.
  for (const name of wanted.slice(2)) if (room.pieces.length < room.floor.size * 0.42) stand(name);

  // A rug, where most of it shows.
  const bare = ({ x, y }: Point) =>
    [0, 1, 2, 3].filter((i) => !room.pieceAt(x + (i % 2), y + (i >> 1))).length;
  const spots = shuffled(room.squares())
    .filter(({ x, y }) => [1, 2, 3].every((i) => room.hasFloor(x + (i % 2), y + (i >> 1))))
    .sort((a, b) => bare(b) - bare(a));
  const spot = spots[0];
  if (spot && rng() < 0.8) room.rug = { ...spot, kind: (number + pick(2)) % RUGS };
  return room;
}
