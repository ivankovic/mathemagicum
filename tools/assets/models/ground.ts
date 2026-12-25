// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The ground: flat tiles, the walls under them, stairs, water and the bridge. */

import { DETAIL } from "../../../src/world/iso";
import { PATCH, layersOf } from "../../../src/world/terrain";
import type { Ground } from "../../../src/world/world";
import { grain, hash, noise } from "../noise";
import { type Color, MID, Model, UNLIT, VOXEL } from "../voxel";

export const TILE = 32;
export const STEP = 16;
export const WATER_FRAMES = 8;
export const FOAM_FRAMES = 4;
const WATER_DROP = 5;
const SPAN = TILE * PATCH;

const pick = (colors: readonly Color[], t: number): Color =>
  colors[Math.max(0, Math.min(colors.length - 1, Math.floor(t * colors.length)))] ?? 0;

const GRASS = [0x5c9a48, 0x68a84e, 0x74b454, 0x80be5a] as const;
const DIRT = [0xb08a5c, 0xbd9767, 0xc7a372] as const;
const SAND = [0xe2cf98, 0xead9a6, 0xf0e2b4] as const;
const ROCK = [0x8c8078, 0x9a8d82, 0xa89b8d] as const;
type Laid = Exclude<Ground, "grass">;
const LAID: Record<Laid, { colors: readonly Color[]; rim: Color }> = {
  dirt: { colors: DIRT, rim: 0x94724c },
  sand: { colors: SAND, rim: 0xcfc184 },
  paved: { colors: [0xa9a39c, 0xb5afa7, 0xc1bbb2], rim: 0x8b857e },
  rock: { colors: [0x958c86, 0xa19890, 0xada49b], rim: 0x857c70 },
  frost: { colors: [0xdfe8f0, 0xe9f0f5, 0xf5f9fb], rim: 0xc3d2de },
};

/** Setts in rows, each a little its own colour, with joints between them. */
function sett(x: number, y: number): Color {
  const row = Math.floor(y / 8);
  const along = x + (row % 2) * 4;
  if (y % 8 < VOXEL || along % 8 < VOXEL) return 0x8d8780;
  const tone = hash(Math.floor((along % TILE) / 8), row, 0, 120) * 0.8 + grain(x, y, 0, 121) * 0.2;
  return pick(LAID.paved.colors, tone);
}

function tile(fn: (x: number, y: number) => Color | null): Model {
  return new Model([0, TILE, 0, TILE, 0, VOXEL]).fill((x, y) => fn(x, y));
}

/** Grass, in voxels of the whole repeating pattern. */
function grassAt(x: number, y: number): Color {
  const broad = noise(x, y, 0, 16, 1, SPAN / 16);
  const fine = noise(x, y, 0, 4, 2, SPAN / 4);
  const small = noise(x, y, 0, 1, 4, SPAN);
  const tone = 0.58 * broad + 0.3 * fine + 0.12 * small;
  // Blades: a short fleck along the screen's vertical, lighter than its patch.
  const blade = [0, 1, 2].some((i) => grain(x - i * VOXEL, y - i * VOXEL, 0, 3) > 0.991);
  return pick(GRASS, tone * 1.1 - 0.05 + (blade ? 0.25 : 0));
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
  const rough = (noise(x, y, 0, 4, 5, TILE / 4) - 0.5) * (kind === "paved" ? 0.12 : 0.3);
  const edge = cover(mask, x, y) + rough - 0.5;
  if (edge < 0) return null;
  if (edge < 0.07 && mask !== 15) return rim;
  if (kind === "paved") return sett(x, y);
  if (kind === "dirt" && hash(x, y, 0, 8) > 0.988) return 0xd8c09a;
  if (kind === "rock" && hash(x >> 1, y >> 1, 0, 122) > 0.965) return 0x877e78;
  return pick(colors, noise(x, y, 0, 8, 6, TILE / 8) * 0.7 + grain(x, y, 0, 7) * 0.3);
}

export function overlay(kind: Laid, mask: number): Model {
  return tile((x, y) => overlayAt(kind, mask, x, y));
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

/** One level of cliff: weathered rock in uneven beds, with turf hanging over the top. */
export function cliff(mask: number, kinds: string, px: number, py: number): Model {
  const [depth, ground] = [inside(mask, px, py), surface(kinds, px, py)];
  const m = new Model([0, TILE, 0, TILE, 0, STEP + VOXEL]);
  for (let y = 0; y < TILE; y += VOXEL)
    for (let x = 0; x < TILE; x += VOXEL) {
      const d = depth(x, y);
      if (d < 0) continue;
      const [wx, wy] = [x + px * TILE, y + py * TILE];
      const { color, top } = ground(x, y);
      m.set(x, y, STEP, color | UNLIT);
      const hang = 2 + noise(wx, wy, 0, 4, 106, SPAN / 4) * 3 + grain(wx, wy, 0, 112) * 1.5;
      for (let z = 0; z < STEP; z += VOXEL) {
        if (STEP - z <= hang) {
          const tone = grain(wx, wy, z, 107);
          // Turf hangs over, and so does snow; bare rock has nothing to hang.
          if (top === "frost") m.set(x, y, z, tone > 0.5 ? 0xe9f0f5 : 0xd3dfe9);
          else if (top === "rock") m.set(x, y, z, tone > 0.5 ? 0xa89b8d : 0x9a8d82);
          else m.set(x, y, z, pick(GRASS, 0.1 + tone * 0.5));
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
    // Turned over in ridges, with crumbs on them.
    const height = 1 + ridge * 1.2 + (grain(x, y, 0, 10) > 0.9 ? 0.5 : 0);
    if (z > 0 && z > height) return null;
    return hash(x, y, z, 9) > 0.8 ? 0x8d6343 : 0x7c5438;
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
    return pick(ROCK, 0.45 + 0.5 * hash(across >> 3, tread, 0, 17) + grain(x, y, z, 18) * 0.12);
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
