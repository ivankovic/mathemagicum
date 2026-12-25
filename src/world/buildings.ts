// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** What people have built: where each stands, which way its door faces, and which windows light up. */

import type { Point } from "./iso";

interface Shape {
  /** Tiles along its front, and from its front to its back. */
  wide: number;
  deep: number;
  /** How far round, in tiles, if it is round. */
  round?: number;
  /** Lit windows on the front: how far along from the door, how far out, how high in units. */
  lights: readonly (readonly [number, number, number])[];
}

export type BuildingName =
  | "cottage"
  | "tower"
  | `house.${0 | 1 | 2 | 3}`
  | `town.${0 | 1 | 2 | 3}`
  | "warehouse"
  | "shop"
  | "clocktower"
  | "lighthouse"
  | "observatory";

export type HomeName = Extract<BuildingName, `house.${string}` | `town.${string}`>;

const TALL = [
  [-0.56, 1, 23],
  [0.56, 1, 51],
  [-0.56, 1, 79],
] as const;
const LOW = [
  [0.56, 1, 23],
  [-0.56, 1, 51],
] as const;

const SHAPES: Record<BuildingName, Shape> = {
  cottage: {
    wide: 3,
    deep: 3,
    lights: [
      [-0.69, 1.06, 23],
      [0.69, 1.06, 23],
    ],
  },
  // Tall, with a floor above.
  "house.0": {
    wide: 3,
    deep: 3,
    lights: [
      [-0.69, 1.06, 23],
      [0.69, 1.06, 51],
      [0, 1.06, 51],
    ],
  },
  // Long and low, under thatch.
  "house.1": {
    wide: 4,
    deep: 3,
    lights: [
      [-1.16, 1.06, 23],
      [0.69, 1.06, 23],
    ],
  },
  // Small.
  "house.2": { wide: 2, deep: 2, lights: [[0.56, 0.94, 23]] },
  "house.3": {
    wide: 3,
    deep: 3,
    lights: [
      [0.62, 1, 23],
      [-0.62, 1, 51],
    ],
  },
  tower: {
    wide: 3,
    deep: 3,
    round: 0.85,
    lights: [
      [0, 0.8, 58],
      [-0.2, 0.72, 104],
      [0.32, 0.66, 104],
    ],
  },
  // The city's: narrow and tall. The first two are a floor taller.
  "town.0": { wide: 2, deep: 2, lights: TALL },
  "town.1": { wide: 2, deep: 2, lights: [...TALL].reverse().slice(1) },
  "town.2": { wide: 2, deep: 2, lights: LOW },
  "town.3": { wide: 2, deep: 2, lights: LOW.slice(1) },
  warehouse: { wide: 4, deep: 3, lights: [[1.25, 1.06, 23]] },
  shop: {
    wide: 3,
    deep: 3,
    lights: [
      [-0.69, 1.06, 23],
      [0.69, 1.06, 23],
    ],
  },
  clocktower: { wide: 3, deep: 3, round: 0.85, lights: [[0, 0.62, 52]] },
  lighthouse: {
    wide: 3,
    deep: 3,
    round: 0.95,
    lights: [
      [0, 0.4, 131],
      [0.3, 0.3, 131],
      [-0.3, 0.3, 131],
    ],
  },
  observatory: {
    wide: 3,
    deep: 3,
    lights: [
      [0.7, 1.25, 23],
      [-0.7, 1.25, 23],
    ],
  },
};

export interface Building extends Point {
  name: BuildingName;
  /** The way the door faces: 0 to +y, 1 to +x, which are the two sides that can be seen. */
  turn: 0 | 1;
  /** Which of its kind it is: every home has its own number, and each warehouse. */
  number?: number;
}

export const COTTAGE: Building = { name: "cottage", x: 24.5, y: 26.5, turn: 0 };
export const TOWER: Building = { name: "tower", x: 43.5, y: 33.5, turn: 0 };

/** Vera's, across the lane from the well. */
export const SHOP: Building = { name: "shop", x: 21.5, y: 38.5, turn: 1 };

export const CLOCK: Building = { name: "clocktower", x: 104.5, y: 90.5, turn: 0 };

