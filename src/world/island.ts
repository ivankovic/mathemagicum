// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The island: laid out by hand, and planted by a fixed seed. */

import { BUILDINGS, buildingSprite, doorOf, groundOf, roundOf } from "./buildings";
import type { Point } from "./iso";
import { BED, PLACES } from "./places";
import {
  TREE,
  buildCity,
  buildGrove,
  buildPort,
  climb,
  inCity,
  isHarbour,
  isPaved,
  mountainAt,
  within,
} from "./regions";
import { cliffsAt, shoreAt } from "./terrain";
import { RIPE, World } from "./world";

const SIZE = 144;

function random(col: number, row: number, seed: number): number {
  let h = Math.imul(col, 374761393) ^ Math.imul(row, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

type Line = readonly (readonly [number, number])[];

/** Footpaths, as bends in tile coordinates. */
const PATHS: readonly Line[] = [
  [
    [24.5, 28.5],
    [24.5, 31.5],
    [20, 31],
    [18, 27],
    [18, 20],
    [14, 18.5],
    [14, 13.5],
  ],
  [
    [24.5, 31.5],
    [31, 32],
    [37, 28],
    [39.5, 24],
    [39.5, 15.5],
    [36.5, 15],
  ],
  [
    [24.5, 31.5],
    [25.5, 36],
    [24.5, 43],
  ],
  [
    [18, 27],
    [14, 30],
    [12.5, 32.5],
  ],
  // Up to the door of the shop.
  [
    [24.8, 38.5],
    [23.6, 38.5],
  ],
  // To the village square, and up to the tower.
  [
    [31, 32],
    [31.5, 38],
    [38, 40.5],
    [42.5, 42],
    [44, 40],
    [44, 38],
  ],
  // The lane east.
  [
    [44, 42],
    [50, 41],
    [55, 42.5],
    [59, 42],
  ],
  // The lane out to the south, and on to the port.
  [
    [42.5, 43],
    [42, 49],
    [43, 53],
    [48, 53.5],
    [49, 60],
    [52, 72],
    [58, 86],
    [59.5, 97],
    [59, 104],
  ],
  // The high road, over the river and round to the city's north gate.
  [
    [59, 42],
    [66, 49],
    [70, 60],
    [71, 72.5],
    [84, 72.5],
    [94, 71.5],
    [104.5, 73],
    [104.5, 80],
  ],
  // The low road, from the port to its west gate; and out of the south one to the shore.
  [
    [59.5, 96],
    [68, 93.5],
    [78, 93.5],
    [90, 92.5],
  ],
  [
    [104.5, 104],
    [104.5, 112],
    [99, 115],
  ],
  // Into the grove, from the village and from the port.
  [
    [43, 53],
    [38, 61],
    [31, 70],
    [28, 77],
  ],
  [
    [32, 70],
    [41, 84],
    [58, 91],
  ],
  [
    [86, 72.5],
    [90, 66],
  ],
  // Over the second bridge, to the standing stones.
  [
    [50, 41],
    [52.5, 35],
    [51, 28],
    [52.5, 23],
    [52.5, 17.5],
    [57, 16.5],
    [57, 15],
  ],
];

function distanceTo(line: Line, x: number, y: number): number {
  let least = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1] ?? [0, 0];
    const [bx, by] = line[i] ?? [0, 0];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    least = Math.min(least, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return least;
}

/** The land is all of these run together: where each is, and how far it goes each way. */
const LAND = [
  [24, 24, 19.4, 19.4],
  [45, 45, 16, 16],
  [52.5, 21.5, 15.5, 15.5],
  [38, 61, 15, 12],
  [23, 80, 19, 19],
  [78, 64, 24, 20],
  [103, 33, 37, 29.5],
  [105, 92, 31, 26],
  [59, 88, 22, 21],
  [78, 94, 14, 14],
  [43.5, 104.5, 5.5, 5.5],
] as const;

const onLand = (x: number, y: number) =>
  LAND.some(([cx, cy, rx, ry]) => {
    const angle = Math.atan2(y - cy, x - cx);
    const sway = Math.sin(angle * 3 + 1) * 1.2 + Math.sin(angle * 7) * 0.7;
    return Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1 + sway / Math.min(rx, ry);
  });

const inPond = (x: number, y: number, spare = 0) =>
  within(x, y, 34.5, 19.5, 3.4 + spare, 2.8 + spare);

/** Out of the pond's stream and north to the sea; and down off the mountain to the port. */
const RIVERS: readonly Line[] = [
  [
    [59, 18.6],
    [65, 15],
    [69, 8],
    [69, -4],
  ],
  [
    [83, 62],
    [78, 67],
    [76, 76],
    [77.5, 86],
    [74.5, 96],
    [74.5, 114],
  ],
];
const inTarn = (x: number, y: number, spare = 0) =>
  within(x, y, 83.5, 62, 3.6 + spare, 2.4 + spare);

/** The stream is straight under the first bridge, and winds after it. */
function inRiver(x: number, y: number, spare = 0): boolean {
  if (RIVERS.some((line) => distanceTo(line, x, y) < 1.5 + spare) || inTarn(x, y, spare))
    return true;
  if (x <= 35 || x > 60) return false;
  const middle = 20 + (x > 42 ? Math.sin((x - 42) / 4) * 1.6 : 0);
  return Math.abs(y - middle) < (x > 42 ? 1.5 : 1) + spare;
}

/** Bridges: the row or column each keeps to, and between where and where. */
const BRIDGES = [
  { col: 39, from: 14, to: 28 },
  { col: 52, from: 14, to: 28 },
  { row: 72, from: 70, to: 84 },
  { row: 93, from: 68, to: 82 },
] as const;

/** 0 for water, otherwise how many levels up the ground is. */
function levelOf(col: number, row: number): number {
  const [x, y] = [col + 0.5, row + 0.5];
  if (!onLand(x, y) || inPond(x, y) || inRiver(x, y) || isHarbour(x, y)) return 0;
  const mountain = mountainAt(x, y);
  if (mountain) return mountain;
  // Straight edges where the stairs go up.
  if (col >= 16 && col <= 19 && row >= 19 && row <= 24) return row <= 21 ? 2 : 1;
  if (col >= 12 && col <= 15 && row >= 14 && row <= 19) return row <= 16 ? 3 : 2;
  if (col >= 42 && col <= 45 && row >= 34 && row <= 39) return row <= 36 ? 2 : 1;
  if (col >= 55 && col <= 58 && row >= 11 && row <= 16) return row <= 13 ? 2 : 1;
  // The tower's rise, and the hill with the stones on it.
  if (within(x, y, 44, 33.5, 4.6, 3.7) || within(x, y, 57, 11.5, 4.4, 3.4)) return 2;
  if (within(x, y, 13.5, 12.5, 4.6, 4.4)) return 3;
  return within(x, y, 16, 15, 9, 7.6) ? 2 : 1;
}

export function buildIsland(): World {
  const world = new World(SIZE);
  Object.assign(world.spawn, { x: 24.5, y: 30.5 });
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const level = levelOf(col, row);
      if (level) world.setTile(col, row, { kind: "land", level });
    }
  for (const col of [17, 18]) world.setTile(col, 22, { kind: "stairs", level: 1, towards: "-y" });
  for (const col of [13, 14]) world.setTile(col, 17, { kind: "stairs", level: 2, towards: "-y" });
  for (const col of [43, 44]) world.setTile(col, 37, { kind: "stairs", level: 1, towards: "-y" });
  for (const col of [56, 57]) world.setTile(col, 14, { kind: "stairs", level: 1, towards: "-y" });
  for (const bridge of BRIDGES)
    for (let at = bridge.from; at < bridge.to; at++) {
      const [col, row] = "col" in bridge ? [bridge.col, at] : [at, bridge.row];
      if (world.tile(col, row).kind === "water")
        world.setTile(col, row, {
          kind: "bridge",
          level: 1,
          ...("row" in bridge ? { along: "x" } : {}),
        });
    }
  const way = climb(world);

  // Water with shore at every corner would have no room to be water.
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++)
      if (shoreAt(world, col, row)?.mask === 15)
        world.setTile(col, row, { kind: "land", level: 1 });

  // A pier, from the last of the sand out over the water.
  let end = 38;
  while (world.tile(24, end).kind !== "water") end++;
  for (let row = end; row < end + 3; row++) world.setTile(24, row, { kind: "bridge", level: 1 });

  layGround(world, [...PATHS, way.map(({ x, y }) => [x, y] as const)]);
  // A cliff comes down through the tiles at its foot, so nobody stands in those.
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++)
      if (world.tile(col, row).kind === "land" && cliffsAt(world, col, row).length)
        world.block(col, row);
  buildVillage(world);
  plant(world);
  return world;
}

