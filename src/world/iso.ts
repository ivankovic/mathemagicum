// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The projection. A tile is 64 x 64 voxels on the ground and lands on the
 * screen as a 128 x 64 diamond; a level is 32 voxels, so 32 pixels, high.
 *
 * World coordinates are in tiles: `x` runs down-right on the screen, `y`
 * down-left, `z` up, in levels.
 */

/**
 * Sizes in the art and on the screen are thought of in units, 32 to a tile.
 * This is how many voxels, and so art pixels, are drawn to each.
 */
export const DETAIL = 2;
export const UNITS = 32;
export const VOXELS = UNITS * DETAIL;
export const LEVEL = VOXELS / 2;

export interface Point {
  x: number;
  y: number;
}

export function project(x: number, y: number, z: number): Point {
  return { x: (x - y) * VOXELS, y: ((x + y) * VOXELS) / 2 - z * LEVEL };
}

/** Where a screen point lies on the horizontal plane at height `z`. */
export function unproject(sx: number, sy: number, z: number): Point {
  const difference = sx / VOXELS;
  const sum = ((sy + z * LEVEL) * 2) / VOXELS;
  return { x: (sum + difference) / 2, y: (sum - difference) / 2 };
}

/** A direction as seen on the screen, as one on the ground; length 1, or 0 for none. */
export function screenToGround(dx: number, dy: number): Point {
  const x = dy + dx / 2;
  const y = dy - dx / 2;
  const length = Math.hypot(x, y);
  return length ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

/** Which of eight facings a ground direction is nearest to: 0 is +x, going round towards +y. */
export function facingOf(dx: number, dy: number): number {
  return (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
}
