// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { INK } from "../ink";
import { hash, length, noise } from "../noise";
import { type Color, MID, Model, VOXEL } from "../voxel";

type Blob = readonly [x: number, y: number, z: number, radius: number];

/** A crown built from overlapping balls with a ragged surface. */
function crown(m: Model, blobs: readonly Blob[], colors: readonly Color[], seed: number): Model {
  return m.mould((x, y, z) => {
    for (const [i, [bx, by, bz, r]] of blobs.entries()) {
      if (length(x - bx, y - by, (z - bz) * 1.12) > r + 2) continue;
      const bump = (noise(x + 64, y + 64, z, 4, seed) - 0.5) * 3.4;
      if (length(x - bx, y - by, (z - bz) * 1.12) > r + bump) continue;
      const tone = noise(x + 64, y + 64, z, 7, seed + 1);
      return (
        colors[Math.min(colors.length - 1, Math.floor(tone * colors.length + (i % 2) * 0.3))] ?? 0
      );
    }
    return null;
  });
}

/** `lean` is how far it goes over to +x, and back to -y, for each unit it climbs. */
function trunk(
  m: Model,
  radius: number,
  height: number,
  colors: readonly [Color, Color],
  lean = 0,
): Model {
  return m.fill((x, y, z) => {
    if (z < 0 || z >= height) return null;
    const flare = Math.max(0, 3 - z) * 0.7;
    if (length(x - lean * z, y + lean * z) > radius + flare) return null;
    return Math.sin(Math.atan2(y, x) * 5 + z * 0.12) > 0.8 ? colors[1] : colors[0];
  });
}

/** Fruit, or blossom: little balls sitting on the side of a crown that is seen. */
function dotted(
  m: Model,
  blobs: readonly Blob[],
  colors: readonly Color[],
  count: number,
  size: number,
  seed: number,
): Model {
  for (let i = 0; i < count; i++) {
    const [bx, by, bz, r] = blobs[i % blobs.length] as Blob;
    // Round the front half, from low on it to near the top.
    const turn = Math.PI * (hash(i, 1, 0, seed) * 1.3 - 0.4);
    const up = Math.PI * (hash(i, 2, 0, seed) * 0.5 - 0.08);
    const [x, y] = [bx + Math.cos(turn) * Math.cos(up) * r, by + Math.sin(turn) * Math.cos(up) * r];
    const z = bz + (Math.sin(up) * r) / 1.12;
    const color = colors[i % colors.length] ?? 0;
    for (let dz = -size; dz <= size; dz += VOXEL)
      for (let dy = -size; dy <= size; dy += VOXEL)
        for (let dx = -size; dx <= size; dx += VOXEL)
          if (length(dx, dy, dz) <= size) m.set(x + dx, y + dy, z + dz, color);
  }
  return m;
}

const BARK = [0x7a5538, 0x65442d] as const;

/** A crown's balls: a big one, and smaller ones crowding round it, never twice alike. */
function crowd(
  seed: number,
  count: number,
  [x, y, z, r]: Blob,
  /** Under 1 is wide and flat, over 1 tall. */
  tall = 1,
): Blob[] {
  const blobs: Blob[] = [[x, y, z, r]];
  const start = hash(seed, 0, 0, 33) * 6;
  for (let i = 0; i < count; i++) {
    const angle = start + (i / count) * Math.PI * 2 + (hash(i, 1, 0, seed) - 0.5) * 0.7;
    const out = r * (0.62 + hash(i, 2, 0, seed) * 0.22) * (tall > 1 ? 0.7 : 1);
    blobs.push([
      x + Math.cos(angle) * out,
      y + Math.sin(angle) * out,
      z + (hash(i, 3, 0, seed) - 0.62) * r * tall,
      r * (0.58 + hash(i, 4, 0, seed) * 0.16),
    ]);
  }
  if (tall >= 1) blobs.push([x, y, z + r * 0.72 * tall, r * 0.62]);
  return blobs;
}

const DEEP = [0x35713c, 0x3f8242, 0x4c9449] as const;
const LEAF = [0x3f7f3e, 0x4b9145, 0x5ba34c] as const;
const LIME = [0x5c8f3c, 0x6fa446, 0x87b851] as const;

interface Oak {
  crown: Blob;
  balls: number;
  tall?: number;
  colors: readonly Color[];
  trunk: number;
  lean?: number;
  apples?: boolean;
}

