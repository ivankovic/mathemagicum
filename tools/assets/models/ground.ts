// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The ground: flat tiles, the walls under them, stairs, water and the bridge. */

import { DETAIL } from "../../../src/world/iso";
import { PATCH, layersOf } from "../../../src/world/terrain";
import type { Ground } from "../../../src/world/world";
import { WITHIN, inked } from "../ink";
import { hash, length, noise } from "../noise";
import { type Color, MID, Model, UNLIT, VOXEL } from "../voxel";

export const TILE = 32;
export const STEP = 16;
export const WATER_FRAMES = 8;
export const FOAM_FRAMES = 4;
const WATER_DROP = 5;
const SPAN = TILE * PATCH;

const pick = (colors: readonly Color[], t: number): Color =>
  colors[Math.max(0, Math.min(colors.length - 1, Math.floor(t * colors.length)))] ?? 0;

const GRASS = [0x5f9f45, 0x74b651, 0x7fc058] as const;
const DIRT = [0xcda26b, 0xd5ac76] as const;
const SAND = [0xf3e0a8, 0xf8e9ba] as const;
const ROCK = [0x9a8d84, 0xab9e92] as const;
type Laid = Exclude<Ground, "grass">;
const LAID: Record<Laid, { colors: readonly Color[]; rim: Color }> = {
  dirt: { colors: DIRT, rim: 0x7d5838 },
  sand: { colors: SAND, rim: 0xb89a5e },
  paved: { colors: [0xa9a39c, 0xb5afa7, 0xc1bbb2], rim: 0x6d6670 },
  rock: { colors: [0xa59a92, 0xaea39b], rim: 0x6d6464 },
  frost: { colors: [0xeaf1f8, 0xf6fafc], rim: 0x9fb3c8 },
};

/** Setts in rows, each a little its own colour, with joints between them. */
function sett(x: number, y: number): Color {
  const row = Math.floor(y / 8);
  const along = x + (row % 2) * 4;
  if (y % 8 < VOXEL || along % 8 < VOXEL) return 0x837b80;
  const tone = hash(Math.floor((along % TILE) / 8), row, 0, 120);
  return pick(LAID.paved.colors, tone);
}

function tile(fn: (x: number, y: number) => Color | null): Model {
  return new Model([0, TILE, 0, TILE, 0, VOXEL]).fill((x, y) => fn(x, y));
}

/** Grass, in voxels of the whole repeating pattern. */
function grassAt(x: number, y: number): Color {
  // Here and there three strokes of the pen, standing for all the rest of it.
  const cell = 16;
  const [col, row] = [Math.floor(x / cell), Math.floor(y / cell)];
  const cells = SPAN / cell;
  if (hash(col % cells, row % cells, 0, 3) > 0.72) {
    const [cx, cy] = [col * cell + 8 + MID, row * cell + 8 + MID];
    // Across the screen, and up it.
    const [across, up] = [(x - y - cx + cy) / 2, (cx + cy - x - y) / 2];
    for (const lean of [-1, 0, 1])
      if (up >= 0 && up < 3 - Math.abs(lean) && Math.abs(across - lean * (1 + up * 0.5)) < 0.3)
        return GRASS[0];
  }
  const tone = 0.7 * noise(x, y, 0, 16, 1, SPAN / 16) + 0.3 * noise(x, y, 0, 8, 2, SPAN / 8);
  return tone > 0.56 ? GRASS[2] : GRASS[1];
}

export function grass(px: number, py: number): Model {
  return tile((x, y) => grassAt(x + px * TILE, y + py * TILE));
}

/** How far a spot in a tile is under the sway of the corners in `mask`, 0 to 1. */
function cover(mask: number, x: number, y: number): number {
  const corner = (bit: number) => (mask >> bit) & 1;
  const [u, v] = [(x + MID) / TILE, (y + MID) / TILE];
  return (
    (corner(0) * (1 - u) + corner(1) * u) * (1 - v) + (corner(2) * (1 - u) + corner(3) * u) * v
  );
}

/**
 * Ground laid over grass, where a tile's corners are covered by it. The edge
 * is ragged, and because it depends only on corners two tiles share, it lines up.
 */
