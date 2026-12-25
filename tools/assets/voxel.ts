// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Voxel models, and the renderer that turns one into an isometric sprite.
 *
 * One voxel is one art pixel tall, and a ground tile is 64 x 64 of them, which
 * projects to the 128 x 64 diamond the game is built on. `x` runs down-right on
 * the screen, `y` down-left, `z` up.
 *
 * Models are written in units, 32 to a tile, and asked about every half unit:
 * a voxel at `x` fills `x` to `x + VOXEL`, and its middle is at `x + MID`.
 *
 * Every sprite in the game comes through here, so they agree about perspective
 * and light without anybody having to draw them that way.
 */

import { DETAIL } from "../../src/world/iso";
import { AROUND, WITHIN, inked, toneOf, vivid } from "./ink";
import { length } from "./noise";

export type Color = number;
export type Bounds = readonly [number, number, number, number, number, number];
type Vec = readonly [number, number, number];

/** The size of a voxel in units, and how far its middle is from its corner. */
export const VOXEL = 1 / DETAIL;
export const MID = VOXEL / 2;

/** Towards the sun: high, on the viewer's left. Shadows fall to the right. */
export const SUN: Vec = [-0.21, 0.52, 0.83];

/**
 * Added to a colour that is to be shown exactly as it is: ground that has to
 * match the flat tiles beside it, which no light falls on either.
 */
export const UNLIT = 0x1000000;

/** Added to the colour of a window or a lantern: whatever has a light behind it after dark. */
export const SHINES = 0x2000000;

/** Cloth hung across the y axis: shown as it is, and facing +y all over, whatever steps it is made of. */
export const CLOTH = 0x4000000 | UNLIT;

/**
 * Which way a pixel faces, in one byte: fifteen steps each for how far towards
 * +x and +y; up is what is left over. The last number is for what shines.
 */
export const facingByte = (x: number, y: number, z: number): number => {
  // Nothing seen from above faces far down.
  const size = length(x, y, Math.max(0, z)) || 1;
  return (Math.round((x / size) * 7) + 7) * 16 + Math.round((y / size) * 7) + 7;
};
export const UP = facingByte(0, 0, 1);
export const SHINING = 255;

/** Depth is stored in one byte, around this middle. */
export const DEPTH_ZERO = 128;

export interface Sprite {
  width: number;
  height: number;
  /** Where the sprite's top-left pixel sits relative to the model's origin. */
  ox: number;
  oy: number;
  rgba: Uint8Array;
  /** Per pixel, `x + y` of the voxel shown, in whole units, plus `DEPTH_ZERO`. */
  depth: Uint8Array;
  /** Per pixel, which way it faces, as `facingByte` has it. */
  facing: Uint8Array;
}

export interface RenderOptions {
  /** `soft` lights by the local shape; `hard` by which face is showing; `flat` not at all. */
  light?: "soft" | "hard" | "flat";
  /** Draw the line all round it. Without, there are only the lines inside it: it joins on to others. */
  outline?: boolean;
  /** Let the model throw shadows on itself. On unless said otherwise. */
  shadows?: boolean;
  /** The model is one tile of many: at its sides, take it to carry on as it is. */
  tiled?: boolean;
  /** How bright the side away from the sun is, 0 to 1. */
  ambient?: number;
}

export class Model {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly data: Uint32Array;

  /** In voxels, where everything else about a model is in units. */
  readonly bounds: Bounds;

  /** The size is `[x0, x1, y0, y1, z0, z1]`, upper ends excluded. With `detail` 1 a unit is a voxel. */
  constructor(
    size: Bounds,
    private readonly detail = DETAIL,
  ) {
    this.bounds = size.map((v) => v * detail) as unknown as Bounds;
    const [x0, x1, y0, y1, z0, z1] = this.bounds;
    this.nx = x1 - x0;
    this.ny = y1 - y0;
    this.nz = z1 - z0;
    this.data = new Uint32Array(this.nx * this.ny * this.nz);
  }