const OAKS: readonly Oak[] = [
  { crown: [0, 0, 37, 14], balls: 5, tall: 0.8, colors: LEAF, trunk: 3.2 },
  { crown: [0, 0, 40, 13], balls: 5, tall: 1.2, colors: LEAF, trunk: 3 },
  // Old and broad.
  { crown: [0, 0, 36, 15.5], balls: 7, tall: 0.6, colors: DEEP, trunk: 4.2 },
  // Young, on a thin stem.
  { crown: [0, 0, 28, 10], balls: 4, colors: LIME, trunk: 2 },
  // Blown over a little by the wind off the sea.
  { crown: [5, -5, 36, 13], balls: 5, tall: 0.8, colors: LEAF, trunk: 3, lean: 0.14 },
  { crown: [0, 0, 32, 12.5], balls: 5, tall: 0.9, colors: LEAF, trunk: 2.8, apples: true },
];

export function oak(variety: number): Model {
  const { crown: main, balls, tall, colors, trunk: thick, lean, apples } = OAKS[variety] as Oak;
  const m = trunk(new Model([-28, 28, -28, 28, 0, 68]), thick, main[2] - 8, BARK, lean);
  const blobs = crowd(30 + variety * 7, balls, main, tall);
  crown(m, blobs, colors, 30 + variety * 7);
  return apples ? dotted(m, blobs, [0xd8433c, 0xe3604a], 22, 1.5, 38) : m;
}

const BLOSSOMS = [
  { crown: [0, 0, 32, 12], balls: 4, colors: [0xe58fae, 0xf0a7c0, 0xf8c3d3, 0xfbdde4] },
  { crown: [2, -2, 31, 13], balls: 6, colors: [0xefb9cb, 0xf6cfda, 0xfae2e8, 0xfff4f5] },
  { crown: [-1, 1, 28, 10.5], balls: 4, colors: [0xd9749c, 0xe68bad, 0xf0a7c0, 0xf8c3d3] },
] as const;

export function blossom(variety: number): Model {
  const { crown: main, balls, colors } = BLOSSOMS[variety] as (typeof BLOSSOMS)[number];
  const m = trunk(new Model([-26, 26, -26, 26, 0, 56]), 2.6, 22, [0x6d4b45, 0x573a37]);
  return crown(m, crowd(51 + variety * 5, balls, main, 0.8), colors, 51 + variety * 5);
}

/** How it stands, then the balls of its crown. The last has turned early. */
const BIRCHES = [
  {
    lean: 0,
    colors: [0x86b04a, 0x9bc157, 0xb1cf66],
    blobs: [
      [0, 0, 36, 10],
      [-4, 4, 28, 8],
      [3, -3, 46, 8],
    ],
  },
  {
    lean: 0.1,
    colors: [0x7ba648, 0x8fb953, 0xa6ca62],
    blobs: [
      [3, -3, 34, 9],
      [6, -2, 42, 8],
      [4, -7, 50, 6],
      [-1, 1, 27, 6],
    ],
  },
  {
    lean: -0.05,
    colors: [0xc79a38, 0xd9b04a, 0xe8c763],
    blobs: [
      [-1, 1, 33, 9],
      [-4, -2, 40, 8],
      [2, 4, 29, 7],
    ],
  },
] as const;

export function birch(variety: number): Model {
  const { lean, colors, blobs } = BIRCHES[variety] as (typeof BIRCHES)[number];
  const m = new Model([-17, 17, -17, 17, 0, 62]).fill((x, y, z) =>
    z < 34 && length(x - lean * z, y + lean * z) <= 2.1
      ? hash(x >> 1, (y >> 1) + variety, z, 23) > 0.84
        ? 0x54504e
        : 0xe9e4d8
      : null,
  );
  return crown(m, blobs, colors, 61 + variety);
}

const PINES = [
  { height: 56, wide: 13.5, layer: 12, colors: [0x3f8562, 0x347556, 0x2c664d] },
  { height: 66, wide: 13.5, layer: 12, colors: [0x3f8562, 0x347556, 0x2c664d] },
  // A sapling, a slim one, and a blue old spreading one.
  { height: 34, wide: 9, layer: 8, colors: [0x559a62, 0x468a58, 0x3a774d] },
  { height: 70, wide: 9.5, layer: 10, colors: [0x3a7d54, 0x306d4a, 0x285d41] },
  { height: 60, wide: 16.5, layer: 14, colors: [0x4a8a7a, 0x3c796c, 0x31685e] },
] as const;