function overlayAt(kind: Laid, mask: number, x: number, y: number): Color | null {
  if (!mask) return null;
  const { colors, rim } = LAID[kind];
  // People lay stones straighter than paths are trodden.
  const rough = (noise(x, y, 0, 8, 5, TILE / 8) - 0.5) * (kind === "paved" ? 0.1 : 0.34);
  const edge = cover(mask, x, y) + rough - 0.5;
  if (edge < 0) return null;
  if (edge < 0.045 && mask !== 15) return rim;
  if (kind === "paved") return sett(x, y);
  return colors[0] ?? null;
}

export function overlay(kind: Laid, mask: number): Model {
  return tile((x, y) => overlayAt(kind, mask, x, y));
}

const PEBBLE: Partial<Record<Laid, Color>> = { dirt: 0xa67a4c, rock: 0x857a76, sand: 0xdcc386 };

/**
 * A whole tile of open ground, the one at this place in the patch: a paler
 * patch or two, and pebbles. All of it keeps clear of the sides, where the
 * tiles beside it may be any others.
 */
export function open(kind: Exclude<Laid, "paved">, px: number, py: number): Model {
  const [plain, pale] = LAID[kind].colors;
  const own = (i: number, what: number) => hash(px * 7 + i, py, what, 123);
  const within = (i: number, what: number, room: number) => room + own(i, what) * (TILE - 2 * room);
  const patches = Array.from({ length: Math.floor(own(0, 0) * 3) }, (_, i) => {
    const wide = 4 + own(i, 1) * 5;
    return [within(i, 2, wide * 1.3), within(i, 3, wide * 1.3), wide] as const;
  });
  const pebbles = Array.from({ length: Math.floor(own(1, 0) * 4) }, (_, i) => [
    within(i, 4, 3),
    within(i, 5, 3),
  ]);
  return tile((x, y) => {
    const pebble = PEBBLE[kind];
    if (pebble !== undefined)
      for (const [cx = 0, cy = 0] of pebbles) if (length(x - cx, y - cy) < 0.9) return pebble;
    const ragged = noise(x + px * TILE, y + py * TILE, 0, 4, 124) * 2.4;
    return patches.some(([cx, cy, wide]) => length(x - cx, y - cy) + ragged < wide)
      ? (pale ?? null)
      : (plain ?? null);
  });
}

/** The surface of a tile whose corners are of these kinds, exactly as flat tiles draw it. */
function surface(kinds: string, px: number, py: number) {
  const layers = layersOf(kinds);
  return (x: number, y: number) => {
    let color: Color | null = null;
    let top: Ground = "grass";
    let sandy = false;
    for (const { kind, mask } of layers) {
      const laid = overlayAt(kind, mask, x, y);
      if (laid === null) continue;
      [color, top] = [laid, kind];
      sandy ||= kind === "sand";
    }
    return { color: color ?? grassAt(x + px * TILE, y + py * TILE), sandy, top };
  };
}

/**
 * How far inside an edge a spot is; the edge is where this is nothing. It
 * wanders in long bends and small ones. The wandering dies away towards the
 * tiles that are whole, so they are never bitten into.
 */
function inside(mask: number, px: number, py: number) {
  return (x: number, y: number) => {
    const [wx, wy] = [x + px * TILE, y + py * TILE];
    const bend = noise(wx, wy, 0, 16, 101, SPAN / 16) - 0.5;
    const nibble = noise(wx, wy, 0, 4, 102, SPAN / 4) - 0.5;
    return cover(mask, x, y) - 0.5 + bend * 0.42 + nibble * 0.12;
  };
}