  private index(x: number, y: number, z: number): number {
    const [x0, x1, y0, y1, z0, z1] = this.bounds;
    if (x < x0 || x >= x1 || y < y0 || y >= y1 || z < z0 || z >= z1) return -1;
    return x - x0 + this.nx * (y - y0 + this.ny * (z - z0));
  }

  /** The colour of a voxel, counted in voxels, or -1 where there is nothing. */
  voxel(x: number, y: number, z: number): number {
    const i = this.index(x, y, z);
    return i < 0 ? -1 : (this.data[i] ?? 0) - 1;
  }

  filled(x: number, y: number, z: number): boolean {
    return this.voxel(x, y, z) >= 0;
  }

  /** Whether there is anything at a spot, in units. */
  solid(x: number, y: number, z: number): boolean {
    const { detail } = this;
    return this.filled(Math.floor(x * detail), Math.floor(y * detail), Math.floor(z * detail));
  }

  /** Colour the one voxel at a spot, in units. */
  set(x: number, y: number, z: number, color: Color): void {
    const { detail } = this;
    const i = this.index(Math.floor(x * detail), Math.floor(y * detail), Math.floor(z * detail));
    if (i >= 0) this.data[i] = color + 1;
  }

  /**
   * Ask `fn` about every voxel, or only those in the box `within`, which is much
   * quicker for something small; `null` leaves whatever was there, -1 carves it out.
   */
  fill(fn: (x: number, y: number, z: number) => Color | null, within?: Bounds): this {
    const size = 1 / this.detail;
    const [x0, x1, y0, y1, z0, z1] = this.bounds.map((edge, i) => {
      const asked = (within?.[i] ?? edge * size) * this.detail;
      return i % 2 ? Math.min(edge, Math.ceil(asked)) : Math.max(edge, Math.floor(asked));
    }) as unknown as Bounds;
    for (let z = z0; z < z1; z++)
      for (let y = y0; y < y1; y++) {
        let i = this.index(x0, y, z);
        for (let x = x0; x < x1; x++, i++) {
          const color = fn(x * size, y * size, z * size);
          if (color !== null) this.data[i] = color + 1;
        }
      }
    return this;
  }

  /**
   * `fill` for one solid shape, several times faster. It is felt out first at
   * one spot in each unit, and then only asked about closely near its surface:
   * nobody sees the inside, and there is nothing outside.
   */
  mould(fn: (x: number, y: number, z: number) => Color | null): this {
    const { detail, data, nx, ny } = this;
    const [x0, , y0, , z0] = this.bounds;
    const [cx, cy, cz] = [nx / detail, ny / detail, this.nz / detail];
    // A unit wider all round, so that the edges have neighbours too.
    const [wide, layer] = [cx + 2, (cx + 2) * (cy + 2)];
    const rough = new Int32Array(layer * (cz + 2)).fill(-1);
    const [left, back, low] = [x0 / detail, y0 / detail, z0 / detail];
    const middle = 0.5 - 0.5 / detail;
    for (let z = 0; z < cz; z++)
      for (let y = 0; y < cy; y++)
        for (let x = 0; x < cx; x++)
          rough[x + 1 + wide * (y + 1) + layer * (z + 1)] =
            fn(left + x + middle, back + y + middle, low + z + middle) ?? -1;
    for (let z = 0; z < cz; z++)
      for (let y = 0; y < cy; y++)
        for (let x = 0; x < cx; x++) {
          const at = x + 1 + wide * (y + 1) + layer * (z + 1);
          let near = 0;
          for (let dz = -layer; dz <= layer; dz += layer)
            for (let dy = -wide; dy <= wide; dy += wide)
              for (let dx = -1; dx <= 1; dx++) if ((rough[at + dx + dy + dz] ?? -1) >= 0) near++;
          if (!near) continue;
          const inside = near === 27 ? (rough[at] ?? 0) : null;
          for (let k = 0; k < detail; k++)
            for (let j = 0; j < detail; j++)
              for (let i = 0; i < detail; i++) {
                const color =
                  inside ?? fn(left + x + i / detail, back + y + j / detail, low + z + k / detail);
                if (color === null) continue;
                data[x * detail + i + nx * (y * detail + j + ny * (z * detail + k))] = color + 1;
              }
        }
    return this;
  }