function layGround(world: World, paths: readonly Line[]): void {
  for (let row = 0; row <= SIZE; row++)
    for (let col = 0; col <= SIZE; col++) {
      const square = within(col, row, 42, 42.5, 4.2, 3.4);
      if (isPaved(col, row)) {
        world.setCorner(col, row, "paved");
        continue;
      }
      if (square || paths.some((line) => distanceTo(line, col, row) < 0.78)) {
        world.setCorner(col, row, "dirt");
        continue;
      }
      let shore = false;
      let high = 1;
      for (let r = row - 2; r < row + 2; r++)
        for (let c = col - 2; c < col + 2; c++) {
          const tile = world.tile(c, r);
          if (tile.kind === "water") shore = true;
          else high = Math.max(high, tile.level);
        }
      // Beaches belong to the sea on the near side; fresh water keeps grass to its edge.
      const fresh = inPond(col, row, 3) || (inRiver(col, row, 3) && row < 104);
      const north = col > 66 && row < 54;
      if (shore && high === 1 && !fresh && !north && row > 21) world.setCorner(col, row, "sand");
      // The mountain is bare from its third step, and white from its fifth.
      const step = Math.max(
        ...[-1, 0].flatMap((dy) => [-1, 0].map((dx) => mountainAt(col + dx + 0.5, row + dy + 0.5))),
      );
      if (step >= 3) world.setCorner(col, row, step >= 5 ? "frost" : "rock");
    }
}