export function pine(variety: number): Model {
  const { height, wide, layer: deep, colors } = PINES[variety] as (typeof PINES)[number];
  const low = height > 40 ? 9 : 5;
  const m = trunk(new Model([-21, 21, -21, 21, 0, height + 1]), wide / 5.6, low + 3, BARK);
  return m.fill((x, y, z) => {
    if (z < low) return null;
    const layer = (z - low) % deep;
    const taper = 1 - (z - low) / (height - low);
    const radius = wide * taper + 2.6 - layer * (5 / deep);
    const angle = Math.atan2(y, x) + variety;
    const ragged = Math.sin(angle * 7 + z * 0.2) * 1.1 * Math.min(1, taper * 2);
    if (length(x, y) > Math.max(0.6, radius + ragged)) return null;
    // Lightest along the fringe of each tier, and dark up under the next.
    return layer < deep * 0.3 ? colors[0] : layer < deep * 0.75 ? colors[1] : colors[2];
  });
}

interface Bush {
  blobs: readonly Blob[];
  colors: readonly Color[];
  dots?: readonly Color[];
  size?: number;
}

const BUSHES: readonly Bush[] = [
  {
    blobs: [
      [0, 0, 6, 8],
      [-5, 4, 4, 6],
      [5, -3, 5, 6],
    ],
    colors: [0x3e7d42, 0x4b9048, 0x5da150],
  },
  {
    blobs: [
      [0, 0, 6, 8],
      [-5, 4, 4, 6],
      [5, -3, 5, 6],
    ],
    colors: [0x3e7d42, 0x4b9048, 0x5da150],
    dots: [0xd8434e, 0xe8636a],
  },
  // Small and round.
  { blobs: [[0, 0, 5, 7]], colors: LIME },
  // Long and low, with blue berries.
  {
    blobs: [
      [-5, 6, 4, 6],
      [1, 0, 5, 7],
      [6, -6, 4, 5.5],
    ],
    colors: DEEP,
    dots: [0x5a6fd0, 0x7c8ee4],
  },
  // In flower.
  {
    blobs: [
      [-2, 2, 6, 8],
      [4, -4, 7, 7],
    ],
    colors: [0x47844a, 0x549750, 0x65a858],
    dots: [0xf7dbe6, 0xf0a7c0, 0xfff6fa],
    size: 1.4,
  },
];

export function bush(variety: number): Model {
  const { blobs, colors, dots, size = 1 } = BUSHES[variety] as Bush;
  const m = crown(new Model([-15, 15, -15, 15, 0, 20]), blobs, colors, 71 + variety);
  return dots ? dotted(m, blobs, dots, size > 1 ? 34 : 26, size, 27 + variety) : m;
}

const dots = (seed: number, count: number, spread: number): [number, number][] =>
  Array.from({ length: count }, (_, i) => [
    Math.round((hash(i, 1, 0, seed) - 0.5) * spread),
    Math.round((hash(i, 2, 0, seed) - 0.5) * spread),
  ]);

const STEM = 0x4b8f40;
const BLADE = 0x5fa04a;

