// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The inside of the cottage. Furniture is modelled facing +y, and turned when it is drawn. */

import type { PAPERS, PieceName, Style } from "../../../src/world/room";
import { grain, hash, length, noise } from "../noise";
import { type Color, MID, Model, UNLIT, VOXEL } from "../voxel";

const TILE = 32;
const TIMBER = 0x7a5236;
const DARK = 0x5f3f2a;
const PLANKS: readonly Color[] = [0xb98a58, 0xc2935f, 0xcb9d69, 0xbf8f5b];
const DARK_PLANKS: readonly Color[] = [0x74503a, 0x7d5840, 0x866147, 0x785440];
const OAK: readonly Color[] = [0xa97a4a, 0xb48453, 0xbd8e5c];
const oak = (x: number, y: number, z: number): Color =>
  OAK[
    Math.min(
      2,
      Math.floor(
        hash((x + 64) >> 3, (y + 64) >> 2, z >> 2, 201) * 2.4 +
          grain((x + 64) >> 3, y, z, 213) * 0.8,
      ),
    )
  ] ?? 0;

/** Floorboards, running along x. The pattern repeats every other square. */
export function boards(px: number, py: number, dark = false): Model {
  const [planks, gap] = dark ? [DARK_PLANKS, 0x54382a] : [PLANKS, 0x9a6f45];
  return new Model([0, TILE, 0, TILE, -6, VOXEL]).fill((x, y, z) => {
    if (z < 0) return z > -3 ? 0x9c7146 : DARK;
    const [wx, wy] = [x + px * TILE, y + py * TILE];
    const board = wy >> 3;
    const joint = Math.floor((wx + board * 23) / 40);
    if (wy % 8 >= 8 - VOXEL || (wx + board * 23) % 40 < VOXEL) return gap | UNLIT;
    const streak = grain(wx >> 3, wy, joint, 202) > 0.82 ? 1 : 0;
    const tone = Math.floor(hash(board, joint % 2, 0, 203) * 3) + streak;
    return (planks[tone] ?? 0) | UNLIT;
  });
}

/** The doormat, on the step outside the door. */
export function mat(): Model {
  return new Model([0, TILE, 0, TILE, -6, VOXEL]).fill((x, y, z) => {
    if (y >= 26) return null;
    if (z < 0) return 0x8f8780;
    const edge = Math.min(x - 4, 28 - VOXEL - x, y - 4, 22 - VOXEL - y);
    if (edge < 0) return (hash(x >> 3, y >> 3, 0, 204) > 0.5 ? 0xa79f95 : 0xb3aaa0) | UNLIT;
    return (edge < 2 ? 0xd9b45a : (x + y) % 4 < 2 ? 0xa8483a : 0xb8543f) | UNLIT;
  });
}

/** The walls of a home: plain, patterned or worn, and the curtains that go with them. */
const PAPER: Record<(typeof PAPERS)[number], readonly [Color, Color, Color]> = {
  home: [0xf1e4c6, 0xe9dab8, 0xd8705f],
  sky: [0xc3dbe4, 0xe9f3f2, 0xe0a13e],
  rose: [0xefc9bf, 0xf9e6dc, 0x6f9f8f],
  sage: [0xc9d8b4, 0xe6edd3, 0x8a6fb0],
};

/** One square of wall: 0 along the -x side, 1 along the -y side. */
export function wall(side: 0 | 1, low: boolean, window: boolean, style: Style = "home"): Model {
  if (style === "stone" || style === "timber") return plainWall(side, low, window, style);
  const [plain, worn, curtain] = PAPER[style];
  const top = low ? 9 : 42;
  const bounds = side ? ([0, TILE, -4, 0, -6, top] as const) : ([-4, 0, 0, TILE, -6, top] as const);
  return new Model(bounds).fill((x, y, z) => {
    const [along, deep] = side ? [x, y] : [y, x];
    if (z >= top - 3) return TIMBER;
    if (z < 4) return z >= 3 ? 0x946643 : TIMBER;
    if (low) return plain;
    if (along < 2 || along >= TILE - 2) return TIMBER;
    if (window) {
      const [u, v] = [Math.abs(along + MID - 16), z - 25];
      if (u < 9 && Math.abs(v) < 10) {
        if (u > 7 || Math.abs(v) > 8) return 0xf8f2e2;
        // Set back in the wall, with curtains tied to its sides.
        if (deep >= -1) return -1;
        if (u > 5 - v * 0.25 && deep >= -2) return curtain;
        if (deep >= -2) return -1;
        return u < 1 || Math.abs(v) < 1 ? 0xf8f2e2 : v > 2 ? 0xa9dce6 : 0x8ccbdb;
      }
      if (u < 11 && z >= 13 && z < 15) return 0xf8f2e2;
    }
    // A little pattern on it, but for the cottage, which is only whitewashed.
    if (style !== "home" && z > 4) {
      const [u, v] = [
        Math.abs((along % 8) - 4 + MID),
        Math.abs(((z + (along >> 3) * 4) % 8) - 4 + MID),
      ];
      if (u + v < 1.3) return worn;
    }
    return noise(along + 9, z + 9, side, 6, 205) > 0.72 && style === "home" ? worn : plain;
  });
}

