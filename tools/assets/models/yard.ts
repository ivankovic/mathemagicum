// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * What people keep in front of their houses. Each household is known by it,
 * in the order they have in `src/world/furnish.ts`: cooks, reads, grows
 * things, paints, likes a bath, collects clocks, a family, has been to sea.
 */

import { hash, length, noise } from "../noise";
import { type Color, MID, type Model, VOXEL } from "../voxel";
import { type House, TIMBER, wood } from "./houses";

type Draw = (x: number, y: number, z: number) => Color | null;

const LEAF = [0x4c8a45, 0x5fa04a, 0x6fae55] as const;
const leaf = (x: number, y: number, z: number): Color =>
  LEAF[Math.floor(hash(x * 2, y * 2, z * 2, 80) * 3)] ?? 0;
const BLOOM = [0xe7657a, 0xf2c14e, 0xfbf3ea, 0x8f7fd0, 0xf08a4b] as const;
const RAINBOW = [0xd8473f, 0xf08a3c, 0xf5cf4a, 0x5fae52, 0x4a8fd0, 0x7d5fc0] as const;

/** Draw something small about a spot, `reach` to every side and `tall` high, from `up`. */
function put(m: Model, [cx, cy, up = 0]: readonly number[], reach: number, tall: number, fn: Draw) {
  for (let z = 0; z < tall; z += VOXEL)
    for (let y = -reach; y < reach; y += VOXEL)
      for (let x = -reach; x < reach; x += VOXEL) {
        const color = fn(x + MID, y + MID, z);
        if (color !== null) m.set((cx ?? 0) + x, (cy ?? 0) + y, up + z, color);
      }
}

type Thing = (m: Model, at: readonly number[]) => void;

const cabbage: Thing = (m, at) =>
  put(m, at, 4, 5, (x, y, z) => {
    const d = length(x, y, (z - 1.5) * 1.1);
    if (d > 3.4) return null;
    return d < 2.6 || hash(x * 2, y * 2, z * 2, 81) > 0.7 ? 0xb4d88a : 0x7fb865;
  });

const carrots: Thing = (m, at) =>
  put(m, at, 3, 8, (x, y, z) => {
    if (z < 1.5) return length(x, y) < 1.6 ? 0xee8a3a : null;
    return length(x, y) < z * 0.35 && hash(x * 2, y * 2, z, 82) > 0.35 ? leaf(x, y, z) : null;
  });

const flower =
  (color: Color, tall = 8): Thing =>
  (m, at) =>
    put(m, at, 3, tall + 3, (x, y, z) => {
      const head = length(x, y, z - tall);
      if (head < 2.1) return head < 0.9 || (y > 1.2 && Math.abs(x) < 0.7) ? 0xf7dd7a : color;
      if (length(x, y) < 0.6 && z < tall) return 0x4c8a45;
      return z < 4 && length(x, y) < 2.6 - z * 0.4 && hash(x * 2, y * 2, z * 2, 83) > 0.4
        ? leaf(x, y, z)
        : null;
    });

const sunflower: Thing = (m, at) =>
  put(m, at, 5, 30, (x, y, z) => {
    const d = length(x, z - 24);
    if (y > -0.5 && y < 1.5 && d < 4.8) {
      if (d < 2.2) return 0x6b4327;
      return Math.sin(Math.atan2(z - 24, x) * 9) > -0.6 || d < 3.6 ? 0xf5c638 : null;
    }
    if (length(x, y) < 0.8 && z < 24) return 0x4c8a45;
    return Math.abs(z - 9 - Math.abs(x) * 0.6) < 0.9 && Math.abs(x) < 4 && Math.abs(y) < 1.4
      ? 0x5fa04a
      : null;
  });

const lavender: Thing = (m, at) =>
  put(m, at, 4, 10, (x, y, z) => {
    const d = length(x, y);
    if (d > 2 + z * 0.22 || z > 9 - d * 0.7) return null;
    if (hash(x * 2, y * 2, 0, 84) < 0.3) return null;
    return z > 4.5 ? (hash(x * 2, y * 2, z, 85) > 0.5 ? 0x8f7fd0 : 0xa698e0) : 0x6f9a63;
  });