/** One flower of each shape, its stem at `x, y`; `i` is which of its clump it is. */
const SHAPES = {
  daisy(m: Model, x: number, y: number, i: number, petal: Color, eye: Color): void {
    const top = 3 + (i % 3);
    m.box([x, x + 0.5, y, y + 0.5, 0, top], STEM);
    m.box([x + 0.5, x + 1.5, y, y + 0.5, 1, 1.5], BLADE);
    m.box([x - 1, x + 2, y - 0.5, y + 1.5, top, top + 0.5], petal);
    m.box([x - 0.5, x + 1.5, y - 1, y + 2, top, top + 0.5], petal);
    m.box([x, x + 1, y, y + 1, top + 0.5, top + 1], eye);
  },
  /** A cup held up on a straight stem, between two long leaves. */
  tulip(m: Model, x: number, y: number, i: number, petal: Color, eye: Color): void {
    const top = 5 + (i % 3);
    m.box([x + 0.5, x + 1, y + 0.5, y + 1, 0, top], STEM);
    m.box([x - 0.5, x, y + 1, y + 1.5, 0, 3], BLADE);
    m.box([x + 1.5, x + 2, y, y + 0.5, 0, 3.5], BLADE);
    m.box([x - 0.5, x + 2, y - 0.5, y + 2, top, top + 2], petal);
    m.box([x, x + 1.5, y, y + 1.5, top + 1.5, top + 2], eye);
    m.box([x - 0.5, x, y - 0.5, y, top + 2, top + 2.5], petal);
    m.box([x + 1.5, x + 2, y + 1.5, y + 2, top + 2, top + 2.5], petal);
  },
  /** Small bells all the way up a spire. */
  spire(m: Model, x: number, y: number, i: number, petal: Color, eye: Color): void {
    const top = 7 + (i % 4);
    m.box([x, x + 0.5, y, y + 0.5, 0, top], STEM);
    m.box([x - 1, x + 1.5, y, y + 0.5, 0.5, 1], BLADE);
    for (let z = 3; z < top; z++) {
      const wide = z > top - 2 ? 0 : 0.5;
      const color = z % 2 ? petal : eye;
      m.box([x - wide, x + 0.5 + wide, y, y + 0.5, z, z + 0.5], color);
      m.box([x, x + 0.5, y - wide, y + 0.5 + wide, z + 0.5, z + 1], color);
    }
  },
  /** Low and small, a carpet of them. */
  carpet(m: Model, x: number, y: number, i: number, petal: Color, eye: Color): void {
    m.box([x - 0.5, x + 1, y - 0.5, y + 1, 0, 0.5 + (i % 2) * 0.5], BLADE);
    m.box([x, x + 1, y, y + 1, 1 + (i % 2) * 0.5, 1.5 + (i % 2) * 0.5], i % 3 ? petal : eye);
  },
};

const FLOWERS: readonly (readonly [
  shape: keyof typeof SHAPES,
  petal: Color,
  eye: Color,
  count: number,
  spread: number,
])[] = [
  ["daisy", 0xf7f2ee, 0xf7d65a, 7, 18],
  ["daisy", 0xf0738a, 0xf7d65a, 8, 16],
  ["daisy", 0x8f8be8, 0xf7d65a, 7, 18],
  ["tulip", 0xe5483f, 0xa92f35, 6, 17],
  ["tulip", 0xf5c542, 0xd99a1e, 5, 15],
  ["spire", 0x8a63c9, 0xb18be0, 8, 17],
  ["spire", 0x5b8fe0, 0x8db6f2, 7, 16],
  ["carpet", 0xfdf6f0, 0xf6cfda, 26, 19],
  ["daisy", 0xf59a3c, 0x7a4a2a, 6, 17],
];

export function flowers(variety: number): Model {
  const [shape, petal, eye, count, spread] = FLOWERS[variety] as (typeof FLOWERS)[number];
  const m = new Model([-13, 13, -13, 13, 0, 12]);
  for (const [i, [x, y]] of dots(80 + variety, count, spread).entries())
    SHAPES[shape](m, x, y, i, petal, eye);
  return m;
}

/** Grass grown long: thick, tall and thin, in seed; and a fern. */
export function tuft(variety: number): Model {
  const m = new Model([-10, 10, -10, 10, 0, 14]);
  if (variety === 3) {
    for (let i = 0; i < 9; i++) {
      const angle = i * 0.7 + 0.2;
      const reach = 5.5 + hash(i, 1, 0, 84) * 3;
      for (let t = 0; t < 1; t += 0.03) {
        const [x, y] = [Math.cos(angle) * reach * t, Math.sin(angle) * reach * t];
        const z = 9 * t * (1.25 - t) * 1.6;
        // Leaflets either side of the rib, shorter towards the tip.
        const wide = Math.floor(t * 33) % 2 ? 1.6 * (1 - t) + 0.3 : 0;
        for (let w = -wide; w <= wide; w += VOXEL)
          m.set(
            x - Math.sin(angle) * w,
            y + Math.cos(angle) * w,
            z - Math.abs(w) * 0.3,
            Math.abs(w) < 0.4 ? 0x4d8f45 : i % 2 ? 0x6db35a : 0x5fa550,
          );
      }
    }
    return m;
  }
  const [count, spread, tall] = (
    [
      [17, 10, 3],
      [26, 14, 2],
      [13, 7, 6],
    ] as const
  )[variety] ?? [17, 10, 3];
  for (const [i, [x, y]] of dots(82 + variety * 5, count, spread).entries()) {
    const top = tall + (i % 5);
    for (let z = 0; z < top; z += VOXEL) {
      // Blades, bending one way or the other as they rise.
      const bend = (((i % 3) - 1) * z * z) / (tall * 7);
      m.set(x + bend, y - bend, z, z > tall ? 0x92c862 : 0x5fa04a);
      if (z < tall) m.set(x + VOXEL, y, z, 0x5fa04a);
      if (variety === 2 && z > top - 2 && i % 2) m.set(x + bend + VOXEL, y - bend, z, 0xd9c77a);
    }
  }
  return m;
}