/** Bare stone for the towers, and boards for a store. */
function plainWall(side: 0 | 1, low: boolean, window: boolean, style: Style): Model {
  const top = low ? 9 : 42;
  const stone = style === "stone";
  const bounds = side ? ([0, TILE, -4, 0, -6, top] as const) : ([-4, 0, 0, TILE, -6, top] as const);
  return new Model(bounds).fill((x, y, z) => {
    const [along, deep] = side ? [x, y] : [y, x];
    if (z >= top - 3) return stone ? 0xd2cabb : TIMBER;
    if (window && !low) {
      const u = Math.abs(along + MID - 16);
      const arch = length(u, Math.max(0, z - 27, 18 - z));
      if (arch < 6)
        return deep >= -2 ? -1 : u < 0.6 || Math.abs(z - 23) < 0.6 ? 0x5f3f2a : 0xa9dce6;
      if (arch < 8) return stone ? 0xd2cabb : TIMBER;
    }
    if (stone) {
      const course = Math.floor((z + 6) / 6);
      const shifted = along + (course % 2) * 8;
      if ((z + 6) % 6 < VOXEL || shifted % 16 < VOXEL) return 0x8f877b;
      return ([0xa39b8e, 0xaea699, 0xb9b1a3] as const)[
        Math.floor(hash(Math.floor((shifted % TILE) / 16), course, side, 214) * 2.99)
      ] as Color;
    }
    if (along % 8 < VOXEL) return DARK;
    return hash(along >> 3, 0, side, 215) > 0.5 ? 0x9c7146 : 0x8c6540;
  });
}

/** Stone flags, two to a square. The pattern repeats every other square. */
export function flags(px: number, py: number): Model {
  return new Model([0, TILE, 0, TILE, -6, VOXEL]).fill((x, y, z) => {
    if (z < 0) return z > -3 ? 0x8f877b : 0x6f685f;
    const [wx, wy] = [x + px * TILE, y + py * TILE];
    const row = Math.floor(wy / 16);
    const along = (wx + (row % 2) * 16) % (TILE * 2);
    if (wy % 16 < VOXEL || along % TILE < VOXEL) return 0x8d867c | UNLIT;
    const tone = hash(Math.floor(along / TILE), row, 0, 216) * 0.8 + grain(wx, wy, 0, 217) * 0.2;
    return (([0xaaa398, 0xb4ada2, 0xbdb6ab] as const)[Math.floor(tone * 2.99)] as Color) | UNLIT;
  });
}

/** The post where two walls meet. */
export const corner = (low: boolean, style: Style = "home"): Model =>
  new Model([-4, 0, -4, 0, -6, low ? 9 : 43]).fill(() => (style === "stone" ? 0x9a9285 : DARK));

const legs = (x: number, y: number, wide: number, deep: number) =>
  Math.abs(Math.abs(x + MID) - wide) < 1.6 && Math.abs(Math.abs(y + MID) - deep) < 1.6;
const within = (x: number, y: number, wide: number, deep: number) =>
  Math.abs(x + MID) < wide && Math.abs(y + MID) < deep;

const LINEN = 0xf6efe0;
/** The colours of a patchwork quilt; the first set is also the cushions'. */
const QUILTS: readonly (readonly Color[])[] = [
  [0xc8574c, 0xe0a13e, 0x5d86b8],
  [0x4f8f84, 0x5fa07a, 0xe9dcae],
  [0xd98aa0, 0xf0dfd2, 0x8a6fb0],
];
const POTS: readonly (readonly [Color, Color])[] = [
  [0xd07a50, 0xbf6a44],
  [0x6f9fc0, 0x5a88a8],
  [0xf0e2c0, 0xdccb9f],
];