  box(b: Bounds, color: Color | ((x: number, y: number, z: number) => Color)): this {
    const size = 1 / this.detail;
    const [x0, x1, y0, y1, z0, z1] = b.map(
      (v) => Math.round(v * this.detail) * size,
    ) as unknown as Bounds;
    for (let z = z0; z < z1; z += size)
      for (let y = y0; y < y1; y += size)
        for (let x = x0; x < x1; x += size)
          this.set(x, y, z, typeof color === "number" ? color : color(x, y, z));
    return this;
  }
}

/** A quarter turn at a time, about the origin: what faced +y faces +x after one. */
export function turned(m: Model, quarters: number): Model {
  let from = m;
  for (let i = 0; i < quarters; i++) {
    const [x0, x1, y0, y1, z0, z1] = from.bounds;
    const before = from;
    from = new Model([y0, y1, -x1, -x0, z0, z1], 1).fill((x, y, z) => {
      const color = before.voxel(-y - 1, x, z);
      return color < 0 ? null : color;
    });
  }
  return from;
}

/** The same thing made small, for a picture of it to go in a basket. */
export function shrunk(m: Model, by: number): Model {
  const small = m.bounds.map((b, i) => (i % 2 ? Math.ceil(b / by) : Math.floor(b / by)));
  return new Model(small as unknown as Bounds, 1).fill((x, y, z) => {
    // Each voxel takes the colour that would have been seen first.
    let solid = 0;
    let color = -1;
    for (let dz = by - 1; dz >= 0; dz--)
      for (let d = by * by - 1; d >= 0; d--) {
        const own = m.voxel(x * by + (d % by), y * by + Math.floor(d / by), z * by + dz);
        if (own < 0) continue;
        solid++;
        if (color < 0) color = own;
      }
    return solid * 4 >= by ** 3 ? color : null;
  });
}

/** How much stronger the world's colours are than they are written. */
const STRONG = 1.12;

/** Shadows lean violet and lights lean warm: a plain multiply looks like dirt. */
function shade(color: Color, light: number): [number, number, number] {
  const level = toneOf(light);
  const channel = (shift: number, dark: number, bright: number) =>
    Math.min(255, Math.round(((color >> shift) & 255) * (dark + (bright - dark) * level)));
  return [channel(16, 0.4, 1.07), channel(8, 0.37, 1.06), channel(0, 0.52, 1)];
}

/** Where the shape round a voxel is felt: wide enough that a surface is not all steps. */
const ROUND = [-4, -2, -1, 1, 2, 4] as const;

function softNormal(m: Model, x: number, y: number, z: number, tiled: boolean): Vec {
  const [x0, x1, y0, y1, z0] = m.bounds;
  const solid = (px: number, py: number, pz: number) =>
    tiled
      ? pz < z0 ||
        m.filled(Math.max(x0, Math.min(x1 - 1, px)), Math.max(y0, Math.min(y1 - 1, py)), pz)
      : m.filled(px, py, pz);
  let [gx, gy, gz] = [0, 0, 0];
  for (const dz of ROUND)
    for (const dy of ROUND)
      for (const dx of ROUND)
        if (solid(x + dx, y + dy, z + dz)) {
          gx -= dx;
          gy -= dy;
          gz -= dz;
        }
  const size = length(gx, gy, gz);
  return size < 1 ? [0, 0, 1] : [gx / size, gy / size, gz / size];
}

function inShadow(m: Model, x: number, y: number, z: number): boolean {
  for (let t = 3 * DETAIL; t < 60 * DETAIL; t += 1) {
    const pz = z + SUN[2] * t;
    if (pz >= m.bounds[5]) return false;
    if (m.filled(Math.round(x + SUN[0] * t), Math.round(y + SUN[1] * t), Math.round(pz)))
      return true;
  }
  return false;
}