const topiary: Thing = (m, at) =>
  put(m, at, 5, 23, (x, y, z) => {
    const d = length(x, y);
    if (z < 6) return d < 0.9 ? TIMBER : null;
    if (length(d, z - 10) < 4.6 || length(d, z - 18) < 3) return leaf(x, y, z);
    return d < 0.9 && z < 18 ? TIMBER : null;
  });

const barrel: Thing = (m, at) =>
  put(m, at, 6, 13, (x, y, z) => {
    const d = length(x, y);
    if (d > 4.4 + Math.sin((z / 13) * Math.PI)) return null;
    if (z >= 11.5) return d > 3.8 ? 0x8d6a48 : null;
    if (z >= 10.5 && d < 3.8) return 0x5fb0cc;
    return (z > 2 && z < 3.5) || (z > 8.5 && z < 10) ? 0x6f6a70 : wood(at[0] ?? 0, y, z, 86);
  });

const bench: Thing = (m, at) =>
  put(m, at, 9, 13, (x, y, z) => {
    const across = Math.abs(x);
    if (across > 8 || y < -3 || y > 2.5) return null;
    if (z >= 5 && z < 6.5) return 0xc79a62;
    if (y < -1.5 && z >= 8 && z < 12.5) return z >= 10 && z < 10.5 ? null : 0xc79a62;
    if (across > 6 && across < 7.5 && (z < 5 || y < -1.5)) return TIMBER;
    // Left open where they stopped.
    return z < 7.5 && Math.abs(x - 2.5) < 2.2 && Math.abs(y) < 1.6
      ? z < 7 && z >= 6.5
        ? 0x4a72a3
        : Math.abs(x - 2.5) < 0.3
          ? 0xd9d0c0
          : 0xfbf7ea
      : null;
  });

const sundial: Thing = (m, at) =>
  put(m, at, 6, 15, (x, y, z) => {
    const d = length(x, y);
    if (z < 1.5) return d < 4.5 ? 0xa79f95 : null;
    if (z < 8) return d < 2.2 ? 0xb8afa3 : null;
    if (z < 9.5) return d < 5.5 ? (d > 4.6 ? 0xb39f7a : 0xe0d7c8) : null;
    return Math.abs(x) < 0.6 && z - 9.5 < (y + 3) * 0.8 && y < 3 ? 0xc99a3a : null;
  });

/** Clothes on a line, from `at` for 24 along. */
const washing: Thing = (m, at) =>
  put(m, at, 14, 26, (x, y, z) => {
    if (length(Math.abs(x) - 12.5, y) < 0.9 && z < 24) return TIMBER;
    if (Math.abs(x) > 12.5 || Math.abs(y) > 0.6) return null;
    const line = 21 + (x / 12.5) ** 2 * 1.5;
    if (Math.abs(z - line) < 0.4) return 0xe9e2d0;
    if (z > line) return null;
    const i = Math.floor((x + 12.5) / 8.3);
    const along = Math.abs(((x + 12.5) % 8.3) - 4.15);
    if (i === 1) return along < 3.6 && z > line - 11 ? (z % 3 < 1 ? 0xf6efe0 : 0xd97f8f) : null;
    // A shirt, and a towel.
    if (i === 0)
      return (along < 2.3 && z > line - 9) || (along < 3.9 && z > line - 3.5) ? 0x7fb4d4 : null;
    return along < 2.8 && z > line - 8 ? 0xf5e3a0 : null;
  });

const ball: Thing = (m, at) =>
  put(m, at, 4, 7, (x, y, z) => {
    if (length(x, y, z - 3) > 3.2) return null;
    return Math.floor((Math.atan2(y, x) / Math.PI + 1) * 3) % 2 ? 0xf6efe0 : 0xd8473f;
  });

