// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { hash, length, noise } from "../noise";
import { MID, Model, SHINES, VOXEL } from "../voxel";
import { TIMBER, wood } from "./houses";

/** Anton's: round, of stone, with a gallery to measure the land from and a flag over it. */
export function tower(): Model {
  const [BODY, GALLERY, ROOM, EAVES, TIP] = [23, 88, 19, 120, 164];
  const m = new Model([-34, 34, -34, 34, 0, 186]);
  m.fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    if (d > 33) return null;
    const angle = Math.atan2(y + MID, x + MID) + Math.PI;
    if (z < GALLERY) {
      // Wider at the foot, and flaring again to carry the gallery.
      const wide = BODY + Math.max(0, 10 - z) * 0.3 + Math.max(0, z - GALLERY + 9) * 0.9;
      if (d > wide || d < wide - 4) return null;
      if (z >= 46 && z < 49) return 0xd9d0c0;
      const course = Math.floor(z / 5);
      const block = Math.floor(angle * 3.2 + (course % 2) * 0.5);
      if (z % 5 < VOXEL) return 0xa39a8c;
      return [0xb9b0a1, 0xc4bbab, 0xcec5b5][Math.floor(hash(block, course, 0, 70) * 2.99)] ?? 0;
    }
    if (z < GALLERY + 3) return d < 32 ? wood(x, y, z, 71) : null;
    if (z < GALLERY + 14 && d > 29.5 && d < 31.5) {
      const post = (angle * 9) % 1 < 0.22;
      return z >= GALLERY + 12 || post ? TIMBER : null;
    }
    if (z < EAVES) {
      if (d > ROOM || d < ROOM - 3) return null;
      if (z < GALLERY + 6 || z >= EAVES - 4) return TIMBER;
      // Glass all the way round, between uprights.
      const part = ((angle / Math.PI) * 6) % 1;
      if (part < 0.16 || part > 0.84) return TIMBER;
      return z > 108 ? 0x9fd6e0 : 0x79b9cc;
    }
    return null;
  });
  // A roof like a hat, a little hollow in its slope.
  m.fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    if (z >= EAVES - 3 && z < TIP) {
      const up = (z - EAVES + 3) / (TIP - EAVES + 3);
      const wide = 29 * (1 - up) ** 1.25 + 1;
      if (d > wide || d < wide - 5) return null;
      const row = Math.floor(z / 4);
      const angle = Math.atan2(y + MID, x + MID) + Math.PI;
      if (z < EAVES - 1) return 0x35527a;
      const slate = Math.floor(angle * 3.5 + (row % 2) * 0.5);
      return [0x3f6595, 0x4a72a3, 0x5680b1][Math.floor(hash(slate, row, 0, 72) * 2.99)] ?? 0;
    }
    if (z >= TIP && d < 1.2) return z < 184 ? 0xd9c9a0 : 0xf2cf63;
    if (z >= TIP && z < TIP + 4 && d < 3) return 0xf2cf63;
    // The flag flies towards the light, where both sides of the island see it.
    if (z >= 172 && z < 183 && x >= 1 && x < 17) {
      const wave = Math.sin(x * 0.4) * 1.6;
      const notch = x > 11 && Math.abs(z - 177.5) < x - 11;
      return Math.abs(y - wave) < 0.8 && !notch ? 0xd8574c : null;
    }
    return null;
  });
  // The door, a window over it, and a triangle in gold: what he does.
  m.fill((x, y, z) => {
    const across = Math.abs(x + MID);
    const face = Math.sqrt(Math.max(0, BODY * BODY - across * across));
    if (y > 0 && y < 32 && across < 12 && z < 3) return 0x9d958c;
    // On a flat plate, so that it is a triangle from wherever it is seen.
    const rise = z - 66;
    const half = (14 - rise) * 0.62;
    if (rise >= 0 && rise < 14 && across < half && y > face - 1 && y < BODY + 1.5) {
      const rim = rise < 2 || across > half - 2.2;
      return rim ? 0xf2c14e : 0x4a5f7a;
    }
    if (y < face - 3 || y > face + 4 || z < 3 || y < 0) return null;
    const arch = length(across, Math.max(0, z - 24));
    if (arch < 8) {
      if (y >= face) return -1;
      if (x >= 4 && x < 5 && z >= 16 && z < 18) return 0xf2cf63;
      return (x + 20) % 4 < VOXEL ? 0x6b4327 : 0x85562f;
    }
    if (arch < 11 && y < face + 1.5) return 0x8f8780;
    const pane = length(across, Math.max(0, z - 58, 53 - z));
    if (pane < 4.5) return y >= face ? -1 : Math.abs(x + MID) < 0.6 ? 0xf8f2e2 : 0x79b9cc | SHINES;
    if (pane < 6.5 && y < face + 1) return 0xe6dece;
    return null;
  });
  return m;
}