export function render(m: Model, options: RenderOptions = {}): Sprite {
  const {
    light = "soft",
    outline = false,
    shadows = true,
    ambient = 0.32,
    tiled = false,
  } = options;
  const [x0, x1, y0, y1, z0, z1] = m.bounds;
  const left = x0 - y1;
  const top = ((x0 + y0) >> 1) - z1 - 1;
  const width = x1 - y0 + 1 - left;
  const height = ((x1 + y1) >> 1) - z0 + 3 - top;
  const nearest = new Int32Array(width * height).fill(-1e6);
  const rgb = new Uint8Array(width * height * 3);
  const facings = new Uint8Array(width * height).fill(UP);
  /** Which voxel each pixel shows, and which of its four pixels that is. */
  const shown = new Int32Array(width * height);
  const { data } = m;
  const [rowUp, layerUp] = [m.nx, m.nx * m.ny];

  let i = -1;
  for (let z = z0; z < z1; z++)
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        i++;
        if (!data[i]) continue;
        // Nothing of a voxel shows if all three faces towards us are covered.
        const above = z + 1 < z1 && data[i + layerUp];
        if (above && x + 1 < x1 && data[i + 1] && y + 1 < y1 && data[i + rowUp]) continue;
        const sum = x + y;
        const at = x - y - 1 - left + width * ((sum >> 1) - z - top);
        for (let part = 0; part < (light === "flat" ? 2 : 4); part++) {
          const pixel = at + (part & 1) + (part >> 1) * width;
          if ((nearest[pixel] ?? 0) >= sum) continue;
          nearest[pixel] = sum;
          shown[pixel] = i * 4 + part;
        }
      }

  // Lit only once it is known what shows, for that is the slow part. The pixels
  // of one voxel are met close together, so what was worked out is kept a while.
  const known = new Map<number, { normal: Vec | null; shadow: boolean }>();
  for (let pixel = 0; pixel < nearest.length; pixel++) {
    if ((nearest[pixel] ?? 0) < -1e5) continue;
    const seen = shown[pixel] ?? 0;
    const [voxel, right, lower] = [seen >> 2, seen & 1, (seen >> 1) & 1];
    const stored = (data[voxel] ?? 0) - 1;
    const color = stored & 0xffffff;
    const exact = light === "flat" || (stored & UNLIT) !== 0;
    if (exact) rgb.set([color >> 16, (color >> 8) & 255, color & 255], pixel * 3);
    if (light === "flat") continue;
    const z = z0 + Math.floor(voxel / layerUp);
    const y = y0 + (Math.floor(voxel / rowUp) % m.ny);
    const x = x0 + (voxel % rowUp);
    let own = known.get(voxel);
    if (!own) {
      own = {
        normal: light === "soft" && !exact ? softNormal(m, x, y, z, tiled) : null,
        shadow: shadows && !exact && inShadow(m, x, y, z),
      };
      known.set(voxel, own);
    }
    // A step one voxel high is a slope, not a wall: lit as one it would be a row of dots.
    const slope = right ? m.filled(x + 1, y, z - 1) : m.filled(x, y + 1, z - 1);
    const top = (!lower || slope) && !m.filled(x, y, z + 1);
    const face: Vec = own.normal ?? (top ? [0, 0, 1] : right ? [1, 0, 0] : [0, 1, 0]);
    facings[pixel] =
      stored & SHINES
        ? SHINING
        : (stored & CLOTH) === CLOTH
          ? facingByte(0, 1, 0)
          : facingByte(...face);
    if (exact) continue;
    const facing = face[0] * SUN[0] + face[1] * SUN[1] + face[2] * SUN[2];
    const value = ambient + (1 - ambient) * (own.shadow ? Math.min(0.12, facing) : facing);
    rgb.set(shade(color, value), pixel * 3);
  }

  for (let at = 0; at < rgb.length; at += 3)
    rgb.set(vivid(rgb[at] ?? 0, rgb[at + 1] ?? 0, rgb[at + 2] ?? 0, STRONG), at);
  if (light !== "flat") {
    const depthAt = (px: number, py: number) =>
      px < 0 || py < 0 || px >= width || py >= height ? -1e6 : (nearest[px + width * py] ?? 0);
    for (let py = 0; py < height; py++)
      for (let px = 0; px < width; px++) {
        const own = depthAt(px, py);
        if (own < -1e5) continue;
        const farthest = Math.min(
          depthAt(px - 1, py),
          depthAt(px + 1, py),
          depthAt(px, py - 1),
          depthAt(px, py + 1),
        );
        const alone = farthest < -1e5;
        const line = alone ? (outline ? AROUND : 0) : own - farthest > 6 * DETAIL ? WITHIN : 0;
        const at = (px + width * py) * 3;
        for (let i = 0; line && i < 3; i++) rgb[at + i] = inked(rgb[at + i] ?? 0, i, line);
      }
  }
  return trim({ width, height, left, top, nearest, rgb, facings });
}