/** Two squares each way, and flat on the floor. */
export function rug(kind: number): Model {
  const [edge, field, mark] = (
    [
      [0xd9b45a, 0xa8483a, 0xc9694f],
      [0xf0e2c0, 0x4a7f8f, 0x6fa3ad],
      [0x8a5f86, 0xe9d3dc, 0xc68aa6],
      [0xe9dcae, 0x5f8a55, 0x86ab6b],
    ] as const
  )[kind] ?? [0, 0, 0];
  return new Model([-32, 32, -32, 32, 0, VOXEL]).fill((x, y) => {
    const [u, v] = [Math.abs(x + MID), Math.abs(y + MID)];
    if (kind % 2) {
      // Round, in rings.
      const d = length(u, v);
      if (d > 28) return null;
      return (d > 25 ? edge : Math.floor(d / 5) % 2 ? mark : field) | UNLIT;
    }
    if (u > 28 || v > 22) return null;
    // Fringed at its ends.
    if (u > 26) return v % 2 < 1 ? edge | UNLIT : null;
    if (u > 23 || v > 19) return edge | UNLIT;
    const diamond = (u % 12) / 12 + (v % 10) / 10;
    return (diamond > 0.7 && diamond < 1.2 ? mark : field) | UNLIT;
  });
}

/** Bound in iron, and no telling what is in it. */
export function chest(): Model {
  return new Model([-13, 13, -9, 9, 0, 19]).fill((x, y, z) => {
    if (!within(x, y, 12.5, 8.5)) return null;
    const lid = 10 + Math.sqrt(Math.max(0, 72 - (y + MID) ** 2));
    if (z >= lid) return null;
    if (Math.abs(x + MID) < 2 && y >= 7 && z > 7 && z < 13) return 0xf0c654;
    if (z >= 10 && z < 11) return DARK;
    return Math.abs(Math.abs(x + MID) - 9) < 1.2 ? 0x5c5a63 : oak(x, y, z);
  });
}

/** A tall one, that stands on the floor. */
export function clock(): Model {
  return new Model([-9, 9, -12, 1, 0, 52]).fill((x, y, z) => {
    const across = Math.abs(x + MID);
    const front = y >= -2;
    if (z < 5 || (z >= 33 && z < 49)) {
      if (across > 8 || y >= 0) return null;
      const d = length(x + MID, z + MID - 41);
      if (front && z > 30 && d < 6.4) {
        if (d > 5.4) return BRASS;
        const hand =
          (across < 0.7 && z >= 41 && z < 46) || (x >= 0 && x < 4 && Math.abs(z - 41) < 0.7);
        return hand ? 0x3b2a2a : 0xf8f2e2;
      }
      return oak(x, y, z);
    }
    if (z >= 49) return across < 8 - (z - 49) * 2 && y < 0 ? TIMBER : null;
    if (across > 6 || y >= -1.5) return null;
    if (y >= -3 && across < 4 && z > 8 && z < 31) {
      if (length(x + MID, z - 13) < 2.8) return BRASS;
      return across < 0.7 && z > 13 ? BRASS : 0x4a3226;
    }
    return oak(x, y, z);
  });
}

/** A square of shop counter: with vegetables on it, or with the scales and the money. */
export function counter(till: boolean): Model {
  const m = new Model([-16, 16, -9, 9, 0, 34]);
  m.fill((x, y, z) => {
    if (z >= 13 && z < 15) return within(x, y, 16, 8.5) ? 0xd2a56c : null;
    if (z >= 13 || !within(x, y, 16, 7)) return null;
    if (z < 2) return DARK;
    if (y >= 6 && z >= 10) return (x + 16) % 8 < 4 ? LINEN : 0xd8574c;
    return (x + 16) % 8 < VOXEL ? DARK : oak(x, y, z);
  });
  return m.fill((x, y, z) => {
    if (z < 15) return null;
    const ball = (bx: number, by: number, r: number, bz = 15) =>
      length(x + MID - bx, y + MID - by, z + MID - bz - r) < r;
    if (!till) {
      for (const [bx, by, bz] of [
        [-10, -2, 15],
        [-5.5, -2, 15],
        [-8, 2.5, 15],
        [-8, 0, 19],
      ] as const)
        if (ball(bx, by, 2.6, bz)) return 0xf08a2c;
      if (ball(1.5, 0, 4.4)) return hash(x, y, z, 64) > 0.4 ? 0x9ccf78 : 0x72b562;
      if (ball(10.5, 0, 4.2)) return z > 22 ? 0x5fa04a : 0xe8842e;
      return null;
    }
    // Scales.
    const u = x + MID + 5;
    if (z < 17 && length(u, y + MID) < 4) return BRASS;
    if (z < 30 && length(u, y + MID) < 0.9) return BRASS;
    if (z >= 28 && z < 29.5 && Math.abs(u) < 8 && Math.abs(y + MID) < 0.9) return BRASS;
    const pan = length(Math.abs(u) - 7, y + MID);
    if (z >= 21 && z < 22.5 && pan < 3.4) return 0xe8c25a;
    if (z >= 22 && z < 28 && pan < 0.6) return 0x8a6a2a;
    // Coins, in heaps.
    for (const [cx, cy, high] of [
      [7, -2, 5],
      [11.5, 0, 3],
      [8, 3.5, 2],
    ] as const)
      if (length(x + MID - cx, y + MID - cy) < 2 && z < 15 + high)
        return z % 1 < VOXEL ? 0xf2c545 : 0xd9a93f;
    return null;
  });
}
const BRASS = 0xd9a93f;