/** Land running down into the water: a beach by degrees, turf with a bank of earth. */
export function shore(mask: number, kinds: string, px: number, py: number): Model {
  const [depth, ground] = [inside(mask, px, py), surface(kinds, px, py)];
  const m = new Model([0, TILE, 0, TILE, -WATER_DROP - 1, VOXEL]);
  for (let y = 0; y < TILE; y += VOXEL)
    for (let x = 0; x < TILE; x += VOXEL) {
      const d = depth(x, y);
      if (d < 0) continue;
      const { color, sandy, top: kind } = ground(x, y);
      if (sandy) {
        const top = -Math.round(WATER_DROP * DETAIL * Math.max(0, 1 - d / 0.3)) / DETAIL;
        const wet = d < 0.06 ? 0xb99f6c : d < 0.12 ? 0xd2bb85 : color;
        for (let z = -WATER_DROP; z <= top; z += VOXEL) m.set(x, y, z, wet | UNLIT);
        continue;
      }
      if (kind === "paved") {
        // A quay: dressed stone, straight down into the water.
        for (let z = -WATER_DROP; z <= 0; z += VOXEL)
          m.set(
            x,
            y,
            z,
            z === 0 ? (d < 0.07 ? 0xd0cac0 : color) | UNLIT : z % 2 ? 0x9b948b : 0x867f77,
          );
        continue;
      }
      const top = d < 0.025 ? -3 : d < 0.05 ? -1 : 0;
      for (let z = -WATER_DROP; z <= top; z += VOXEL) {
        const turf = z > -2;
        const earth = hash(x, y, z, 103) > 0.7 ? 0x9a7650 : 0x86653f;
        m.set(x, y, z, z === 0 ? color | UNLIT : turf ? 0x578f43 : earth);
      }
    }
  return m;
}

/** The water along a shore: a line of froth that comes and goes, and the shallows outside it. */
export function foam(mask: number, px: number, py: number, frame: number): Model {
  const depth = inside(mask, px, py);
  const turn = (frame / FOAM_FRAMES) * Math.PI * 2;
  return new Model([0, TILE, 0, TILE, -WATER_DROP, VOXEL - WATER_DROP]).fill((x, y) => {
    const out = -depth(x, y);
    if (out < -0.03) return null;
    const [wx, wy] = [x + px * TILE, y + py * TILE];
    const lap = 0.05 + 0.022 * Math.sin(turn + noise(wx, wy, 0, 16, 104, SPAN / 16) * 9);
    if (out < lap) return 0xe4f7f5;
    if (out < lap + 0.05) return 0x92d6df;
    // The shallows fray outwards, and are gone before the far side of the tile.
    const fray = (noise(wx, wy, 0, 8, 105, SPAN / 8) - 0.5) * 0.16;
    return out + fray < 0.27 && cover(mask, x, y) > 0.04 ? 0x62b9d0 : null;
  });
}

/**
 * Whether the ground ends just behind a spot, as it is looked at. The face that falls away there
 * cannot be seen, so only a line along the brink says that what is behind it is lower.
 */
const isBrink = (depth: (x: number, y: number) => number, x: number, y: number): boolean =>
  depth(x - 1, y - 1) < 0 || depth(x - 1, y) < 0 || depth(x, y - 1) < 0;

/** A colour with the line drawn over it. */
const lined = (color: Color): Color =>
  [16, 8, 0].reduce(
    (all, shift, i) => all | (Math.round(inked((color >> shift) & 255, i, WITHIN)) << shift),
    0,
  );

/** One level of cliff: weathered rock in uneven beds, with turf hanging over the top. */
export function cliff(mask: number, kinds: string, px: number, py: number): Model {
  const [depth, ground] = [inside(mask, px, py), surface(kinds, px, py)];
  // There is no turf under the path where it crosses rock.
  const stony = /[rf]/.test(kinds);
  const m = new Model([0, TILE, 0, TILE, 0, STEP + VOXEL]);
  for (let y = 0; y < TILE; y += VOXEL)
    for (let x = 0; x < TILE; x += VOXEL) {
      const d = depth(x, y);
      if (d < 0) continue;
      const [wx, wy] = [x + px * TILE, y + py * TILE];
      const { color, top } = ground(x, y);
      m.set(x, y, STEP, (isBrink(depth, x, y) ? lined(color) : color) | UNLIT);
      const hang = 2 + noise(wx, wy, 0, 4, 106, SPAN / 4) * 4;
      for (let z = 0; z < STEP; z += VOXEL) {
        if (STEP - z <= hang) {
          const tone = noise(wx, wy, z, 4, 107, SPAN / 4);
          // Turf hangs over, and so does snow; bare rock has nothing to hang.
          if (top === "frost") m.set(x, y, z, tone > 0.5 ? 0xe9f0f5 : 0xd3dfe9);
          else if (top === "rock" || (top === "dirt" && stony))
            m.set(x, y, z, tone > 0.5 ? 0xa89b8d : 0x9a8d82);
          else m.set(x, y, z, pick(GRASS, tone * 0.6));
          continue;
        }
        // Beds dip and swell along the face; the soft ones are worn further back.
        const bed = (z + noise(wx, wy, 0, 16, 108, SPAN / 16) * 6) / 4.4;
        const worn = bed % 1 < 0.24 ? 0.05 : 0;
        const lump = noise(wx, wy, z, 8, 109, SPAN / 8) * 0.13;
        if (d < worn + lump + (z / STEP) * 0.03) continue;
        const tone =
          hash(Math.floor(bed), 0, 0, 110) * 0.45 + noise(wx, wy, z, 4, 111, SPAN / 4) * 0.55;
        m.set(x, y, z, worn ? 0x7b706a : pick(ROCK, tone));
      }
    }
  return m;
}