/** What the model blots out on flat ground, as a sprite lying in the plane z = 0. */
export function renderShadow(m: Model): Sprite {
  const [x0, x1, y0, y1, z0, z1] = m.bounds;
  const slopeX = -SUN[0] / SUN[2];
  const slopeY = -SUN[1] / SUN[2];
  const flat = new Model(
    [x0 - 1, x1 + Math.ceil(z1 * slopeX) + 1, y0 + Math.floor(z1 * slopeY) - 1, y1 + 1, 0, 1],
    1,
  );
  for (let z = Math.max(0, z0); z < z1; z++)
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++)
        if (m.filled(x, y, z))
          flat.set(Math.round(x + z * slopeX), Math.round(y + z * slopeY), 0, 0);
  return render(flat, { light: "flat" });
}

/** A flat picture facing the viewer, its middle on the point it is drawn at. In units, too. */
export function picture(
  wide: number,
  high: number,
  color: (x: number, y: number) => Color | null,
): Sprite {
  const [width, height] = [wide * DETAIL, high * DETAIL];
  const nearest = new Int32Array(width * height).fill(-1e6);
  const rgb = new Uint8Array(width * height * 3);
  const facings = new Uint8Array(width * height).fill(UP);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = color(x * VOXEL, y * VOXEL);
      if (c === null) continue;
      nearest[x + width * y] = 0;
      rgb.set([c >> 16, (c >> 8) & 255, c & 255], (x + width * y) * 3);
    }
  return trim({ width, height, left: -(width >> 1), top: -(height >> 1), nearest, rgb, facings });
}

function trim(raw: {
  width: number;
  height: number;
  left: number;
  top: number;
  nearest: Int32Array;
  rgb: Uint8Array;
  facings: Uint8Array;
}): Sprite {
  let [minX, minY, maxX, maxY] = [raw.width, raw.height, -1, -1];
  for (let i = 0; i < raw.nearest.length; i++) {
    if ((raw.nearest[i] ?? 0) < -1e5) continue;
    const [px, py] = [i % raw.width, Math.floor(i / raw.width)];
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
  }
  if (maxX < 0) throw new Error("nothing in this model is visible");
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const rgba = new Uint8Array(width * height * 4);
  const depth = new Uint8Array(width * height);
  const facing = new Uint8Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = x + minX + raw.width * (y + minY);
      const sum = raw.nearest[from] ?? 0;
      if (sum < -1e5) continue;
      const to = x + width * y;
      const stored = Math.floor(sum / DETAIL) + DEPTH_ZERO;
      if (stored < 0 || stored > 255) throw new Error(`model too deep for one byte: ${sum}`);
      rgba.set(raw.rgb.subarray(from * 3, from * 3 + 3), to * 4);
      rgba[to * 4 + 3] = 255;
      depth[to] = stored;
      facing[to] = raw.facings[from] ?? UP;
    }
  return { width, height, ox: raw.left + minX, oy: raw.top + minY, rgba, depth, facing };
}