function buildVillage(world: World): void {
  const add = (sprite: string, x: number, y: number, radius = 0) => {
    const tile = world.tile(Math.floor(x), Math.floor(y));
    world.props.push({ sprite, x, y, level: tile.kind === "water" ? 0 : tile.level });
    if (radius) world.addObstacle({ x, y, radius });
  };
  for (const building of BUILDINGS) {
    const { x, y } = building;
    // What is round can be walked right up to.
    const round = roundOf(building);
    add(buildingSprite(building), x, y, round);
    if (!round) for (const tile of groundOf(building)) world.block(tile.x, tile.y);
  }
  add("well", 21.5, 28.5, 0.42);
  add("lamp", 26.5, 29.5, 0.12);
  add("lamp", 19.5, 24.5, 0.12);
  add("signpost", 26.5, 32.5, 0.12);

  // The square, round its old tree.
  add("oak.0", 42.5, 42.5, 0.3);
  for (const [x, y] of [
    [39.5, 39.5],
    [46.5, 40.5],
    [38.5, 45.5],
    [45.5, 45.5],
    [42.5, 38.5],
    [51.5, 42.5],
    [44.5, 51.5],
  ] as const)
    add("lamp", x, y, 0.12);
  add("signpost", 32.5, 33.5, 0.12);
  add("signpost", 53.5, 24.5, 0.12);

  // The standing stones.
  for (let i = 0; i < 7; i++) {
    // Open towards the stairs.
    const angle = Math.PI * (0.75 + (i / 6) * 1.5);
    const [x, y] = [57 + Math.cos(angle) * 2.6, 11.4 + Math.sin(angle) * 2.1];
    add("rock.3", Math.round(x * 16) / 16, Math.round(y * 16) / 16, 0.3);
  }

  add("easel", 20.5, 29.5, 0.3);
  add("easel", 12.5, 12.5, 0.3);
  add("sundial", 11.5, 33.5, 0.5);
  add("crate", 26.5, 40.5, 0.3);
  add("crate", 22.5, 41.5, 0.3);
  world.props.push({ sprite: "boat", x: 26.5, y: 45, level: 11 / 16 });

  buildCity(world, add);
  buildPort(world, add);
  buildGrove(world, add);
  for (const y of [29.5, 31.5]) add("lamp", 100.5, y, 0.12);
  for (const [x, y] of [
    [72.5, 70.5],
    [88.5, 70.5],
    [60.5, 94.5],
    [40.5, 60.5],
  ] as const)
    add("signpost", x, y, 0.12);

  // A fenced garden, with its gate on the side the path passes.
  const [left, right, top, bottom, gate] = [28, 33, 24, 30, 30];
  const fenced = (c: number, r: number) =>
    c >= left &&
    c <= right &&
    r >= top &&
    r <= bottom &&
    (c === left || c === right || r === top || r === bottom) &&
    !(r === bottom && c === gate);
  for (let row = top; row <= bottom; row++)
    for (let col = left; col <= right; col++) {
      if (fenced(col, row)) {
        world.block(col, row);
        add("fence.post", col + 0.5, row + 0.5);
        for (const [side, [dx, dy]] of (
          [
            [1, 0],
            [0, 1],
            [-1, 0],
            [0, -1],
          ] as const
        ).entries())
          if (fenced(col + dx, row + dy)) add(`fence.rail.${side}`, col + 0.5, row + 0.5);
      } else if (row > top + 0 && row < bottom - 1 && row !== 27) {
        world.soil.add(col + row * SIZE);
        // A garden somebody has started: some of it ripe, some to be getting on with.
        if (row < 27) world.plant(col, row, "carrot", (col + row) % 3);
        else if (col < 31) world.plant(col, row, "cabbage", col % 3);
      }
    }
  for (const { x, y } of BED) {
    world.soil.add(x + y * SIZE);
    world.plant(x, y, "carrot", RIPE);
  }
}

