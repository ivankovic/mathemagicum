// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Smooth figures, for people. A house can be made of blocks, but a face cannot:
 * an eye is two or three pixels, and each of them has to be right.
 *
 * So these are not voxels but rounded shapes that melt into each other, met by
 * a ray for each quarter of a pixel. What comes out is the same sort of sprite,
 * from the same direction and with the same depths, as `voxel.ts` gives.
 *
 * A figure has its own axes: `f` forward, `r` to its right, `u` up.
 */

import { AROUND, WITHIN, inked, toneOf, vivid } from "./ink";
import { type Color, DEPTH_ZERO, SUN, type Sprite, facingByte } from "./voxel";

export type Vec = readonly [number, number, number];
/** What colour something is, at a spot told in the axes it was made in. */
export type Paint = Color | ((f: number, r: number, u: number) => Color);

export interface Part {
  /** Parts that share a blend melt together where they meet, this widely. */
  blend: number;
  melt: number;
  paint: Paint;
  /** Skin goes warm in the shade, and everything else cool. */
  skin: boolean;
  /** A ball round all of it, so that most rays need not ask. */
  middle: Vec;
  reach: number;
  /** How far a spot is from its surface: below nothing is inside. */
  away: (f: number, r: number, u: number) => number;
  /** Turns a spot into the axes `paint` thinks in, if they are not the figure's own. */
  frame?: Frame;
}

/** A part of the body that tips as one: where it is, how far it nods, and how big. */
export class Frame {
  readonly cos: number;
  readonly sin: number;
  constructor(
    readonly at: Vec,
    nod: number,
    readonly size = 1,
  ) {
    this.cos = Math.cos(nod);
    this.sin = Math.sin(nod);
  }
  into(f: number, r: number, u: number): Vec {
    const [df, du] = [f - this.at[0], u - this.at[2]];
    return [
      (df * this.cos + du * this.sin) / this.size,
      (r - this.at[1]) / this.size,
      (du * this.cos - df * this.sin) / this.size,
    ];
  }
  out([f, r, u]: Vec): Vec {
    return [
      this.at[0] + (f * this.cos - u * this.sin) * this.size,
      this.at[1] + r * this.size,
      this.at[2] + (u * this.cos + f * this.sin) * this.size,
    ];
  }
}

export interface Finish {
  blend: number;
  paint: Paint;
  melt?: number;
  skin?: boolean;
  frame?: Frame;
}

/** `Frame.into`, spelt out so that nothing is made on the way: it is asked many millions of times. */
function within({ at: [cf, cr, cu], cos, sin, size }: Frame, away: Part["away"]): Part["away"] {
  return (f, r, u) => {
    const df = f - cf;
    const du = u - cu;
    return away((df * cos + du * sin) / size, (r - cr) / size, (du * cos - df * sin) / size) * size;
  };
}

/** Collects the parts of one figure. */
export class Figure {
  readonly parts: Part[] = [];

  /** Anything at all, if it can say how far off it is. */
  shape(finish: Finish, middle: Vec, reach: number, away: Part["away"]): this {
    const { frame, melt = 0, skin = false } = finish;
    const size = frame?.size ?? 1;
    this.parts.push({
      ...{ blend: finish.blend, paint: finish.paint, melt: melt * size, skin },
      middle: frame ? frame.out(middle) : middle,
      reach: reach * size,
      away: frame ? within(frame, away) : away,
      ...(frame && { frame }),
    });
    return this;
  }

  /** An egg, `radii` across each way. */
  egg(finish: Finish, [cf, cr, cu]: Vec, [a, b, c]: Vec): this {
    return this.shape(finish, [cf, cr, cu], Math.max(a, b, c), (f, r, u) => {
      const x = (f - cf) / a;
      const y = (r - cr) / b;
      const z = (u - cu) / c;
      const k0 = Math.sqrt(x * x + y * y + z * z);
      const p = x / a;
      const q = y / b;
      const s = z / c;
      const k1 = Math.sqrt(p * p + q * q + s * s);
      return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
    });
  }