export function well(): Model {
  const m = new Model([-17, 17, -17, 17, 0, 46]);
  m.fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    if (z < 13 && d < 13 && d > 9) {
      const block = Math.floor((Math.atan2(y, x) + 4 + (z >> 2) * 0.3) / 0.6);
      return z >= 11
        ? 0xc0b7aa
        : ([0x8f8780, 0x9f978d, 0xaca397][Math.floor(hash(block, z >> 2, 0, 48) * 3)] ?? 0);
    }
    if (z < 7 && d <= 9) return 0x4aa3c8;
    if (z < 34 && Math.abs(y + MID) < 2 && Math.abs(Math.abs(x + MID) - 11) < 2)
      return wood(x, y, z);
    if (z >= 26 && z < 28 && Math.abs(y + MID) < 1.5 && Math.abs(x) < 11) return TIMBER;
    if (z >= 20 && z < 26 && length(x, y) < 0.8) return 0xd9c9a0;
    if (z >= 14 && z < 20 && length(x, y) < 3.4) return z >= 18 && z < 19 ? 0x6f6a6a : 0x94693f;
    const roof = 32 + (16 - Math.abs(y + MID)) * 0.75;
    if (z >= roof - 1 && z < roof + 2 && Math.abs(x + MID) < 16)
      return Math.floor((16 - Math.abs(y)) / 4) % 2 ? 0xc9624c : 0xb8543f;
    return null;
  });
  return m;
}

export function fencePost(): Model {
  return new Model([-3, 3, -3, 3, 0, 18]).fill((x, y, z) =>
    Math.max(Math.abs(x + MID), Math.abs(y + MID)) < (z > 16 ? 1.6 : 2.6)
      ? wood(x, y, z, 49)
      : null,
  );
}

/** Rails from a post to the edge of its tile: 0 +x, 1 +y, 2 -x, 3 -y. */
export function fenceRail(side: number): Model {
  return new Model([-16, 16, -16, 16, 0, 15]).fill((x, y, z) => {
    if (!((z >= 5 && z < 8) || (z >= 11 && z < 14))) return null;
    const [along, across] = side % 2 ? [y, x] : [x, y];
    if (Math.abs(across + MID) > 1) return null;
    return (side < 2 ? along >= 2 : along < -2) ? wood(x, y, z, 50) : null;
  });
}

export function lamp(): Model {
  return new Model([-6, 6, -6, 6, 0, 46]).fill((x, y, z) => {
    const d = Math.max(Math.abs(x + MID), Math.abs(y + MID));
    if (z < 3) return d < 4 ? 0x6f6a70 : null;
    if (z < 31) return d < 1.6 ? 0x4b4a55 : null;
    if (z < 33) return d < 4 ? 0x4b4a55 : null;
    if (z < 41)
      return d > 2.6 && d < 4 && Math.abs(x + MID) > 2.6 && Math.abs(y + MID) > 2.6
        ? 0x4b4a55
        : d < 3
          ? 0xffe08a | SHINES
          : null;
    return d < 5.5 - (z - 41) * 1.1 ? 0x4b4a55 : null;
  });
}

export function signpost(): Model {
  return new Model([-13, 13, -4, 4, 0, 32]).fill((x, y, z) => {
    if (Math.abs(x + MID) < 1.6 && Math.abs(y + MID) < 1.6) return wood(x, y, z, 51);
    if (y < 1 || y >= 3) return null;
    // Two arrows, one each way: a signpost nobody has to be able to read.
    const right = 11 - Math.abs(z - 25);
    const left = 11 - Math.abs(z - 16);
    if (Math.abs(z - 25) < 4 && x > -7 && x < right)
      return z >= 25 && z < 26 && x > -4 && x < 7 ? 0x6b4a30 : 0xc79a62;
    if (Math.abs(z - 16) < 4 && x < 7 && x > -left)
      return z >= 16 && z < 17 && x < 4 && x > -7 ? 0x6b4a30 : 0xc79a62;
    return null;
  });
}

const GREY = [0x9b9691, 0xa8a39c] as const;
const WARM = [0xa8917c, 0xb59f89] as const;
const SLATE = [0x7f8894, 0x8d97a3] as const;

/** The lumps each is made of: where, how big each way, how far turned. Then how mossy, 0 to 1. */
const ROCKS = [
  { lumps: [[0, 0, 8, 7, 8, 0]], colors: GREY, moss: 0.45 },
  { lumps: [[0, 0, 11, 9, 15, 0]], colors: GREY, moss: 0.45 },
  // A flat slab, a leaning tooth, a pair, and a scatter of small ones.
  { lumps: [[0, 0, 12, 8, 6, 0.7]], colors: SLATE, moss: 0.3 },
  {
    lumps: [
      [-1, 1, 6, 7, 18, 0.4],
      [6, 4, 5, 4, 5, 0],
    ],
    colors: SLATE,
    moss: 0.5,
  },
  {
    lumps: [
      [-4, 3, 8, 6, 10, 0.5],
      [6, -4, 6, 6, 6, 0],
    ],
    colors: WARM,
    moss: 0.35,
  },
  {
    lumps: [
      [-6, 2, 4, 3.5, 4, 0],
      [2, -5, 5, 4, 5, 0.8],
      [5, 5, 3.5, 3, 3, 0],
      [-2, 8, 2.5, 2, 2, 0],
    ],
    colors: GREY,
    moss: 0,
  },
] as const;

