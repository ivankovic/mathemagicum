// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Where shores and cliffs run.
 *
 * The rules think in whole tiles, but nothing in a landscape ends on a
 * straight line. So the edge is drawn inside the *lower* of two tiles: each
 * corner is or is not high ground, and the art runs a wandering contour
 * between those that are and those that are not. Tiles share their corners,
 * so the contour carries on from one to the next. A tile that can be walked on
 * is always whole.
 */

import type { Ground, World } from "./world";

/** No ground is higher than this. */
export const PEAK = 6;

/** The art's textures repeat every so many tiles. */
export const PATCH = 4;

/** Which corners are high: bit 0 at (0,0), 1 at (1,0), 2 at (0,1), 3 at (1,1). */
export type Corners = number;

export interface Edge {
  mask: Corners;
  /** What grows at each corner, in the same order: the first letter of its `Ground`. */
  kinds: string;
  /** The part of the repeating pattern this tile is, as "x.y". */
  patch: string;
}

const CORNERS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;

const wrap = (v: number) => ((v % PATCH) + PATCH) % PATCH;
export const patchOf = (col: number, row: number): string => `${wrap(col)}.${wrap(row)}`;

function maskOf(col: number, row: number, high: (col: number, row: number) => boolean): Corners {
  let mask = 0;
  // A corner is high if any of the four tiles round it is.
  for (const [i, [dx, dy]] of CORNERS.entries())
    if (CORNERS.some(([ex, ey]) => high(col + dx - ex, row + dy - ey))) mask |= 1 << i;
  return mask;
}

const isLand = (world: World, col: number, row: number) => {
  const { kind } = world.tile(col, row);
  return kind === "land" || kind === "stairs";
};

/** What the ground is at a corner; out in the water, what the nearest shore is made of. */
function kindAt(world: World, col: number, row: number): string {
  if (CORNERS.some(([dx, dy]) => isLand(world, col - dx, row - dy)))
    return world.corner(col, row).charAt(0);
  for (let r = row - 1; r <= row + 1; r++)
    for (let c = col - 1; c <= col + 1; c++) {
      const near = world.corner(c, r);
      if (near === "sand" || near === "paved") return near.charAt(0);
    }
  return "g";
}

const edge = (world: World, col: number, row: number, mask: Corners): Edge => ({
  mask,
  kinds: CORNERS.map(([dx, dy]) => kindAt(world, col + dx, row + dy)).join(""),
  patch: patchOf(col, row),
});

/** The shore running through a tile of water, if one does. */
export function shoreAt(world: World, col: number, row: number): Edge | null {
  if (isLand(world, col, row)) return null;
  const mask = maskOf(col, row, (c, r) => isLand(world, c, r));
  return mask ? edge(world, col, row, mask) : null;
}

/** The cliffs coming down through a tile, each with the level it stands on. */
export function cliffsAt(world: World, col: number, row: number): (Edge & { level: number })[] {
  const tile = world.tile(col, row);
  if (tile.kind === "stairs") return [];
  const own = tile.kind === "land" ? tile.level : 1;
  const cliffs = [];
  for (let level = own; level < PEAK; level++) {
    const mask = maskOf(col, row, (c, r) => {
      const other = world.tile(c, r);
      return other.kind === "land" && other.level > level;
    });
    if (mask) cliffs.push({ ...edge(world, col, row, mask), level });
  }
  return cliffs;
}

/**
 * What is laid over the grass of a tile with these kinds at its corners, from
 * the bottom up, and at which corners. Where one runs out onto another it goes
 * on under it, or grass would show in the seam.
 */
export function layersOf(kinds: string): { kind: Exclude<Ground, "grass">; mask: number }[] {
  const mask = (letter: string) =>
    [...kinds].reduce((bits, k, i) => bits | (k === letter ? 1 << i : 0), 0);
  const [dirt, sand, paved, rock, frost] = ["d", "s", "p", "r", "f"].map(mask) as [
    number,
    number,
    number,
    number,
    number,
  ];
  return (
    [
      { kind: "sand", own: sand, over: dirt | paved },
      { kind: "rock", own: rock, over: frost | dirt | paved },
      { kind: "frost", own: frost, over: dirt | paved },
      { kind: "dirt", own: dirt, over: paved },
      { kind: "paved", own: paved, over: 0 },
    ] as const
  )
    .filter(({ own }) => own)
    .map(({ kind, own, over }) => ({ kind, mask: own | over }));
}

/** The sprites a stretch of edge is drawn with. */
export const shoreSprite = (e: Edge): string => `shore.${e.mask}.${e.kinds}.${e.patch}`;
export const foamSprite = (e: Edge): string => `foam.${e.mask}.${e.patch}`;
export const cliffSprite = (e: Edge): string => `cliff.${e.mask}.${e.kinds}.${e.patch}`;