/** Houses side by side, taking turns at how they look. */
const street = (y: number, along: readonly number[], kinds: readonly (0 | 1 | 2 | 3)[]) =>
  along.map(
    (x, i): Building => ({
      name: `town.${kinds[i % kinds.length] ?? 0}`,
      x,
      y,
      turn: 0,
    }),
  );

const ALL: readonly Building[] = [
  COTTAGE,
  TOWER,
  SHOP,
  // On the way from the well to the square.
  { name: "house.2", x: 29, y: 37, turn: 1 },
  // Round the square, on the two sides that do not hide it.
  { name: "house.0", x: 37.5, y: 36.5, turn: 0 },
  { name: "house.1", x: 34.5, y: 43, turn: 1 },
  { name: "house.3", x: 49.5, y: 37.5, turn: 0 },
  // The lane east, and the lane to the shore.
  { name: "house.1", x: 55, y: 39.5, turn: 0 },
  { name: "house.3", x: 38.5, y: 49.5, turn: 1 },
  { name: "house.2", x: 48, y: 50, turn: 0 },
  // The port: stores along the quay, and homes behind them.
  { name: "warehouse", x: 51, y: 100.5, turn: 0 },
  { name: "house.2", x: 56, y: 101, turn: 0 },
  { name: "warehouse", x: 63, y: 100.5, turn: 0 },
  { name: "house.3", x: 68.5, y: 100.5, turn: 0 },
  { name: "house.1", x: 51, y: 93.5, turn: 0 },
  { name: "house.0", x: 64.5, y: 89.5, turn: 0 },
  { name: "lighthouse", x: 43.5, y: 104.5, turn: 0 },
  // The city: streets of houses either side of the road between the gates.
  CLOCK,
  ...street(83, [94, 96, 98, 110, 112, 114], [0, 1]),
  ...street(89, [91, 93, 95, 114, 116, 118], [3, 2, 0]),
  ...street(100, [91, 93, 95, 97, 111, 113, 115, 117], [2, 3]),
  { name: "observatory", x: 102.5, y: 25.5, turn: 0 },
];

/** Somebody lives there. Nobody shares the look of their house, or what is in it. */
export const isHome = (name: BuildingName): name is HomeName => /^(house|town)/.test(name);

const numbered = (all: readonly Building[], ours: (name: BuildingName) => boolean) =>
  all.map((b) => (ours(b.name) ? { ...b, number: all.filter((o) => ours(o.name)).indexOf(b) } : b));

export const BUILDINGS: readonly Building[] = numbered(
  numbered(ALL, isHome),
  (name) => name === "warehouse",
);

export const buildingSprite = ({ name, turn, number }: Building): string => {
  if (number !== undefined) return `${name}.${turn}.${number}`;
  return name === "shop" ? `${name}.${turn}` : name;
};

export const roundOf = ({ name }: Building): number => SHAPES[name].round ?? 0;

/** A spot told from a building's middle: along its front, and out from it. */
const from = ({ x, y, turn }: Building, along: number, out: number): Point =>
  turn ? { x: x + out, y: y - along } : { x: x + along, y: y + out };

/** Where to stand to be at its door. */
export const doorOf = (building: Building): Point =>
  from(building, 0, SHAPES[building.name].deep / 2 + 0.5);

/** Whether somebody here is right up against its door, or its wall there. */
export function isAtDoor(building: Building, { x, y }: Point): boolean {
  const { deep, round } = SHAPES[building.name];
  const [dx, dy] = [x - building.x, y - building.y];
  const [along, out] = building.turn ? [dy, dx] : [dx, dy];
  // As near as half her own width lets her come, and a little over.
  return Math.abs(along) < (round ? 0.4 : 0.65) && out > 0 && out < (round ?? deep / 2) + 0.36;
}

/** Its lit windows, each with its height in units. */
export const lightsOf = (building: Building): (Point & { z: number })[] =>
  SHAPES[building.name].lights.map(([along, out, z]) => ({ ...from(building, along, out), z }));

/** The tiles it stands on. */
export function groundOf(building: Building): Point[] {
  const { wide, deep } = SHAPES[building.name];
  const [cols, rows] = building.turn ? [deep, wide] : [wide, deep];
  const [left, top] = [building.x - cols / 2, building.y - rows / 2];
  return Array.from({ length: cols * rows }, (_, i) => ({
    x: left + (i % cols),
    y: top + Math.floor(i / cols),
  }));
}
