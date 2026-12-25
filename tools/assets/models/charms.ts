// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * What works by light: flowers, glass and old stones, with a little brass where
 * somebody has helped them along. All of them face +y, and each is drawn dark and glowing.
 */

import type { CharmName } from "../../../src/world/charms";
import { hash, length, noise } from "../noise";
import { type Color, MID, Model, SHINES, UNLIT } from "../voxel";

const BRASS = 0xe2b04a;
const GLOW = 0xfff0a0;
const STEM = 0x4f9a4a;
const LEAF = 0x74bd55;
const STONE = [0xa9a3b0, 0xb8b2bd, 0x9891a1] as const;

type Part = (x: number, y: number, z: number) => Color | null;

export const RAY_FRAMES = 4;
/** How high up light goes, in units. */
export const RAY_HIGH = 15;

/** Moss and small leaves round the foot of everything, with a brass leaf at the side it shines to. */
const foot =
  (pointing: boolean): Part =>
  (x, y, z) => {
    const [a, b] = [x + MID, y + MID];
    const d = length(a, b);
    if (pointing && z < 2.5 && b > 8 && b < 15.5) {
      const wide = b < 11 ? (b - 8) * 1.7 : (15.5 - b) * 1.15;
      if (Math.abs(a) < wide) return Math.abs(a) < 0.6 ? 0xb98427 : BRASS;
    }
    const edge = 8.5 + noise(x + 40, y + 40, 0, 4, 91) * 3;
    if (d > edge || z > (edge - d) * 0.5) return null;
    return hash(x >> 1, y >> 1, z >> 0, 92) > 0.5 ? 0x6aae4c : 0x589a45;
  };

const grown = (height: number, pointing: boolean, ...parts: Part[]): Model =>
  new Model([-16, 16, -16, 16, 0, height]).fill((x, y, z) => {
    for (const part of [...parts, foot(pointing)]) {
      const color = part(x, y, z);
      if (color !== null) return color;
    }
    return null;
  });

const stem =
  (to: number, wide = 1.4, color: Color = STEM): Part =>
  (x, y, z) =>
    z < to && length(x + MID - Math.sin(z * 0.25) * 0.8, y + MID) < wide ? color : null;

/** A leaf from the stem out to a side, `up` where it starts. */
const leaf =
  (side: number, up: number): Part =>
  (x, y, z) => {
    const out = (x + MID) * side;
    if (out < 0 || out > 9) return null;
    const rise = up + Math.sin((out / 9) * Math.PI * 0.8) * 3;
    const wide = Math.sin((out / 9) * Math.PI) * 2.8 + 0.3;
    return Math.abs(z - rise) < 0.8 && Math.abs(y + MID) < wide ? LEAF : null;
  };

/** A disc held up at the height of the light and tipped back to the sky: how far out, and how far through. */
const tipped = (x: number, y: number, z: number, tip = 0.45): [number, number, number] => {
  const [a, b, c] = [x + MID, y + MID - 2, z + MID - RAY_HIGH];
  const [cos, sin] = [Math.cos(tip), Math.sin(tip)];
  const up = c * cos - b * sin;
  return [length(a, up), b * cos + c * sin, Math.atan2(up, a)];
};

const bloom = (lit: boolean) =>
  grown(30, true, stem(RAY_HIGH), leaf(1, 5), leaf(-1, 7), (x, y, z) => {
    const [d, through, angle] = tipped(x, y, z);
    if (d < 5 && through > -1 && through < 2.4 - d * 0.15)
      return lit ? (d < 3 ? GLOW | SHINES : 0xffb52e | SHINES) : 0x8a5a34;
    const petal = 9.5 + Math.abs(Math.sin(angle * 6)) * 3;
    if (d < petal && Math.abs(through + 0.3 - d * 0.06) < 0.9)
      return Math.abs(Math.sin(angle * 6)) < 0.22 ? 0xe09a1f : 0xffd23f;
    return d < 10.5 && Math.abs(d - 9) < 0.8 && through < -0.5 && through > -2 ? BRASS : null;
  });

