// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The four far places. Each is laid out by a rule of its own, so that none is
 * just a bigger village: the mountain by height, the city by its streets
 * inside a wall, the port along its quay, the grove round its tree.
 */

import type { Point } from "./iso";
import type { World } from "./world";

export const within = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;

export type Add = (sprite: string, x: number, y: number, radius?: number) => void;

// ---------------------------------------------------------------- the mountain

/** Its steps from the top down: how high, how far north, and how wide each way. */
const TERRACES = [
  [6, 26.5, 10, 7.8],
  [5, 28, 15.2, 11.9],
  [4, 29, 20.3, 16],
  [3, 30, 25.4, 20.4],
  [2, 31, 30.5, 24.8],
] as const;
export const SUMMIT = { x: 103, y: 26 };

/** How high the mountain stands here, or nothing where it does not. */
export function mountainAt(x: number, y: number): number {
  for (const [level, cy, rx, ry] of TERRACES) {
    const angle = Math.atan2(y - cy, x - SUMMIT.x);
    const sway = 1 + 0.035 * Math.sin(angle * 5 + level * 0.7) + 0.02 * Math.sin(angle * 9);
    if (within(x, y, SUMMIT.x, cy, rx * sway, ry * sway)) return level;
  }
  return 0;
}

/** Where the stairs up each step are, from the bottom: they go to and fro. */
const CLIMB = [95, 108, 97, 108, 102] as const;

/**
 * Two tiles of stairs up through the south edge of whatever stands at `level + 1`,
 * with that edge made straight on either side of them. The answer is the way up.
 */
export function ramp(world: World, col: number, level: number, from: number): [Point, Point] {
  let top = from;
  const highAt = (row: number) => {
    const tile = world.tile(col, row);
    return tile.kind === "land" && tile.level > level;
  };
  while (!highAt(top)) top--;
  for (let c = col - 1; c <= col + 2; c++)
    for (let r = top - 2; r <= top + 3; r++)
      world.setTile(c, r, { kind: "land", level: r <= top ? level + 1 : level });
  for (const c of [col, col + 1])
    world.setTile(c, top + 1, { kind: "stairs", level, towards: "-y" });
  return [
    { x: col + 1, y: top + 3 },
    { x: col + 1, y: top - 0.5 },
  ];
}

/** The stairs, and the path that joins them, from the mountain's foot to the dome's door. */
export function climb(world: World): Point[] {
  const way = CLIMB.flatMap((col, i) => ramp(world, col, i + 1, 62));
  return [{ x: 90, y: 66 }, { x: 95, y: 61 }, ...way, { x: SUMMIT.x, y: SUMMIT.y + 3 }];
}

// -------------------------------------------------------------------- the city

export const CITY = { x: 104.5, y: 92.5 };

/** Not round and not square: flat sides with the corners taken off. */
export const inCity = (x: number, y: number, spare = 0): boolean =>
  (Math.abs(x - CITY.x) / (17.6 + spare)) ** 4 + (Math.abs(y - CITY.y) / (15.4 + spare)) ** 4 < 1;

/** Left as grass among the paving. */
const PARKS = [
  [92.5, 95.2, 4.2, 1.6],
  [115, 92.2, 3.6, 1.3],
] as const;

export const isPaved = (x: number, y: number): boolean =>
  (inCity(x, y, -0.6) && !PARKS.some(([cx, cy, rx, ry]) => within(x, y, cx, cy, rx, ry))) ||
  onQuay(x, y);

const BESIDE = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