export function rock(variety: number): Model {
  const { lumps, colors, moss } = ROCKS[variety] as (typeof ROCKS)[number];
  const seed = 53 + variety * 3;
  return new Model([-15, 15, -15, 15, 0, 22]).fill((x, y, z) => {
    for (const [cx, cy, rx, ry, rz, turn] of lumps) {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const [u, v] = [(x - cx) * cos + (y - cy) * sin, (y - cy) * cos - (x - cx) * sin];
      const near = length(u / rx, v / ry, z / rz);
      if (near > 1.25) continue;
      const bump = (noise(x + 50, y + 50, z, 5, seed) - 0.5) * 0.55;
      if (near > 0.95 + bump) continue;
      if (z > rz * 0.6 && noise(x + 50, y + 50, 0, 4, seed + 2) > 1 - moss) return 0x7fa35c;
      return hash(x >> 2, y >> 2, z >> 2, 54) > 0.5 ? colors[0] : colors[1];
    }
    return null;
  });
}

/** A slate on legs, with a triangle chalked on it. */
export function easel(): Model {
  return new Model([-12, 12, -6, 8, 0, 36]).fill((x, y, z) => {
    if (z < 34 && Math.abs(Math.abs(x + MID) - 8) < 1.2 && Math.abs(y - 1) < 1.2)
      return wood(x, y, z, 60);
    if (z < 28 && Math.abs(x + MID) < 1.2 && Math.abs(y + 4 - z * 0.14) < 1.2)
      return wood(x, y, z, 60);
    if (z < 12 || z >= 32 || y < 2 || y >= 4 || Math.abs(x + MID) >= 11) return null;
    if (Math.abs(x + MID) > 9.5 || z < 14 || z >= 30) return 0xa67c4e;
    const chalk = z < 18 || x < -5 || Math.abs(z - 17 - (6 - x) * 0.8) < 0.7;
    return y >= 3 && chalk && x >= -6 && x <= 6 && z >= 17 && z <= 27 ? 0xf3f1e6 : 0x3d5a52;
  });
}

export function sundial(): Model {
  return new Model([-17, 17, -17, 17, 0, 28]).fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    if (z < 3) return d < 16 ? 0xa79f95 : null;
    if (z < 13) return d < 6 ? 0xb8afa3 : null;
    if (z < 16) {
      if (d >= 13) return null;
      const hour = ((Math.atan2(y + MID, x + MID) / Math.PI) * 6 + 12) % 1;
      return z >= 15 && d > 9 && d < 12 && (hour < 0.18 || hour > 0.82) ? 0x54504e : 0xd5ccbe;
    }
    return Math.abs(x - y) < 2 && z < 16 + (x + y + 14) * 0.45 && x + y > -14 && x + y < 10
      ? 0xc99a3a
      : null;
  });
}

export function boat(): Model {
  return new Model([-13, 13, -26, 26, 0, 14]).fill((x, y, z) => {
    const taper = 1 - (Math.abs(y + MID) / 26) ** 2.6;
    const half = 11 * taper * (0.72 + z * 0.035);
    const rim = 9 + Math.abs(y) * 0.12;
    if (z > rim || Math.abs(x + MID) > half) return null;
    if (z >= 3 && Math.abs(x + MID) < half - 2 && Math.abs(y) < 22) {
      const seat = Math.abs(Math.abs(y) - 9) < 2.5 && z >= 6 && z < 8;
      return seat ? 0xb98d5b : null;
    }
    return z > rim - 2 ? 0xf3efe2 : z > 4 ? 0xc8453e : 0x9a3630;
  });
}

export function crate(): Model {
  return new Model([-9, 9, -9, 9, 0, 16]).fill((x, y, z) => {
    if (Math.max(Math.abs(x + MID), Math.abs(y + MID)) > 8) return null;
    if (z >= 13) {
      // Fish, heaped.
      const fish = length(((x + 20) % 7) - 3, ((y + 20) % 5) - 2, (z - 13) * 1.5);
      return Math.max(Math.abs(x + MID), Math.abs(y + MID)) < 7 && fish < 3
        ? 0x8fb8cc
        : z < 14
          ? 0x7d5733
          : null;
    }
    const edge = [x, y].some((v) => Math.abs(v + MID) > 6.4 && Math.abs(v + MID) < 8) && z % 4 < 1;
    return edge ? 0x7d5733 : wood(x, y, z, 61);
  });
}