/** It hangs its head by day; what is in it is the colour of the moon. */
const moonbud = (lit: boolean) =>
  grown(
    32,
    true,
    (x, y, z) => {
      // A stem that bows over at the top.
      const bend = z < 16 ? 0 : ((z - 16) / 9) ** 2 * 5;
      if (z < 25 && length(x + MID, y + MID + 4 - bend) < 1.3) return 0x4b8a86;
      const [a, b] = [x + MID, y + MID - 3];
      const c = z + MID - RAY_HIGH;
      const angle = Math.atan2(b, a);
      const wide = 7.6 - Math.max(0, c + 1) * 0.68 + Math.max(0, -c - 2) * 0.35;
      const d = length(a, b);
      if (c > 9.5 || c < -6 + Math.abs(Math.sin(angle * 2.5)) * 3) return null;
      if (c < 1 && d < wide - 2.6) return lit ? 0xe9f6ff | SHINES : 0x6d6fa8;
      if (d > wide) return null;
      return lit
        ? (c < -1 ? 0xd6e8ff : 0x9fb4f5) | SHINES
        : Math.sin(angle * 5) > 0.5
          ? 0x6a6cb0
          : 0x7f83c8;
    },
    leaf(1, 4),
    leaf(-1, 6),
  );

/** A polished leaf of silver, both sides alike, on a curl of brass. It stands from corner to corner. */
const mirror = (lean: number) =>
  grown(
    32,
    false,
    (x, y, z) => {
      const [a, b] = [x + MID, y + MID];
      const [along, off] = lean
        ? [(a - b) * Math.SQRT1_2, (a + b) * Math.SQRT1_2]
        : [(a + b) * Math.SQRT1_2, (a - b) * Math.SQRT1_2];
      const c = z + MID - RAY_HIGH - 1;
      const d = length(along / 0.86, c);
      if (Math.abs(off) < 1.5 && d < 13) {
        if (d > 11) return BRASS;
        if (Math.abs(off) < 0.6) return 0x9fc4d8;
        return Math.abs(along + c * 0.6 - 3) < 1.5
          ? 0xffffff
          : c > along * 0.3
            ? 0xd8f0fa
            : 0xb9dcec;
      }
      // Which way it turns the light, on the ground.
      if (z < 2.6 && Math.abs(off) < 1.4 && Math.abs(along) < 13) return BRASS;
      return null;
    },
    stem(5, 2, BRASS),
  );

/** An old stone with a hand's print in it, that keeps a light when it is touched. */
const touch = (lit: boolean) =>
  grown(26, true, (x, y, z) => {
    const [a, b] = [x + MID, y + MID];
    const wide = 7.8 - Math.max(0, z - 15) * 0.55 + noise(x + 30, y + 30, z, 5, 93) * 1.2;
    if (z >= 23 || Math.max(Math.abs(a) * 0.98, Math.abs(b) * 1.25, length(a, b) * 0.86) > wide)
      return null;
    // The same ring on every side of it, so that it can be seen from anywhere.
    const across = Math.abs(a) * 0.98 > Math.abs(b) * 1.25 ? b : a;
    const d = length(across, z + MID - 12);
    if (Math.abs(d - 4.4) < 0.9 || d < 1.7) return lit ? 0xffd84a | SHINES : 0x5f5870;
    if (z > 19 && noise(x + 9, y + 9, z, 4, 94) > 0.45) return 0x74b255;
    return STONE[Math.floor(hash(x >> 2, y >> 2, z >> 2, 95) * 2.99)] ?? STONE[0];
  });

/** One point of glass, six-sided. */
const shard =
  (
    cx: number,
    cy: number,
    r: number,
    from: number,
    to: number,
    color: (face: number) => Color,
  ): Part =>
  (x, y, z) => {
    const [a, b] = [x + MID - cx, y + MID - cy];
    if (z < from || z >= to) return null;
    const angle = Math.atan2(b, a) + Math.PI;
    const face = Math.floor(angle / (Math.PI / 3)) % 6;
    const flat = length(a, b) * Math.cos((angle % (Math.PI / 3)) - Math.PI / 6);
    const [up, down] = [(to - z) / (r * 1.5), (z - from) / r + 0.45];
    return flat < r * Math.min(1, up, down) ? color(face) : null;
  };

const glass = (lit: boolean, colors: readonly Color[]) => (face: number) =>
  (colors[face % colors.length] ?? GLOW) | (lit ? SHINES : 0);