/** The world, on a stand. */
export function globe(): Model {
  return new Model([-13, 13, -13, 13, 0, 36]).fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    if (z < 3) return d < 8 ? TIMBER : null;
    if (z < 11) return d < 1.8 ? oak(x, y, z) : null;
    const [u, v, w] = [x + MID, y + MID, z - 22];
    const ball = length(u, v, w);
    if (ball < 10)
      return noise(x + 60, y + 60, z + 20, 7, 218) > 0.55
        ? 0x74b454
        : Math.abs(w) < 0.4
          ? 0xe4f7f5
          : 0x4a93bd;
    // The ring it turns in.
    return Math.abs(u + v) < 1.6 && ball > 11 && ball < 12.6 ? BRASS : null;
  });
}

/** Part of what drives the clock: wheels in a frame, and a pendulum. */
export function works(): Model {
  const wheel = (across: number, up: number, r: number, teeth: number) => {
    const d = length(across, up);
    const turn = (Math.atan2(up, across) / Math.PI + 1) * 0.5 * teeth;
    if (d > r + (turn % 1 < 0.5 ? 1.6 : 0)) return false;
    return d > r - 2.5 || d < 2 || Math.abs(across) < 1 || Math.abs(up) < 1;
  };
  return new Model([-16, 16, -10, 8, 0, 46]).fill((x, y, z) => {
    const across = x + MID;
    if (Math.abs(across) > 13.5 && Math.abs(y + MID) < 6) return z < 44 ? 0x5c5a63 : null;
    if (z >= 41 && z < 44 && Math.abs(y + MID) < 6) return 0x5c5a63;
    if (z < 3 && Math.abs(y + MID) < 7) return TIMBER;
    if (y >= 1 && y < 3 && wheel(across + 3, z - 29, 8.5, 14)) return BRASS;
    if (y >= -2 && y < 0 && wheel(across - 6, z - 18, 6, 10)) return 0xb98a4a;
    if (y >= -4 && y < -2 && wheel(across + 6, z - 14, 5, 8)) return 0xa8a4ad;
    if (y >= 4 && y < 6) {
      if (length(across - 2, z - 9) < 4) return BRASS;
      if (z >= 9 && z < 41 && Math.abs(across - 2) < 0.8) return 0x8a8790;
    }
    return null;
  });
}

/** On its three legs, looking up and out at the near side. */
export function telescope(): Model {
  return new Model([-20, 24, -20, 24, 0, 62]).fill((x, y, z) => {
    const [u, v] = [x + MID, y + MID];
    // The tube goes up along +x, so that its whole length is seen.
    const along = u * 0.72 + (z - 36) * 0.69;
    const off = length(v, (z - 36) * 0.72 - u * 0.69);
    if (along > -20 && along < 26) {
      const wide = along < -14 ? 2.6 : along < 4 ? 3.8 : 5;
      if (off < wide)
        return along > 25
          ? 0x9fd6e0
          : along > 22 || Math.abs(along - 4) < 1.2 || along < -14
            ? 0x5b3d2a
            : BRASS;
    }
    if (z >= 32) return null;
    for (const angle of [0.6, 2.7, 4.8]) {
      const reach = (32 - z) * 0.4;
      if (length(u - Math.cos(angle) * reach, v - Math.sin(angle) * reach) < 1.6)
        return oak(x, y, z);
    }
    return null;
  });
}