/** How many there are of each thing that grows or lies about, none quite like another. */
export const VARIETIES = {
  oak: 6,
  birch: 3,
  pine: 5,
  blossom: 3,
  bush: 5,
  rock: 6,
  flowers: 9,
  tuft: 4,
  mushrooms: 3,
  crag: 2,
} as const;

/** Room to stand and talk, round everybody who lives here, and to get to every door. */
const kept = (col: number, row: number) => {
  const clear = (radius: number) => (p: Point) =>
    Math.hypot(col + 0.5 - p.x, row + 0.5 - p.y) < radius;
  return PLACES.some(clear(2.4)) || BUILDINGS.map(doorOf).some(clear(1.3));
};

type Kind = keyof typeof VARIETIES;

/**
 * Deals out varieties as from a shuffled pack: every one is met before any
 * comes round again, so things that stand together are seldom the same.
 */
function dealer(): (kind: Kind, luck: number) => string {
  const packs = new Map<Kind, number[]>();
  return (kind, luck) => {
    let pack = packs.get(kind);
    if (!pack?.length) {
      pack = Array.from({ length: VARIETIES[kind] }, (_, i) => i);
      // The birch that has turned gold is something to come across, not one in three.
      if (kind === "birch") pack.push(0, 1, 0, 1, 0, 1);
      packs.set(kind, pack);
    }
    return `${kind}.${pack.splice(Math.floor(luck * pack.length), 1)[0]}`;
  };
}

