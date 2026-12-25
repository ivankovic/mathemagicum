// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** What is behind every door: how big each room is, what it is made of, and what stands in it. */

import { type Building, type BuildingName, type HomeName, isHome } from "./buildings";
import { furnish } from "./furnish";
import { type PieceKind, Room, type Style, buildCottage } from "./room";

/** A piece, the far corner of where it stands, and which way it faces: 0 is to +y. */
type Standing = readonly [PieceKind, number, number, number];

interface Interior {
  /** Squares across and back. The door is always at column 9, row 10. */
  wide: number;
  deep: number;
  style: Style;
  pieces: readonly Standing[];
}

const INTERIORS: Record<Exclude<BuildingName, "cottage" | HomeName>, Interior> = {
  // Vera's: one of everything she sells, and she behind the counter.
  shop: {
    wide: 7,
    deep: 5,
    style: "rose",
    pieces: [
      ["bath", 6, 6, 0],
      ["sink", 7, 6, 0],
      ["shelf", 8, 6, 0],
      ["shelf", 9, 6, 0],
      ["lamp", 10, 6, 0],
      ["stove", 11, 6, 0],
      ["bed", 12, 6, 0],
      ["counter", 8, 8, 0],
      ["till", 9, 8, 0],
      ["counter", 10, 8, 0],
      ["plant", 6, 9, 0],
      ["crate", 6, 10, 0],
      ["chair", 11, 10, 1],
      ["table", 12, 10, 0],
    ],
  },
  warehouse: {
    wide: 7,
    deep: 4,
    style: "timber",
    pieces: [
      ["crate", 6, 7, 0],
      ["crate", 7, 7, 0],
      ["barrel", 8, 7, 0],
      ["lamp", 9, 7, 0],
      ["barrel", 10, 7, 0],
      ["crate", 11, 7, 0],
      ["crate", 12, 7, 0],
      ["crate", 6, 8, 0],
      ["barrel", 12, 8, 0],
      ["barrel", 6, 10, 0],
      ["crate", 12, 10, 0],
    ],
  },
  // Anton's: everything there is to measure, and to measure with.
  tower: {
    wide: 4,
    deep: 4,
    style: "stone",
    pieces: [
      ["shelf", 7, 7, 0],
      ["easel", 8, 7, 0],
      ["lamp", 9, 7, 0],
      ["globe", 10, 7, 0],
      ["table", 7, 9, 0],
      ["chair", 8, 9, 3],
    ],
  },
  clocktower: {
    wide: 4,
    deep: 4,
    style: "stone",
    pieces: [
      ["works", 7, 7, 0],
      ["works", 8, 7, 0],
      ["lamp", 9, 7, 0],
      ["shelf", 10, 7, 0],
      ["chair", 9, 9, 1],
      ["table", 10, 9, 0],
    ],
  },
  lighthouse: {
    wide: 3,
    deep: 3,
    style: "stone",
    pieces: [
      ["bed", 8, 8, 0],
      ["lamp", 9, 8, 0],
      ["barrel", 10, 8, 0],
      ["chair", 10, 10, 3],
    ],
  },
  observatory: {
    wide: 6,
    deep: 4,
    style: "stone",
    pieces: [
      ["shelf", 6, 7, 0],
      ["shelf", 7, 7, 0],
      ["lamp", 8, 7, 0],
      ["globe", 11, 7, 0],
      ["telescope", 9, 8, 0],
      ["easel", 6, 9, 0],
      ["chair", 10, 10, 1],
      ["table", 11, 10, 0],
    ],
  },
};

/** What stands otherwise in the second store along the quay. */
const OTHER_STORE: readonly Standing[] = [
  ["barrel", 6, 7, 0],
  ["barrel", 7, 7, 0],
  ["crate", 9, 7, 0],
  ["lamp", 10, 7, 0],
  ["chest", 12, 7, 0],
  ["barrel", 6, 8, 0],
  ["crate", 8, 7, 0],
  ["crate", 12, 8, 0],
  ["crate", 6, 10, 0],
  ["barrel", 7, 10, 0],
];

/** The room behind a building's door, as it is found. */
export function buildRoom(building: Building): Room {
  const { name, number = 0 } = building;
  if (name === "cottage") return buildCottage();
  if (isHome(name)) return furnish(number, name.startsWith("house") && name !== "house.2");
  const { wide, deep, style, pieces } = INTERIORS[name];
  const room = new Room(wide, deep, style, false);
  for (const [name, col, row, turn] of number ? OTHER_STORE : pieces)
    room.put({ name, col, row, turn });
  if (name === "shop") room.rug = { x: 8, y: 9, kind: 1 };
  return room;
}