const MUSHROOMS = [
  {
    caps: [
      [-2, 1, 3.6],
      [4, -2, 2.6],
      [2, 5, 2],
    ],
    color: 0xcf4a42,
    spot: 0xfaf0e4,
  },
  {
    caps: [
      [0, 0, 4.2],
      [-5, 3, 2.4],
    ],
    color: 0xa8713f,
    spot: 0xb9824d,
  },
  {
    caps: [
      [-4, 3, 2],
      [0, -1, 2.6],
      [3, 3, 1.8],
      [5, -4, 2.2],
      [-3, -4, 1.7],
    ],
    color: 0xe8cf9a,
    spot: 0xf3e2ba,
  },
] as const;

export function mushrooms(variety: number): Model {
  const { caps, color, spot } = MUSHROOMS[variety] as (typeof MUSHROOMS)[number];
  const m = new Model([-10, 10, -10, 10, 0, 12]);
  for (const [x, y, s] of caps)
    m.fill((vx, vy, vz) => {
      const d = length(vx - x, vy - y);
      const cap = Math.ceil(s * 1.3);
      if (vz < cap) return d <= s * 0.4 ? 0xf0e6d2 : null;
      if (d >= s * Math.sqrt(Math.max(0, 1 - ((vz - cap) / s) ** 2))) return null;
      return hash(vx >> 1, vy >> 1, vz >> 1, 29) > 0.8 ? spot : color;
    });
  return m;
}

/** Three stages each: 0 a seedling, 1 growing, 2 ripe. */
export type Stage = 0 | 1 | 2;

export function seedlings(): Model {
  const m = new Model([-14, 14, -14, 14, 0, 7]);
  for (const x of [-9, 1, 10])
    for (const y of [-6, 2, 10]) {
      m.box([x, x + 1, y, y + 1, 0, 5], 0x6cae4c);
      // A leaf to each side, lifting towards its tip.
      for (const d of [-1, 1])
        for (let t = 0.5; t <= 2.5; t += VOXEL) {
          const [lx, ly, wide] = [x + d * t, y - d * t, t < 2 ? 1 : 0.5];
          const lz = 4.5 + t * 0.3;
          m.box([lx, lx + wide, ly, ly + wide, lz, lz + 0.5], t < 1.5 ? 0x9bd46a : 0x86c45a);
        }
    }
  return m;
}

export function carrots(stage: Stage): Model {
  if (!stage) return seedlings();
  const m = new Model([-14, 14, -14, 14, 0, 13]);
  const tall = stage === 2 ? 11 : 7;
  for (const x of [-10, 0, 10])
    for (const y of [-6, 2, 10]) {
      if (stage === 2) {
        m.box([x - 1, x + 2, y - 0.5, y + 1.5, 2, 5], 0xf28a2e);
        m.box([x - 0.5, x + 1.5, y - 1, y + 2, 2, 5], 0xf28a2e);
      }
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.7 + x;
        for (let z = stage === 2 ? 5 : 2; z < tall; z += VOXEL)
          m.set(
            x + 0.5 + Math.cos(angle) * (z - 4) * 0.5,
            y + 0.5 + Math.sin(angle) * (z - 4) * 0.5,
            z,
            z > tall - 3 ? 0x7fc256 : 0x55a044,
          );
      }
    }
  return m;
}

export function cabbages(stage: Stage): Model {
  if (!stage) return seedlings();
  const size = stage === 2 ? 1 : 0.62;
  return new Model([-15, 15, -15, 15, 0, 11]).fill((x, y, z) => {
    for (const cx of [-8, 8])
      for (const cy of [-6, 9]) {
        const d = length(x - cx, y - cy) / size;
        const angle = Math.atan2(y - cy, x - cx);
        if (stage === 2 && length(d, (z - 5) * 1.05) < 4.4) return 0xc9ea98;
        if (z >= 2 && z <= 2 + d * 0.6 && d < 6 + Math.sin(angle * 5))
          return z > 4 ? 0x92c673 : 0x6fae62;
      }
    return null;
  });
}