export const furniture: Record<PieceName, (tint?: number) => Model> = {
  bed: (tint = 0) =>
    new Model([-14, 14, -30, 30, 0, 24]).fill((x, y, z) => {
      if (y < -27) {
        const top = 18 + Math.sqrt(Math.max(0, 196 - (x + MID) ** 2)) * 0.36;
        return z < top ? (z > top - 2 ? TIMBER : oak(x, y, z)) : null;
      }
      if (y >= 27) return z < 13 ? (z > 10 ? TIMBER : oak(x, y, z)) : null;
      if (!within(x, y, 13, 28)) return null;
      if (z < 6) return z > 1 || legs(x, y, 11, 25) ? oak(x, y, z) : null;
      if (y < -14 && y > -25 && z >= 9 && length((x + MID) / 10, (y + 19) / 6, (z - 9) / 5) < 1)
        return LINEN;
      if (z < 9) return LINEN;
      if (y < -10 || z > 11) return null;
      if (y < -6) return LINEN;
      // Patchwork.
      const patch = (((x + 32) >> 3) + ((y + 32) >> 3)) % 3;
      return QUILTS[tint]?.[patch] ?? 0;
    }),

  table: () =>
    new Model([-14, 14, -14, 14, 0, 23]).fill((x, y, z) => {
      if (z < 14) return legs(x, y, 10.5, 10.5) ? oak(x, y, z) : null;
      if (z < 17) return within(x, y, 13.5, 13.5) ? oak(x, y, z) : null;
      // A bowl of apples.
      const d = length(x + MID, y + MID);
      if (z < 20)
        return d < 3.6 + (z - 17) && d > z - 15 ? 0x6f9fc0 : z < 18 && d < 3 ? 0x5a88a8 : null;
      for (const [ax, ay] of [
        [-2.5, 0],
        [2.5, -1],
        [0, 2.6],
      ] as const)
        if (length(x + MID - ax, y + MID - ay, z - 19.5) < 2.6) return ax > 1 ? 0x9cc24e : 0xd8483c;
      return null;
    }),

  chair: (tint = 0) =>
    new Model([-9, 9, -9, 9, 0, 28]).fill((x, y, z) => {
      if (z < 8) return legs(x, y, 6.5, 6.5) ? oak(x, y, z) : null;
      if (z < 10) return within(x, y, 8, 8) ? oak(x, y, z) : null;
      if (z < 11) return within(x, y, 6.5, 6.5) ? (QUILTS[tint]?.[tint] ?? 0) : null;
      if (y >= -5 || Math.abs(x + MID) > 8) return null;
      if (Math.abs(x + MID) > 5.5) return oak(x, y, z);
      return (z > 22 && z < 27) || (z > 14 && z < 18) ? TIMBER : null;
    }),

  stove: () =>
    new Model([-13, 13, -14, 12, 0, 46]).fill((x, y, z) => {
      if (z >= 24) return length(x - 6, y + 8) < 3 ? (z % 8 < 1 ? 0x6a6875 : 0x4b4a55) : null;
      if (z < 3) return legs(x, y + 1, 10, 10) ? 0x35343d : null;
      if (z >= 21)
        return within(x, y + 1, 12.5, 12.5)
          ? z >= 23 && Math.abs(length(x + 5, y - 4) - 4) < 0.8
            ? 0x35343d
            : 0x6a6875
          : null;
      if (!within(x, y + 1, 11.5, 11.5)) return null;
      const door = Math.max(Math.abs(x + MID) - 6, Math.abs(z - 11) - 4);
      if (y >= 9) {
        if (door < 0) return hash(x, z, 0, 206) > (z - 6) / 10 ? 0xffc04a : 0xf0782e;
        if (door < 2) return 0xc9a653;
      }
      return 0x4b4a55;
    }),

  shelf: () =>
    new Model([-14, 14, -15, -3, 0, 42]).fill((x, y, z) => {
      const side = Math.abs(x + MID) > 12;
      if (side || y < -13 || z < 3 || z >= 39) return oak(x, y, z);
      const [row, up] = [Math.floor((z - 3) / 12), (z - 3) % 12];
      if (up >= 10) return TIMBER;
      // Books, of their own heights and colours, and a gap or two.
      const book = Math.floor((x + 14) / 3);
      const tall = 5 + Math.floor(hash(book, row, 0, 207) * 4);
      if (up >= tall || y > -5 || hash(book, row, 1, 208) > 0.9) return null;
      if (Math.floor(up) === 1 || Math.floor(up) === tall - 2) return 0xf0c654;
      return (
        [0xb7473f, 0x3a7fb5, 0x5fa04a, 0x8f6fe0, 0xd99a1e][
          Math.floor(hash(book, row, 2, 209) * 5)
        ] ?? 0
      );
    }),

  lamp: () =>
    new Model([-8, 8, -8, 8, 0, 40]).fill((x, y, z) => {
      const d = length(x + MID, y + MID);
      if (z < 2) return d < 6 ? TIMBER : null;
      if (z < 27) return d < 1.6 ? oak(x, y, z) : null;
      const shade = 7.6 - (z - 27) * 0.32;
      return z < 38 && d < shade ? (z < 29 || z > 35 ? 0xe0a13e : 0xffe9ae) : null;
    }),

  sink: () =>
    new Model([-14, 14, -14, 10, 0, 30]).fill((x, y, z) => {
      if (z < 16) {
        if (!within(x, y + 2, 13, 11)) return null;
        if (z < 2) return DARK;
        if (y >= 8 && Math.abs(z - 9) < 6 && Math.abs(x + MID) > 1 && Math.abs(x + MID) < 11)
          return Math.abs(Math.abs(x + MID) - 3) < 1 && Math.abs(z - 10) < 1 ? 0xf0c654 : 0x6f9f8f;
        return 0x86b5a5;
      }
      if (z < 19) {
        if (!within(x, y + 2, 14, 12)) return null;
        const bowl = length((x + MID) / 9, (y + MID) / 6.5);
        return bowl < 1 ? (z < 17 ? 0x8ccbdb : null) : LINEN;
      }
      // A pump, because there are no taps on the island.
      if (length(x + MID, y + 11) < 1.8 && z < 28) return 0x6a6875;
      if (Math.abs(x + MID) < 1.2 && y >= -11 && y < -3 && z >= 24 && z < 26) return 0x6a6875;
      return Math.abs(x + MID) < 1.2 && y < -3 && y > -5 && z >= 22 && z < 25 ? 0x6a6875 : null;
    }),

  bath: () =>
    new Model([-14, 14, -28, 28, 0, 18]).fill((x, y, z) => {
      const past = Math.max(0, Math.abs(y + MID) - 14);
      const d = length(x + MID, past);
      const rim = 14 + (Math.abs(y) > 20 ? (Math.abs(y) - 20) * 0.4 : 0);
      if (z >= rim) return null;
      const out = 10.5 + z * 0.2;
      if (z < 3)
        return Math.abs(Math.abs(y + MID) - 16) < 2 && Math.abs(Math.abs(x + MID) - 7) < 2
          ? 0xc9a653
          : null;
      if (d > out) return null;
      if (z >= rim - 2) return d > out - 3 ? 0xf8f6f0 : null;
      if (d > out - 2) return 0xd97f70;
      if (z < 10) return 0x6fc0d6;
      // Suds.
      return z < 13 && noise(x + 40, y + 40, 0, 5, 210) + (12 - z) * 0.1 > 0.66 ? 0xf4fbff : null;
    }),

  plant: (tint = 0) =>
    new Model([-13, 13, -13, 13, 0, 38]).fill((x, y, z) => {
      const pot = POTS[tint] ?? [0, 0];
      const d = length(x + MID, y + MID);
      if (z < 12) return d < 5 + z * 0.22 + (z > 8 ? 1 : 0) ? (z > 8 ? pot[0] : pot[1]) : null;
      // Leaves arching out from the middle, a few to each height.
      const turn = Math.atan2(y + MID, x + MID);
      const leaf = Math.floor((turn / Math.PI + 1) * 3.5);
      const reach = 6 + hash(leaf, 0, 0, 211) * 6;
      const arch = 13 + hash(leaf, 1, 0, 212) * 12 + d * 1.3 - (d * d) / (reach * 0.9);
      const middle = Math.abs((((turn / Math.PI + 1) * 3.5) % 1) - 0.5) * d;
      // One of them is in flower.
      if (tint === 1 && z > 24 && d < reach && hash(x >> 1, y >> 1, z >> 1, 219) > 0.9)
        return hash(x >> 1, y >> 1, 0, 220) > 0.5 ? 0xf0738a : 0xfbe3ea;
      if (d < reach && middle < 2.4 * (1 - d / reach) + 0.5 && Math.abs(z - arch) < 1.7)
        return middle < 0.5 ? 0x8fcf6a : leaf % 2 ? 0x4f9a48 : 0x62ad48;
      return d < 1.5 && z < 26 ? 0x4f8a40 : null;
    }),
};
