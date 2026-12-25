// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Everybody who has nothing to give, and is only there because people live
 * here. Each is somebody: no face is met twice, in the street or at home.
 */

import { BUILDINGS, isHome } from "./buildings";

/** What somebody does decides what they wear. */
export type Trade =
  | "cook"
  | "reader"
  | "gardener"
  | "painter"
  | "bather"
  | "clockmaker"
  | "parent"
  | "sailor"
  | "child"
  | "elder"
  | "guard"
  | "farmer"
  | "town";

export interface Folk {
  /** Also the name of their pictures. */
  id: string;
  trade: Trade;
  x: number;
  y: number;
}

const OUT: readonly (readonly [Trade, number, number])[] = [
  // The village, and the fields round it.
  ["child", 26.5, 34.5],
  ["elder", 40.5, 44.5],
  ["town", 46.5, 43.5],
  ["child", 44.5, 46.5],
  ["farmer", 52.5, 41.5],
  ["farmer", 57.5, 47.5],
  // The road, the grove and the way up the mountain.
  ["elder", 32.5, 82.5],
  ["town", 72.5, 72.5],
  ["farmer", 88.5, 60.5],
  // The port.
  ["sailor", 61.5, 104.5],
  ["sailor", 50.5, 109.5],
  ["parent", 54.5, 96.5],
  ["sailor", 65.5, 109.5],
  ["child", 53.5, 104.5],
  // The city, with somebody at each of its gates.
  ["guard", 88.5, 91.5],
  ["guard", 105.5, 105.5],
  ["cook", 93.5, 86.5],
  ["town", 96.5, 92.5],
  ["reader", 101.5, 98.5],
  ["child", 107.5, 99.5],
  ["parent", 112.5, 86.5],
  ["elder", 114.5, 97.5],
  ["painter", 104.5, 86.5],
  ["town", 99.5, 102.5],
];

export const FOLK: readonly Folk[] = OUT.map(([trade, x, y], i) => ({
  ...{ id: `folk.${i}`, trade, x, y },
}));

/** As the households are in `furnish.ts`, so that each is dressed for what is in the house. */
const AT_HOME = [
  "cook",
  "reader",
  "gardener",
  "painter",
  "bather",
  "clockmaker",
  "parent",
  "sailor",
] as const;

/** Who lives in the home with this number. */
export const residentOf = (home: number): { id: string; trade: Trade } => ({
  id: `home.${home}`,
  trade: AT_HOME[home % AT_HOME.length] as Trade,
});

export const RESIDENTS = BUILDINGS.filter((b) => isHome(b.name)).map((b) =>
  residentOf(b.number ?? 0),
);
