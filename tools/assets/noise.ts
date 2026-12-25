// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Deterministic noise. The art must come out byte-identical on every run. */

import { DETAIL } from "../../src/world/iso";

export function hash(x: number, y: number, z = 0, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h ^= Math.imul(z | 0, 2147483647) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** A different number for every voxel, however small they are; `hash` keeps to whole units. */
export const grain = (x: number, y: number, z = 0, seed = 0): number =>
  hash(Math.floor(x * DETAIL), Math.floor(y * DETAIL), Math.floor(z * DETAIL), seed);

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap = (v: number, period: number) => (period ? ((v % period) + period) % period : v);

/**
 * Value noise in 0..1. With `period` (a whole number of cells) it repeats,
 * which is what lets neighbouring tiles meet without a seam.
 */
export function noise(x: number, y: number, z: number, cell: number, seed = 0, period = 0): number {
  const [fx, fy, fz] = [x / cell, y / cell, z / cell];
  const [ix, iy, iz] = [Math.floor(fx), Math.floor(fy), Math.floor(fz)];
  const [tx, ty, tz] = [smooth(fx - ix), smooth(fy - iy), smooth(fz - iz)];
  const at = (dx: number, dy: number, dz: number) =>
    hash(wrap(ix + dx, period), wrap(iy + dy, period), iz + dz, seed);
  const layer = (dz: number) =>
    mix(mix(at(0, 0, dz), at(1, 0, dz), tx), mix(at(0, 1, dz), at(1, 1, dz), tx), ty);
  return mix(layer(0), layer(1), tz);
}

/** `Math.hypot`, several times faster; the models ask for it tens of millions of times. */
export const length = (x: number, y: number, z?: number): number =>
  Math.sqrt(z === undefined ? x * x + y * y : x * x + y * y + z * z);