/** A stick with sails that turn in the wind, or would. */
const whirligig: Thing = (m, at) =>
  put(m, at, 5, 21, (x, y, z) => {
    const [d, angle] = [length(x, z - 15), Math.atan2(z - 15, x) + Math.PI];
    if (y > 0 && y < 1.2 && d < 4.8) {
      if (d < 1) return 0xf6efe0;
      const quarter = (angle / Math.PI) * 2;
      return quarter % 1 < 0.25 + (4.8 - d) * 0.15 ? (RAINBOW[Math.floor(quarter) % 4] ?? 0) : null;
    }
    return length(x, y) < 0.6 && z < 15 ? 0xe9e2d0 : null;
  });

const anchorAt = (x: number, z: number): boolean => {
  const ring = length(x, z - 15);
  const arms = length(x, z - 7);
  return (
    (ring < 2.4 && ring > 1.1) ||
    (Math.abs(x) < 0.9 && z > 1 && z < 13.5) ||
    (Math.abs(x) < 3.5 && Math.abs(z - 11) < 0.8) ||
    (arms > 4.9 && arms < 6.6 && z < 5.5) ||
    (Math.abs(Math.abs(x) - 5.6) < 1.6 && Math.abs(z - 5.5) < 1 + (5.6 - Math.abs(x)) * 0.4)
  );
};
const anchor: Thing = (m, at) =>
  put(m, at, 8, 18, (x, y, z) => (Math.abs(y) < 1 && anchorAt(x, z) ? 0x55606c : null));

const float =
  (color: Color): Thing =>
  (m, at) =>
    put(m, at, 4, 9, (x, y, z) => {
      if (length(x, y) < 0.7 && z > 5) return TIMBER;
      return length(x, y, z - 3) < 3.2 ? (z > 2 && z < 4 ? 0xf6efe0 : color) : null;
    });

/** The things in a garden, from beside the path outwards; -1 is the left. */
function planting(m: Model, n: number, wide: number, deep: number): void {
  const side = n & 8 ? 1 : -1;
  const [near, far] = [deep - 9, deep - 5];
  const slots: number[] = [];
  for (let x = 18; x <= wide - 5; x += 5) slots.push(x);
  const end = slots.at(-1) ?? 0;
  const row = (which: number, thing: (i: number) => Thing, y = far, skip = 0) => {
    for (const [i, x] of slots.entries())
      if (i >= skip) thing(i)(m, [which * x, y + (i % 2 ? 0.5 : -0.5)]);
  };
  const any = (i: number, seed: number) =>
    flower(BLOOM[Math.floor(hash(i, n, 0, seed) * 5)] ?? 0, 5 + hash(i, n, 1, seed) * 5);
  switch (n % 8) {
    case 0:
      row(side, () => cabbage);
      row(-side, () => carrots, far, 0);
      row(-side, () => carrots, near + 0.5, 2);
      barrel(m, [side * end, near - 1]);
      break;
    case 1:
      bench(m, [side * 28, near + 1]);
      row(side, () => lavender, far, 4);
      row(-side, () => lavender);
      break;
    case 2:
      for (const s of [-1, 1]) {
        row(s, (i) => any(i * s, 87));
        row(s, (i) => any(i * s, 88), near, 1);
        sunflower(m, [s * end, near - 1]);
        sunflower(m, [s * (end - 6), near - 2]);
      }
      break;
    case 3:
      for (const s of [-1, 1])
        for (const y of [near, far])
          row(s, (i) => flower(RAINBOW[(s < 0 ? slots.length - 1 - i : i) % 6] ?? 0, 7), y);
      break;
    case 4:
      washing(m, [side * 31, near + 2]);
      row(-side, (i) => (i % 2 ? lavender : any(i, 89)));
      break;
    case 5:
      sundial(m, [side * 30, near + 2]);
      for (const x of [18, end]) for (const s of [-1, 1]) topiary(m, [s * x, near + 2]);
      for (const x of slots.slice(1, -1)) flower(0xfbf3ea, 5)(m, [-side * x, far]);
      break;
    case 6:
      ball(m, [side * 24, far - 1]);
      whirligig(m, [side * 36, near + 1]);
      whirligig(m, [side * 43, near + 2]);
      row(-side, (i) => any(i, 90));
      break;
    default:
      anchor(m, [side * 30, near + 2]);
      for (const [i, x] of slots.slice(0, 4).entries())
        float([0xe8573f, 0xf2c14e, 0x4a8fd0][i % 3] ?? 0)(m, [-side * (x + i * 2.5), far - 1]);
      barrel(m, [side * end, near]);
  }
}