export function buildCity(world: World, add: Add): void {
  const inside = (c: number, r: number) => inCity(c + 0.5, r + 0.5);
  const key = (c: number, r: number) => c + r * world.size;
  const wall = new Set<number>();
  const [left, right, top, bottom] = [84, 125, 74, 111];
  for (let r = top; r <= bottom; r++)
    for (let c = left; c <= right; c++) {
      if (!inside(c, r)) continue;
      let edge = false;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) edge ||= !inside(c + dx, r + dy);
      if (edge) wall.add(key(c, r));
    }

  // The gates go in the middle of the north, south and west sides.
  const [midCol, midRow] = [Math.floor(CITY.x), Math.floor(CITY.y)];
  const first = (from: number, step: number, test: (at: number) => boolean) => {
    let at = from;
    while (!test(at)) at += step;
    return at;
  };
  const gates = new Set<number>();
  for (const row of [
    first(top, 1, (r) => inside(midCol, r)),
    first(bottom, -1, (r) => inside(midCol, r)),
  ]) {
    add("arch.0", midCol + 0.5, row + 0.5);
    for (let c = midCol - 2; c <= midCol + 2; c++) gates.add(key(c, row));
    for (const c of [midCol - 2, midCol + 2]) {
      world.block(c, row);
      add("gatetower", c + 0.5, row + 0.5);
    }
  }
  const west = first(left, 1, (c) => inside(c, midRow));
  add("arch.1", west + 0.5, midRow + 0.5);
  for (let r = midRow - 2; r <= midRow + 2; r++) gates.add(key(west, r));
  for (const r of [midRow - 2, midRow + 2]) {
    world.block(west, r);
    add("gatetower", west + 0.5, r + 0.5);
  }

  const bastions: Point[] = [];
  for (const at of wall) {
    if (gates.has(at)) continue;
    const [c, r] = [at % world.size, Math.floor(at / world.size)];
    world.block(c, r);
    const mask = BESIDE.reduce(
      (bits, [dx, dy], i) => bits | (wall.has(key(c + dx, r + dy)) ? 1 << i : 0),
      0,
    );
    add(`rampart.${mask}`, c + 0.5, r + 0.5);
    const straight = mask === 5 || mask === 10;
    if (straight || bastions.some((b) => Math.hypot(b.x - c, b.y - r) < 6)) continue;
    bastions.push({ x: c, y: r });
    add("bastion", c + 0.5, r + 0.5);
  }

  add("fountain", CITY.x, CITY.y + 5, 1.15);
  for (const [x, y] of [
    [99.5, 91.5],
    [109.5, 91.5],
    [99.5, 97.5],
    [109.5, 97.5],
    [101.5, 85.5],
    [107.5, 85.5],
    [101.5, 103.5],
    [107.5, 103.5],
    [90.5, 93.5],
    [92.5, 85.5],
    [116.5, 85.5],
    [113.5, 102.5],
    [95.5, 102.5],
  ] as const)
    add("lamp", x, y, 0.12);
  for (const [x, y, tree] of [
    [90.5, 95.5, 1],
    [94.5, 95.5, 3],
    [113.5, 92.5, 1],
    [117.5, 92.5, 4],
    [99.5, 94.5, 0],
    [109.5, 94.5, 0],
  ] as const)
    add(`oak.${tree}`, x, y, 0.2);
}

// -------------------------------------------------------------------- the port

/** The quay: a straight front to the sea, with the piers off it. */
const QUAY = { left: 47, right: 71, top: 103, edge: 106 };
export const PIERS = [50, 57, 65] as const;

const onQuay = (x: number, y: number): boolean =>
  x >= QUAY.left && x <= QUAY.right && y >= QUAY.top && y <= QUAY.edge;

/** Dug out in front of the quay, so that ships can come up to it. */
export const isHarbour = (x: number, y: number): boolean =>
  x > QUAY.left && x < QUAY.right + 6 && y > QUAY.edge;

export function buildPort(world: World, add: Add): void {
  for (const col of PIERS)
    for (let row = QUAY.edge; row < QUAY.edge + 7; row++)
      world.setTile(col, row, { kind: "bridge", level: 1 });
  const afloat = (sprite: string, x: number, y: number) =>
    world.props.push({ sprite, x, y, level: 11 / 16 });
  afloat("ship", 61.5, 110.5);
  afloat("boat", 52.5, 108.5);
  afloat("boat", 48.2, 110.5);
  afloat("boat", 67.5, 109.5);
  for (const [sprite, x, y] of [
    ["crate", 48.5, 104.5],
    ["crate", 49.5, 103.5],
    ["barrel", 53.5, 105.4],
    ["barrel", 54.3, 104.6],
    ["barrel", 62.5, 103.5],
    ["crate", 63.5, 105.4],
    ["barrel", 68.5, 104.5],
    ["crate", 69.4, 103.6],
  ] as const)
    add(sprite, x, y, 0.3);
  for (const [x, y] of [
    [60.5, 105.3],
    [67, 105.3],
  ] as const)
    add("nets", x, y, 0.4);
  for (const [x, y] of [
    [52.5, 103.5],
    [58.5, 97.5],
    [64.5, 103.5],
    [70.5, 105.5],
    [53.5, 95.5],
  ] as const)
    add("lamp", x, y, 0.12);
}

// ------------------------------------------------------------------- the grove

export const TREE: Point = { x: 24.5, y: 80.5 };

/** What has grown up round the great tree. */
export const BRAMBLES = [
  [26, 80],
  [26, 82],
  [24, 83],
  [22, 82],
  [22, 80],
  [23, 78],
] as const;

export function buildGrove(world: World, add: Add): void {
  add("great-tree", TREE.x, TREE.y, 0.85);
  for (const [x, y] of BRAMBLES) {
    add("bramble", x + 0.5, y + 0.5, 0.3);
    Object.assign(world.props.at(-1) ?? {}, { clearable: true });
  }
  const ring = 14;
  for (let i = 0; i < ring; i++) {
    const angle = ((i + 0.5) / ring) * Math.PI * 2;
    const spot = (v: number) => Math.round(v * 16) / 16;
    add(
      "glowcaps",
      spot(TREE.x + Math.cos(angle) * 5.2),
      spot(TREE.y + Math.sin(angle) * 5.2),
      0.2,
    );
  }
  // Two stones, where the path comes in.
  add("rock.3", 28.5, 73.5, 0.3);
  add("rock.3", 31.5, 75.5, 0.3);
}

/** How deep in the grove's shade a spot is, 0 to 1. It is never quite day in there. */
export const shadeAt = (x: number, y: number): number =>
  Math.max(0, Math.min(1, (17 - Math.hypot(x - TREE.x, y - TREE.y)) / 9));