export function soil(): Model {
  return new Model([0, TILE, 0, TILE, 0, 3]).fill((x, y, z) => {
    const ridge = Math.sin(((y + MID) / 8) * Math.PI * 2);
    // Turned over in ridges.
    const height = 1 + ridge * 1.2;
    if (z > 0 && z > height) return null;
    return hash(x >> 1, y >> 1, z, 9) > 0.86 ? 0x9a6b46 : 0x85583a;
  });
}

export function water(px: number, py: number, frame: number): Model {
  const turn = (frame / WATER_FRAMES) * Math.PI * 2;
  const wave = (Math.PI * 2) / SPAN;
  return new Model([0, TILE, 0, TILE, -WATER_DROP, VOXEL - WATER_DROP]).fill((tx, ty) => {
    const [x, y] = [tx + px * TILE, ty + py * TILE];
    const warp = 5 * Math.sin(wave * (2 * x - y)) + 4 * Math.sin(wave * (3 * y + x) + 1);
    // Quick along x + y and slow across it: crests lie level on the screen.
    const swell = Math.sin(wave * (6 * x + 6 * y) + warp * 0.3 + turn);
    const cross = Math.sin(wave * (3 * x - 2 * y) + warp * 0.25 - turn);
    const v = swell + cross;
    if (v > 1.95) return 0x9fdbe6;
    if (v > 1.78) return 0x62b6d2;
    return v < -1.45 ? 0x449bc3 : 0x4aa3c8;
  });
}

/** Stairs climbing one level towards -x (0) or -y (1). */
export function stairs(side: 0 | 1): Model {
  return new Model([0, TILE, 0, TILE, 0, STEP + VOXEL]).fill((x, y, z) => {
    const [run, across] = side ? [TILE - VOXEL - y, x] : [TILE - VOXEL - x, y];
    const tread = Math.floor(run / 8);
    if (z > (tread + 1) * 4) return null;
    if (z > (tread + 1) * 4 - 1 && run % 8 < 1) return 0xcdc2b0;
    return pick(ROCK, 0.45 + 0.5 * hash(across >> 3, tread, 0, 17));
  });
}

/** A plank tile, with rails along the way it goes. */
export function bridge(way: "x" | "y" = "y"): Model {
  const m = new Model([0, TILE, 0, TILE, -STEP, 12]);
  return m.fill((x, y, z) => {
    const [along, across] = way === "y" ? [y, x] : [x, y];
    const side = across >= 1 && across < 4 ? 1 : across >= 28 && across < 31 ? 28 : 0;
    const post = side && ((along >= 2 && along < 5) || (along >= 26 && along < 29));
    if (post && z < 11) return 0x7d5733;
    if (side && z >= 7 && z < 9) return 0x94693f;
    if (across < 2 || across >= 30 || z < -2 || z >= 2) return null;
    return along % 6 < VOXEL
      ? 0x6b4a30
      : pick([0xa67c4e, 0xb0865a, 0xb99064], hash(Math.floor(along / 6), across >> 4, 0, 19));
  });
}