/** Beds either side of a path to the door, inside a fence, a hedge, or a row of stones. */
export function frontGarden(
  m: Model,
  front: number,
  [wide, deep]: readonly [number, number],
  n: number,
): void {
  const edging = n % 8 === 7 ? 3 : n % 8 ? (n + (n >> 2)) % 3 : 0;
  const paint = [0xf6f0e2, 0x7fa9b8, 0xc79a62][(n >> 1) % 3] ?? 0;
  m.fill(
    (x, y, z) => {
      if (y < front - 4 || z >= 12) return null;
      const across = Math.abs(x + MID);
      // Its flagstones.
      if (across < 9 && y >= front + 6 && y < deep) {
        const stone = length(x + MID - (y > front + 10 ? 1.5 : -1.5), ((y - front - 6) % 6) - 2.7);
        return z < 1 && stone < 5.5 && (y - front - 6) % 6 > 0.5 ? 0xb3aaa0 : null;
      }
      // Round the front, and back along the sides to the house.
      const [toSide, toFront] = [wide - 1 - across, deep - 1 - y];
      const inward = Math.min(toSide, toFront);
      const along = toFront < toSide ? x + 100 : y + 100;
      if (across < 11 || inward < 0) return null;
      const post = across < 13 || (toSide < 2.5 && toFront < 2.5);
      if (edging === 0) {
        if (inward < 2) {
          if (z < (post ? 11 : 8.5 - Math.abs((along % 4) - 1.5) * 0.7) && (post || along % 4 < 3))
            return inward < 1.5 ? paint : null;
          if (inward >= 1 && ((z >= 2.5 && z < 4) || (z >= 5.5 && z < 7))) return paint;
        }
      } else if (edging === 1) {
        if (inward < 3.5 && z < 4 + noise(x + 99, y + 99, 0, 4, 91) * 3) return leaf(x, y, z);
      } else if (edging === 2) {
        const stone = Math.floor(along / 5);
        if (inward < 3 && z < 2 + hash(stone, n, 0, 92) * 2 && along % 5 > 0.5)
          return hash(stone, n, 1, 92) > 0.5 ? 0xb9b2a8 : 0xa39c93;
      } else {
        // Rope, from post to post.
        const part = (along % 11) - 5.5;
        if (inward < 2 && (post || Math.abs(part) > 4.6) && z < 8) return TIMBER;
        if (inward < 1.5 && inward >= 0.5 && Math.abs(z - 4.5 - (part / 5.5) ** 2 * 2) < 0.7)
          return 0xd9c08a;
      }
      if (across < 13 || z >= 1 || y < front) return null;
      return noise(x + 99, y + 99, 0, 3, 93) > 0.55 ? 0x7a573c : 0x6b4a33;
    },
    [-wide, wide, front - 4, deep, 0, 12],
  );
  planting(m, n, wide, deep);
}

/** Where there is no garden, and nothing at the windows: a pot under each. */
export function pots(m: Model, { half, windows }: House, n: number): void {
  const plants = [carrots, lavender, topiary, flower(0xe8573f, 7), lavender, topiary] as const;
  const plant = plants[(n >> 2) % plants.length] as Thing;
  const glaze = [0xc26a45, 0x4a7fa5, 0xd9a441, 0x6f8f4f][(n >> 3) % 4] ?? 0;
  for (const [x, up] of windows) {
    if (up > 30) continue;
    const at = [x, half[1] + 4];
    plant(m, [...at, 5]);
    put(m, at, 4, 6, (dx, dy, z) => {
      const d = length(dx, dy);
      if (d > 2.6 + z * 0.18) return null;
      return z >= 5 && d < 2.8 ? 0x6b4a33 : z >= 4.5 ? 0xe9dcc2 : glaze;
    });
  }
}