  /** From one spot to another, thinning or thickening on the way. */
  limb(finish: Finish, a: Vec, b: Vec, thick: number, end = thick): this {
    const [af, ar, au] = a;
    const [abf, abr, abu] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = abf * abf + abr * abr + abu * abu || 1e-6;
    const middle: Vec = [a[0] + abf / 2, a[1] + abr / 2, a[2] + abu / 2];
    return this.shape(finish, middle, Math.sqrt(long) / 2 + Math.max(thick, end), (f, r, u) => {
      const x = f - af;
      const y = r - ar;
      const z = u - au;
      const t = Math.max(0, Math.min(1, (x * abf + y * abr + z * abu) / long));
      const p = x - abf * t;
      const q = y - abr * t;
      const s = z - abu * t;
      return Math.sqrt(p * p + q * q + s * s) - (thick + (end - thick) * t);
    });
  }

  /** A ring lying flat, or tipped by raising its front. */
  ring(finish: Finish, [cf, cr, cu]: Vec, wide: number, thick: number, tip = 0): this {
    return this.shape(finish, [cf, cr, cu], wide + thick, (f, r, u) => {
      const [x, y] = [f - cf, r - cr];
      const out = Math.sqrt(x * x + y * y) - wide;
      const up = u - cu - x * tip;
      return Math.sqrt(out * out + up * up) - thick;
    });
  }
}