function plant(world: World): void {
  const draw = dealer();
  const taken = new Set(world.props.map((p) => Math.floor(p.x) + Math.floor(p.y) * SIZE));
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const tile = world.tile(col, row);
      if (tile.kind !== "land" || taken.has(col + row * SIZE) || world.isBlocked(col, row))
        continue;
      if (kept(col, row) || world.soil.has(col + row * SIZE)) continue;
      const corners = [
        world.corner(col, row),
        world.corner(col + 1, row),
        world.corner(col, row + 1),
        world.corner(col + 1, row + 1),
      ];
      const roll = random(col, row, 1);
      const kind = random(col, row, 2);
      const add = (sprite: string, radius = 0) => {
        // Whole pairs of voxels, so a sprite's pixels stay on the ground's.
        const nudge = (seed: number) => (Math.floor(random(col, row, seed) * 5) - 2) / 16;
        const [x, y] = [col + 0.5 + nudge(3), row + 0.5 + nudge(4)];
        world.props.push({
          sprite,
          x,
          y,
          level: tile.level,
          clearable: radius > 0,
          trodden: radius === 0,
        });
        if (radius) world.addObstacle({ x, y, radius });
      };
      const any = (kind: Kind) => draw(kind, random(col, row, 5));
      // Flowers come up in drifts: mostly the kind that grows hereabouts, and a few strays.
      const flowers = () =>
        random(col, row, 6) < 0.25
          ? any("flowers")
          : `flowers.${Math.floor(random(col >> 2, row >> 2, 7) * VARIETIES.flowers)}`;
      if (corners.includes("sand")) {
        if (roll < 0.05 && !corners.includes("dirt")) add(any("rock"), 0.28);
        continue;
      }
      if (corners.includes("dirt")) continue;
      // Nothing grows between the stones of the quay.
      if (corners.includes("paved") && !inCity(col, row)) continue;
      if (inCity(col + 0.5, row + 0.5, 2.5)) {
        // Only what somebody planted.
        if (inCity(col + 0.5, row + 0.5) && !corners.includes("paved") && roll < 0.45)
          add(flowers());
        continue;
      }
      if (corners.includes("rock") || corners.includes("frost")) {
        const bare = corners.includes("frost");
        if (roll < (bare ? 0.05 : 0.08)) add(any("crag"), 0.42);
        else if (roll < 0.15) add(any("rock"), 0.32);
        else if (!bare && tile.level === 3 && roll < 0.27) add(any("pine"), 0.2);
        continue;
      }
      const toTree = Math.hypot(col + 0.5 - TREE.x, row + 0.5 - TREE.y);
      if (toTree < 17) {
        // The clearing; then blossom; then the wood, thinner on the side one looks in from.
        const front = col + row > TREE.x + TREE.y;
        if (toTree < 6.5) {
          if (roll < 0.25) add(flowers());
        } else if (roll < (front && toTree < 13 ? 0.09 : 0.36))
          add(any(toTree < 11 ? "blossom" : kind < 0.6 ? "oak" : "pine"), 0.2);
        else if (roll < 0.44) add(any("mushrooms"));
        else if (roll < 0.62) add(kind < 0.5 ? flowers() : any("tuft"));
        continue;
      }
      const orchard = col > 27 && col < 44 && row < 18;
      const village =
        (col > 18 && col < 35 && row > 22 && row < 34) ||
        within(col, row, 44, 43, 13, 11) ||
        within(col, row, 59, 98, 15, 9);
      const far = col >= 44 && col < 68 && row < 32;
      // Open country between the river, the mountain and the city.
      const meadow = col > 62 && row > 40 && tile.level === 1;
      const woods = village
        ? 0.025
        : meadow
          ? 0.06
          : tile.level === 3
            ? 0.08
            : far || tile.level === 2
              ? 0.3
              : 0.2;
      if (roll < woods) {
        if (tile.level > 1 || (far && random(col, row, 8) < 0.6))
          add(any(kind < 0.85 ? "pine" : "birch"), 0.2);
        else add(any(orchard && kind < 0.85 ? "blossom" : kind < 0.75 ? "oak" : "birch"), 0.2);
      } else if (roll < woods + 0.05) add(any("bush"), 0.3);
      else if (roll < woods + 0.07) add(any("rock"), 0.32);
      else if (roll < woods + (meadow ? 0.3 : 0.17)) add(flowers());
      else if (roll < woods + (meadow ? 0.5 : 0.33)) add(any("tuft"));
      else if (roll < woods + 0.345 && !village) add(any("mushrooms"));
    }
}