/** The picture on each household's sign; `u` across and `v` up, both from its middle. */
const PICTURES: readonly ((u: number, v: number) => Color | null)[] = [
  // A pot, steaming.
  (u, v) => {
    if (v > -3.5 && v < 0.5 && Math.abs(u) < 3.2) return 0x4b4a55;
    if (Math.abs(v + 0.5) < 0.7 && Math.abs(u) < 4.6) return 0x4b4a55;
    return v > 1.2 && v < 4 && Math.abs(Math.abs(u) - 1.4 - Math.sin(v * 2) * 0.4) < 0.5
      ? 0x9aa7ad
      : null;
  },
  // An open book, its blue cover showing all round.
  (u, v) => {
    const page = v + Math.abs(Math.abs(u) - 2.4) * 0.3;
    if (Math.abs(u) > 5.2 || page < -3.4 || page > 3.4) return null;
    if (Math.abs(u) < 0.5 || Math.abs(u) > 4.3 || page < -2.4 || page > 2.5) return 0x2f62a8;
    return 0xffffff;
  },
  // A flower.
  (u, v) => {
    const d = length(u, v);
    if (d < 1.5) return 0xf2c14e;
    return d < 3.4 + Math.cos(Math.atan2(v, u) * 5) * 1.3 ? 0xe7657a : null;
  },
  // A palette.
  (u, v) => {
    if (length(u / 4.7, v / 3.7) > 1) return null;
    if (length(u - 2, v + 1.4) < 0.9) return null;
    const dab = [-2.6, -0.6, 1.6].findIndex((at, i) => length(u - at, v - 1 - (i % 2)) < 0.95);
    return dab < 0 ? 0xa87c4f : ([0xd8473f, 0xf5cf4a, 0x4a8fd0][dab] ?? 0);
  },
  // A duck.
  (u, v) => {
    if (length(u - 1.8, v - 2.2) < 0.5) return 0x33323a;
    if (length(u - 1.4, v - 1.8) < 1.9 || length(u / 4, (v + 1.6) / 2.2) < 1) return 0xf5c638;
    return u > 3 && u < 4.8 && Math.abs(v - 1.6) < 0.7 ? 0xe8773f : null;
  },
  // A clock.
  (u, v) => {
    const d = length(u, v);
    if (d > 4.6) return null;
    if (d > 3.8) return 0xb9822e;
    const hand = (Math.abs(u) < 0.5 && v > 0) || (Math.abs(v) < 0.5 && u > 0 && u < 2.6);
    return hand && d < 3.3 ? 0x33323a : 0xffffff;
  },
  // A heart.
  (u, v) => {
    const [a, b] = [u / 3.6, (v + 0.6) / 3.4];
    return (a * a + b * b - 1) ** 3 - a * a * b * b * b < 0 ? 0xd8473f : null;
  },
  // An anchor.
  (u, v) => (anchorAt(u * 1.8, (v + 4.6) * 1.85) ? 0x3f5f8a : null),
];

/** Hung out beyond the eaves, over the door and over everybody's head. */
export function hangSign(m: Model, front: number, n: number): void {
  const picture = PICTURES[n % 8];
  const [out, up] = [front + 10.5, 53];
  put(m, [0, front + 5, up - 8], 9, 18, (u, dy, z) => {
    const [v, y] = [z - 8, front + 5 + dy];
    const d = length(u, v);
    if (Math.abs(y - out) < 1 && d < 7.6) return d > 6.4 ? 0x5b4334 : (picture?.(u, v) ?? 0xf6ead0);
    // On two iron arms.
    return y < out && y > front && Math.abs(Math.abs(u) - 4) < 0.6 && Math.abs(v - 5) < 0.6
      ? 0x4b4a55
      : null;
  });
}