const ROOT3 = Math.sqrt(3);
const ROOT2 = Math.SQRT2;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where two parts of one blend meet, the corner between them is filled. */
function melted(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

/** Of these parts, in order of their blend, how far off the nearest is. */
let nearest: Part | null = null;
function distance(parts: readonly Part[], f: number, r: number, u: number): number {
  let best = 1e3;
  let blend = Number.NaN;
  let own = 1e3;
  let ownNearest = 1e3;
  let ownPart: Part | null = null;
  nearest = null;
  for (const part of parts) {
    // Too far to matter, whatever its shape.
    const { middle } = part;
    const x = f - middle[0];
    const y = r - middle[1];
    const z = u - middle[2];
    const far = (part.blend === blend && own < best ? own : best) + part.reach + part.melt;
    if (far < 1e3 && far > 0 && x * x + y * y + z * z > far * far) continue;
    const away = part.away(f, r, u);
    if (part.blend !== blend) {
      if (own < best) {
        best = own;
        nearest = ownPart;
      }
      blend = part.blend;
      own = away;
      ownNearest = away;
      ownPart = part;
    } else {
      own = melted(own, away, part.melt);
      if (away < ownNearest) {
        ownNearest = away;
        ownPart = part;
      }
    }
  }
  if (own < best) {
    best = own;
    nearest = ownPart;
  }
  return best;
}

/** People are what is looked at, so their colours are stronger than the world's. */
const STRONG = 1.3;

/**
 * Depths are kept as whole numbers, this many to a unit. As fractions, Bun 1.4
 * now and then reads one back as not a number while it changes over to faster
 * code, and then no two drawings are alike.
 */
const FINE = 256;
const NOTHING = -1e9;

/** The figure seen from where the game is seen, turned `angle` from +x towards +y. */
export interface Showing {
  /** Its other side will be shown as this one in a mirror. */
  mirrored?: boolean;
  /** In water up to where the ground would be. */
  afloat?: boolean;
  /** Times the size it was modelled at. */
  scale?: number;
}

export function renderFigure(
  figure: Figure,
  angle: number,
  { mirrored = false, afloat = false, scale = 1 }: Showing = {},
): Sprite {
  // Half the ways round are the others in a mirror, so the light must not take a side.
  const level = (SUN[0] + SUN[1]) / 2;
  const SKY: Vec = mirrored ? [level, level, SUN[2]] : SUN;
  const SUN_SIZE = Math.hypot(...SKY);
  const parts = [...figure.parts].sort((a, b) => a.blend - b.blend);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // The way to the viewer, and to the sun, in the figure's own axes.
  const view: Vec = [(cos + sin) / ROOT3, (cos - sin) / ROOT3, 1 / ROOT3];
  const sun: Vec = [
    (SKY[0] * cos + SKY[1] * sin) / SUN_SIZE,
    (SKY[1] * cos - SKY[0] * sin) / SUN_SIZE,
    SKY[2] / SUN_SIZE,
  ];
  const seen = parts.map((part) => {
    const [f, r, u] = part.middle;
    const [x, y] = [f * cos - r * sin, f * sin + r * cos];
    const reach = part.reach + part.melt;
    return {
      ...{ part, reach, x: 2 * (x - y) * scale, y: (x + y - 2 * u) * scale },
      towards: f * view[0] + r * view[1] + u * view[2],
    };
  });
  // A ball comes out a little wider than it is tall.
  const [acrossBy, downBy] = [2 * ROOT2 * scale, Math.sqrt(6) * scale];
  const left = Math.floor(Math.min(...seen.map((s) => s.x - s.reach * acrossBy))) - 1;
  const right = Math.ceil(Math.max(...seen.map((s) => s.x + s.reach * acrossBy))) + 1;
  const top = Math.floor(Math.min(...seen.map((s) => s.y - s.reach * downBy))) - 1;
  const bottom = Math.ceil(Math.max(...seen.map((s) => s.y + s.reach * downBy))) + 1;
  const [width, height] = [right - left, bottom - top];
  const rgb = new Float64Array(width * height * 3);
  const depth = new Int32Array(width * height).fill(NOTHING);

  const facings = new Uint8Array(width * height);
  /** Which way the last thing lit was facing, in the world. */
  let faced = 0;

  const light = (f: number, r: number, u: number, near: readonly Part[]): Vec => {
    const part = nearest as Part;
    const e = 0.12;
    // Four corners of a cube are enough to feel which way a surface lies.
    const a = distance(near, f + e, r - e, u - e);
    const b = distance(near, f - e, r - e, u + e);
    const c = distance(near, f - e, r + e, u - e);
    const d = distance(near, f + e, r + e, u + e);
    let [nf, nr, nu] = [a - b - c + d, -a - b + c + d, -a + b - c + d];
    const size = Math.sqrt(nf * nf + nr * nr + nu * nu) || 1;
    nf /= size;
    nr /= size;
    nu /= size;
    faced = facingByte(nf * cos - nr * sin, nf * sin + nr * cos, nu);
    const facing = nf * sun[0] + nr * sun[1] + nu * sun[2];
    // Whatever is between it and the sun, with a soft edge.
    let clear = 1;
    if (facing > -0.2) {
      const blockers = parts.filter(({ middle, reach }) => {
        const x = middle[0] - f;
        const y = middle[1] - r;
        const z = middle[2] - u;
        const along = x * sun[0] + y * sun[1] + z * sun[2];
        return along > -reach && x * x + y * y + z * z - along * along < (reach + 1.2) ** 2;
      });
      for (let t = 0.7; t < 24 && clear > 0.05; ) {
        const gap = distance(
          blockers,
          f + nf * 0.2 + sun[0] * t,
          r + nr * 0.2 + sun[1] * t,
          u + nu * 0.2 + sun[2] * t,
        );
        if (gap > 100) break;
        clear = Math.min(clear, Math.max(0, (6 * gap) / t));
        t += Math.max(0.35, gap);
      }
    }
    // Creases are darker, for less of the sky gets into them.
    const open = distance(near, f + nf * 1.1, r + nr * 1.1, u + nu * 1.1) / 1.1;
    const sky = 0.5 + 0.5 * nu;
    const direct = Math.max(0, facing * 0.8 + 0.2) * clear;
    const raw = (0.4 + 0.22 * sky) * mix(0.62, 1, Math.max(0, Math.min(1, open))) + 0.5 * direct;
    // Faces are never lost in the shade of a hat.
    const level = Math.max(toneOf(raw), part.skin ? 0.62 : 0);
    const spot = part.frame ? part.frame.into(f, r, u) : ([f, r, u] as const);
    const color = typeof part.paint === "function" ? part.paint(...spot) : part.paint;
    const [dr, dg, db] = part.skin ? [0.8, 0.62, 0.6] : [0.56, 0.52, 0.68];
    return [
      ((color >> 16) & 255) * mix(dr, 1.06, level),
      ((color >> 8) & 255) * mix(dg, 1.05, level),
      (color & 255) * mix(db, 1.02, level),
    ];
  };

  const TILE = 4;
  for (let ty = 0; ty < height; ty += TILE)
    for (let tx = 0; tx < width; tx += TILE) {
      // Only what a ray through this corner of the picture could meet.
      const [mx, my] = [left + tx + TILE / 2, top + ty + TILE / 2];
      const close = seen.filter((s) => {
        const [dx, dy] = [(s.x - mx) / acrossBy, (s.y - my) / downBy];
        return dx * dx + dy * dy < (s.reach + 1.2) ** 2;
      });
      if (!close.length) continue;
      const near = close.map((s) => s.part);
      const from = Math.max(...close.map((s) => s.towards + s.reach));
      const until = Math.min(...close.map((s) => s.towards - s.reach));
      for (let py = ty; py < Math.min(height, ty + TILE); py++)
        for (let px = tx; px < Math.min(width, tx + TILE); px++) {
          let hits = 0;
          const sum = [0, 0, 0];
          let front = -1e6;
          for (let sample = 0; sample < 4; sample++) {
            const across = (left + px + 0.25 + (sample & 1) * 0.5) / scale;
            const down = (top + py + 0.25 + (sample >> 1) * 0.5) / scale;
            // Where this ray crosses x + y + z = 0.
            const [x, y] = [down / 6 + across / 4, down / 6 - across / 4];
            const [f0, r0, u0] = [x * cos + y * sin, y * cos - x * sin, -down / 3];
            for (let t = from, step = 0; t > until && step < 60; step++) {
              const f = f0 + view[0] * t;
              const r = r0 + view[1] * t;
              const u = u0 + view[2] * t;
              const away = distance(near, f, r, u);
              if (away < 0.03) {
                // What is under water is not seen.
                if (afloat && u < 0) break;
                const shown = light(f, r, u, near);
                for (const i of [0, 1, 2] as const) sum[i] = (sum[i] ?? 0) + shown[i];
                front = Math.max(front, (f * (cos + sin) + r * (cos - sin)) * scale);
                hits++;
                break;
              }
              t -= Math.max(0.03, away * 0.85);
            }
          }
          if (hits < 2) continue;
          const at = px + width * py;
          depth[at] = Math.floor(front * FINE);
          facings[at] = faced;
          for (let i = 0; i < 3; i++) rgb[at * 3 + i] = (sum[i] ?? 0) / hits;
        }
    }
  return finish(rgb, depth, facings, width, height, left, top);
}

/** Colours are rounded to this: too little to see, and an eighth off the download. */
const COARSE = 6;

/** Its outline drawn, softly and in its own colours, and all that is empty cut away. */
function finish(
  rgb: Float64Array,
  depth: Int32Array,
  facings: Uint8Array,
  width: number,
  height: number,
  left: number,
  top: number,
): Sprite {
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? NOTHING : (depth[x + width * y] ?? NOTHING);
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (at(x, y) === NOTHING) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  if (x1 < 0) throw new Error("nothing in this figure is visible");
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const out: Sprite = {
    ...{ width: w, height: h, ox: left + x0, oy: top + y0 },
    rgba: new Uint8Array(w * h * 4),
    depth: new Uint8Array(w * h),
    facing: new Uint8Array(w * h),
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [px, py] = [x + x0, y + y0];
      const own = at(px, py);
      if (own === NOTHING) continue;
      const farthest = Math.min(at(px - 1, py), at(px + 1, py), at(px, py - 1), at(px, py + 1));
      const line = farthest === NOTHING ? AROUND : own - farthest > 3 * FINE ? WITHIN : 0;
      const [from, to] = [(px + width * py) * 3, x + w * y];
      const strong = vivid(rgb[from] ?? 0, rgb[from + 1] ?? 0, rgb[from + 2] ?? 0, STRONG);
      for (const i of [0, 1, 2] as const)
        out.rgba[to * 4 + i] = Math.min(
          255,
          Math.round(inked(strong[i], i, line) / COARSE) * COARSE,
        );
      out.rgba[to * 4 + 3] = 255;
      out.depth[to] = Math.floor(own / FINE) + DEPTH_ZERO;
      out.facing[to] = facings[px + width * py] ?? 0;
    }
  return out;
}