export function pumpkins(stage: Stage): Model {
  if (!stage) return seedlings();
  return new Model([-15, 15, -15, 15, 0, 17]).fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    const angle = Math.atan2(y + MID, x + MID);
    if (stage === 2) {
      if (z >= 12 && z < 16 && d < 1.6) return 0x5c7a3a;
      const rib = Math.abs(Math.sin(angle * 4));
      if (length(d, (z - 7) * 1.35) < 8.4 + rib * 1.1) return rib < 0.35 ? 0xd8691f : 0xf08a2c;
    } else if (length(x - 3, y - 2, z - 4) < 3.2) return 0xa9b84a;
    const leaf = Math.abs(Math.sin(angle * 2.5 + 0.6));
    if (z >= 1 && z < 4 && d < 8 + leaf * 6 && d > 4 && leaf > 0.45)
      return hash(x, y, z, 31) > 0.5 ? 0x5a9a48 : 0x6fb055;
    return null;
  });
}

export function bramble(): Model {
  const m = new Model([-14, 14, -14, 14, 0, 24]);
  for (let i = 0; i < 16; i++) {
    const [ax, ay] = [(hash(i, 3, 0, 91) - 0.5) * 20, (hash(i, 4, 0, 91) - 0.5) * 20];
    const [bx, by] = [(hash(i, 5, 0, 91) - 0.5) * 24, (hash(i, 6, 0, 91) - 0.5) * 24];
    const high = 9 + hash(i, 7, 0, 91) * 12;
    for (let t = 0; t <= 1; t += 0.01) {
      const [x, y, z] = [ax + (bx - ax) * t, ay + (by - ay) * t, 4 * high * t * (1 - t)];
      const color = t % 0.2 < 0.03 ? 0xc9a0b8 : 0x6b4560;
      m.box([x, x + 1.5, y, y + 1.5, z, z + 1.5], color);
      if (hash(i, Math.floor(t * 25), 0, 92) > 0.78)
        m.box(
          [x - 1, x + 1.5, y - 1, y + 1.5, z + 1, z + 2],
          t % 0.04 < 0.02 ? 0x4d7a45 : 0x5d8c50,
        );
    }
  }
  return m;
}

/** The great tree. It has a face, because it is somebody. */
export function greatTree(): Model {
  const m = new Model([-46, 46, -46, 46, 0, 136]);
  m.fill((x, y, z) => {
    if (z > 80) return null;
    const angle = Math.atan2(y, x);
    const roots = Math.max(0, 16 - z) * (0.45 + 0.4 * Math.sin(angle * 5 + 0.8));
    const d = length(x, y);
    if (d > 11 + roots * 0.75 + Math.sin(angle * 9) * 0.6) return null;
    // Forward is towards the viewer; across is the viewer's right.
    const [forward, across] = [(x + y) * Math.SQRT1_2, (x - y) * Math.SQRT1_2];
    if (forward > 5) {
      const eye = length(Math.abs(across) - 4.4, (z - 33) * 0.8);
      const pupil = length(Math.abs(across) - 3.6, (z - 32.5) * 0.8);
      if (pupil < 1.2) return INK;
      if (eye < 2.9) return 0xfffdf6;
      if (eye < 3.5) return 0x4b3222;
      if (Math.abs(z - (23 + across * across * 0.09)) < 1.1 && Math.abs(across) < 5)
        return 0x33231c;
      if (
        Math.abs(z - 38 + Math.abs(Math.abs(across) - 4.4) * 0.4) < 1 &&
        Math.abs(Math.abs(across) - 4.4) < 3
      )
        return 0x5a3d2a;
      if (length(across, z - 27.5) < 2.6) return 0xb98457;
    }
    return hash(Math.round(angle * 13 + Math.sin(z * 0.15)), z >> 4, 0, 93) > 0.55
      ? 0x7f5a3b
      : 0x6d4b31;
  });
  return crown(
    m,
    [
      [0, 0, 98, 30],
      [-22, 10, 86, 18],
      [20, -14, 86, 18],
      [13, 16, 88, 17],
      [-14, -18, 88, 19],
      [2, -2, 116, 17],
    ],
    [0x3d8a55, 0x4a9d5c, 0x5cb066, 0x7cc474],
    95,
  );
}