const prism = (lit: boolean) =>
  grown(
    32,
    false,
    shard(
      ...([0, 0, 7.4, 6, 29] as const),
      lit
        ? glass(true, [0xff9aa8, 0xffe07a, 0x9af0b0, 0x8fd8ff, 0xc9a8ff, 0xfff6d8])
        : glass(false, [0xc4e6ee, 0xa8d2e2, 0xdaf3f6]),
    ),
    (x, y, z) => {
      const d = length(x + MID, y + MID);
      return z < 9 && Math.abs(d - 5 - z * 0.22) < 1.1 && Math.sin(Math.atan2(y, x) * 4) > 0
        ? BRASS
        : null;
    },
  );

/** Two that grew together: it takes both to light it. */
const crystal = (lit: boolean) => {
  const colors = lit ? [0xf3b8ff, 0xd98cff, 0xffe0ff] : [0x7d5ba6, 0x6a4a94, 0x8f6cb8];
  return grown(
    34,
    true,
    shard(-4, -1, 5, 0, 31, glass(lit, colors)),
    shard(4.6, 1, 4.6, 0, 25, glass(lit, colors)),
    shard(0, 6, 2.6, 0, 11, glass(lit, colors)),
  );
};

/** A water lily that needs no water, shut until light comes. */
const skylily = (lit: boolean) =>
  grown(30, false, stem(9, 2), (x, y, z) => {
    const [a, b, c] = [x + MID, y + MID, z + MID - 8];
    const [d, angle] = [length(a, b), Math.atan2(b, a)];
    if (c < 0 || c > 18) return null;
    if (lit && d < 3.4 && c < 7) return GLOW | SHINES;
    for (const [petals, turn, open] of [
      [6, 0, lit ? 0.95 : 0.18],
      [6, 0.5, lit ? 0.5 : 0.12],
    ] as const) {
      const round = Math.abs(((((angle / Math.PI) * petals) / 2 + turn + 9) % 1) - 0.5) * 2;
      const long = 14 - round * 6;
      const at = 3 + c * open + Math.sin((c / 14) * Math.PI) * 2.6;
      if (c < long * (lit ? 0.75 : 1) && Math.abs(d - at) < 0.95 && round < 0.93)
        return (c > long * 0.5 ? 0xff9ec4 : 0xffd3e2) | (lit && c < 5 ? SHINES : 0);
    }
    return null;
  });

/** Where a spirit lives: a mossy stone with a hollow in it for a bowl, and a light-catcher at its back. */
const spirit = (lit: boolean) =>
  grown(30, false, (x, y, z) => {
    const [a, b] = [x + MID, y + MID];
    const d = length(a, b);
    if (z < 10 && d < 12.5 - Math.max(0, z - 6) * 0.5) {
      if (z >= 7 && d < 8.5) return z < 8 ? 0x6b4a30 : null;
      if (z >= 8 && d < 10) return BRASS;
      if (noise(x + 50, y + 50, z, 5, 96) > 0.52) return 0x74b255;
      return STONE[Math.floor(hash(x >> 2, y >> 2, z >> 1, 97) * 2.99)] ?? STONE[0];
    }
    // A hoop of brass, and a drop of glass hanging in it.
    const [ha, hb] = [(a - b) * Math.SQRT1_2, (a + b) * Math.SQRT1_2 + 11];
    const r = length(ha, z + MID - 18);
    if (Math.abs(hb) < 1.2 && Math.abs(r - 9) < 1.2) return BRASS;
    return length(ha, hb, (z + MID - 18) * 0.8) < 3.6 ? (lit ? GLOW | SHINES : 0x86b8cc) : null;
  });

export const charms: Record<CharmName, (lit: boolean, turn: number) => Model> = {
  ...{ spirit, bloom, moonbud, touch, prism, crystal, skylily },
  mirror: (_, turn) => mirror(turn),
};

/** Light from the middle of a tile to its edge at +y, with brighter drops going along it. */
export function ray(frame: number): Model {
  return new Model([-3, 3, 0, 16, RAY_HIGH - 3, RAY_HIGH + 3]).fill((x, y, z) => {
    const d = length(x + MID, z + MID - RAY_HIGH);
    const at = (((y + MID - (frame / RAY_FRAMES) * 8) % 8) + 8) % 8;
    if (d < 1.9 && length(d, at - 4) < 1.9) return 0xffffff | UNLIT;
    return d < 0.8 ? 0xffe56b | UNLIT : null;
  });
}
