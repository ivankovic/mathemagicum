// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Everybody, as a French humour comic would have them: stout, on short legs and
 * in big shoes, with a round nose and wide white eyes. Near enough to real to
 * have knees and elbows, and a head big enough to have a face at this size.
 */

import { FOLK, RESIDENTS } from "../../../src/world/folk";
import { Figure, type Finish, Frame, type Paint, type Vec } from "../figure";
import { INK } from "../ink";
import { hash, length } from "../noise";
import type { Color } from "../voxel";
import { folk } from "./folk";

export const FACINGS = 8;
export const WALK_FRAMES = 8;

/** What makes a face somebody's own. */
export interface Face {
  /** How big the eyes are, how far each is from the middle, and the brows over them. */
  eye: number;
  apart: number;
  brow: number;
  arch: number;
  nose: number;
  /** Half the width of the jaw, and how deep it is. */
  jaw: number;
  chin: number;
  mouth: number;
  smile: number;
  freckles: boolean;
  /** Has laughed a great deal, over a long time. */
  lined: boolean;
}

const PLAIN: Face = {
  ...{ eye: 1, apart: 1.85, brow: 0.22, arch: 0.26, nose: 0.62, jaw: 3.15, chin: 2.8 },
  ...{ mouth: 1.25, smile: 0.42, freckles: false, lined: false },
};

/** What makes one person not another. Told apart by outline first and colour second. */
export interface Look {
  skin: Color;
  eyes: Color;
  hair: Color;
  /** How it is worn. `ring` is all that is left round a bald head. */
  style:
    | "bob"
    | "short"
    | "swept"
    | "curls"
    | "afro"
    | "bun"
    | "long"
    | "braids"
    | "pigtails"
    | "ring"
    | "bald"
    | "tail";
  hat?:
    | "wizard"
    | "cap"
    | "straw"
    | "souwester"
    | "top"
    | "beret"
    | "kerchief"
    | "beanie"
    | "helmet"
    | "toque";
  hatColor?: Color;
  /** Round the hat, or whatever ties the hair. */
  band?: Color;
  /** Next to a grown person of middling size, who is 1. */
  tall: number;
  wide: number;
  /** A gown goes in at the waist and out to its hem; a coat hangs open over trousers. */
  wears: "gown" | "coat" | "waistcoat";
  color: Color;
  trim: Color;
  /** How far off the ground it ends, on somebody of middling size, and how wide it is there. */
  hem: number;
  flare: number;
  shirt: Color;
  sleeve: Color;
  legs: Color;
  shoes: Color;
  scarf?: Color;
  bow?: Color;
  beard?: "full" | "long";
  moustache?: boolean;
  /** For a beard that is not the colour of the hair. */
  whiskers?: Color;
  apron?: Color;
  satchel?: Color;
  book?: Color;
  glasses?: Color;
  /** To lean on. */
  stick?: Color;
  face?: Partial<Face>;
  /** Stars on it. */
  starry?: boolean;
}

const CREAM = 0xfaf1e0;
const GOLD = 0xf3d58c;

export const LOOKS: Record<string, Look> = {
  // A child, and the only one: smaller than everybody, under a hat too big for her.
  mage: {
    ...{ skin: 0xf9d5bb, eyes: 0x5b9a86, hair: 0xc27e59, style: "bob" },
    ...{ hat: "wizard", hatColor: 0xb3a0e4, band: GOLD, tall: 0.84, wide: 1 },
    ...{ wears: "gown", color: 0xb9a8e8, trim: GOLD, hem: 4.6, flare: 5.2, starry: true },
    ...{ shirt: CREAM, sleeve: 0xc6b7ee, legs: 0x8d7fae, shoes: 0xa87a62, scarf: 0xf4a79b },
    face: { eye: 1.08, nose: 0.5, freckles: true },
  },
  bruno: {
    ...{ skin: 0xf3c5a3, eyes: 0x6b87a8, hair: 0x9a7259, style: "short", moustache: true },
    ...{ hat: "cap", hatColor: 0x86addb, band: CREAM, tall: 1.02, wide: 1.06 },
    ...{ wears: "coat", color: 0x93b8e2, trim: CREAM, hem: 8.4, flare: 4.3 },
    ...{ shirt: CREAM, sleeve: 0x93b8e2, legs: 0x8490b2, shoes: 0x94705d, satchel: 0xd6a87c },
    face: { brow: 0.3, nose: 0.8, jaw: 3.4 },
  },
  lena: {
    ...{ skin: 0xfbd9c1, eyes: 0x6a9b6c, hair: 0xdb8d63, style: "bun", band: CREAM },
    ...{ tall: 0.98, wide: 0.94, wears: "gown", color: 0x9accaa, trim: CREAM, hem: 3, flare: 5.4 },
    ...{ shirt: CREAM, sleeve: CREAM, legs: 0x8d9c90, shoes: 0xa87a62, book: 0xec9a92 },
    face: { jaw: 2.95, arch: 0.34, mouth: 1.35 },
  },
  mira: {
    ...{ skin: 0xc99270, eyes: 0x6e4f3d, hair: 0x5d4844, style: "braids", band: 0xf29a8d },
    ...{ hat: "straw", hatColor: 0xf4dd9d, tall: 0.96, wide: 1.02 },
    ...{ wears: "gown", color: 0xf0ab84, trim: 0xe39a78, hem: 3.8, flare: 5.5, apron: CREAM },
    ...{ shirt: 0xf8c9a5, sleeve: 0xf8c9a5, legs: 0xa88a78, shoes: 0x9c755f, scarf: 0xf29a8d },
    face: { eye: 1.05, apart: 1.92, smile: 0.52 },
  },
  vera: {
    ...{ skin: 0xe3b08c, eyes: 0x7a5a48, hair: 0x6b5159, style: "bun", band: 0xf4a08e },
    ...{
      tall: 0.97,
      wide: 1.12,
      wears: "gown",
      color: 0xcaa0c4,
      trim: 0xb78bb2,
      hem: 3,
      flare: 5.6,
    },
    ...{ shirt: 0xd9b6d4, sleeve: 0xd9b6d4, legs: 0x8f7a8d, shoes: 0x94705d, apron: CREAM },
    ...{ scarf: 0xf4a08e, face: { jaw: 3.55, mouth: 1.45, smile: 0.5 } },
  },
  anton: {
    ...{ skin: 0xf4cfb4, eyes: 0x7492ae, hair: 0xf0ede8, style: "ring", beard: "long" },
    ...{ moustache: true, tall: 1.08, wide: 0.96 },
    ...{ wears: "gown", color: 0x8cc0c6, trim: GOLD, hem: 2.2, flare: 4.9 },
    ...{ shirt: CREAM, sleeve: 0x9bcbd0, legs: 0x7d98a0, shoes: 0x94705d },
    face: { lined: true, nose: 0.78, brow: 0.34, eye: 0.94 },
  },
  tomo: {
    ...{ skin: 0xeab993, eyes: 0x5f8199, hair: 0x8a6853, style: "short", beard: "full" },
    ...{ moustache: true, hat: "souwester", hatColor: 0xf8dc8e, band: 0xe9c574 },
    ...{
      tall: 0.98,
      wide: 1.22,
      wears: "coat",
      color: 0xf8dc8e,
      trim: 0xe9c574,
      hem: 7,
      flare: 4.6,
    },
    ...{ shirt: 0x9dbdd6, sleeve: 0xf8dc8e, legs: 0x7f9dba, shoes: 0x6f8296 },
    face: { nose: 0.9, brow: 0.36, jaw: 3.5, eye: 0.92 },
  },
  emil: {
    ...{ skin: 0xa87657, eyes: 0x5b4238, hair: 0x54464a, style: "short" },
    ...{ moustache: true, hat: "top", hatColor: 0x918aac, band: 0xe09a9a, tall: 1.05, wide: 0.95 },
    ...{ wears: "waistcoat", color: 0xd08f9b, trim: GOLD, hem: 9.2, flare: 3.5, glasses: 0xe9c06a },
    ...{ shirt: CREAM, sleeve: CREAM, legs: 0x8b86a4, shoes: 0x6d6478, bow: 0x8fb7d8 },
    face: { jaw: 2.9, chin: 3, apart: 1.78 },
  },
  nora: {
    ...{ skin: 0x9a6c52, eyes: 0x54403a, hair: 0xe6e2ee, style: "bun", band: GOLD },
    ...{ tall: 1.02, wide: 0.98, wears: "gown", color: 0x93a1d8, trim: GOLD, hem: 2.4, flare: 5.2 },
    ...{ shirt: 0xc3d8f0, sleeve: 0xa3b0e0, legs: 0x7f88ae, shoes: 0x857a94, starry: true },
    ...{ glasses: 0xf0cd7a, scarf: 0xc3d8f0, face: { lined: true, smile: 0.55 } },
  },
  ...folkLooks(),
};

/** The townsfolk, by the names of their pictures. */
function folkLooks(): Record<string, Look> {
  const all = [...FOLK, ...RESIDENTS];
  return Object.fromEntries(all.map(({ id, trade }, who) => [id, folk(trade, who)]));
}

/** Parts melt only into others of their kind. */
enum Blend {
  Head = 1,
  Hair = 2,
  Whiskers = 3,
  Hat = 4,
  Brim = 5,
  Neck = 6,
  Scarf = 7,
  Body = 8,
  Skirt = 9,
  LeftArm = 10,
  RightArm = 11,
  LeftHand = 12,
  RightHand = 13,
  LeftLeg = 14,
  RightLeg = 15,
  LeftShoe = 16,
  RightShoe = 17,
  Extra = 18,
}

const SIDES = [-1, 1] as const;

const blended = (a: Color, b: Color, t: number): Color =>
  [16, 8, 0].reduce((sum, by) => {
    const [from, to] = [(a >> by) & 255, (b >> by) & 255];
    return sum | (Math.round(from + (to - from) * t) << by);
  }, 0);
const darker = (color: Color, by = 0.16) => blended(color, 0x4a3a5a, by);
const lighter = (color: Color, by = 0.3) => blended(color, 0xffffff, by);

// ------------------------------------------------------------------ the head

/**
 * The face, on the front of a head whose middle is nothing and whose crown is
 * at 4.7. White eyes close together over a round nose: with so few pixels,
 * where the pupil sits in the white is most of what an expression is.
 */
function facePaint(look: Look): Paint {
  const { skin, eyes, glasses } = look;
  const { eye: size, apart, brow: thick, arch, mouth, smile: up, freckles, lined } = faceOf(look);
  const brow = darker(blended(look.whiskers ?? look.hair, 0x5a4048, 0.32), 0.4);
  const crease = darker(skin, 0.2);
  const lips = blended(skin, 0x8a3038, 0.7);
  const pupil = blended(eyes, INK, 0.6);
  // Folk differ by a little; any more, and the eyes would meet or fall off the face.
  const middle = 1.3 + (apart - 1.85) * 0.6;
  const wide = mouth * 1.25;
  return (f, r, u) => {
    if (f < 0.6) return skin;
    const x = Math.abs(r);
    if (glasses !== undefined) {
      const rim = length(x - middle, (u - 0.3) * 0.86);
      if (Math.abs(rim - 1.55) < 0.17 || (x < 0.3 && Math.abs(u - 0.6) < 0.2)) return glasses;
    }
    if (length((x - middle + 0.2) / 0.44, u / 0.64) < 1) return pupil;
    const white = length((x - middle) / 1.15, (u - 0.3) / 1.45) / size;
    if (white < 0.86) return 0xfffdf6;
    if (white < 1.02) return darker(skin, 0.35);
    const over = u - 2.75 + (x - 1.5) ** 2 * arch + (x - 1.5) * 0.08;
    if (Math.abs(x - 1.5) < 1.15 && Math.abs(over) < 0.08 + thick) return brow;
    if (freckles && u < -1 && u > -2.6)
      for (const [fx, fu] of FRECKLES) if (length(x - fx, u - fu) < 0.26) return darker(skin, 0.3);
    if (lined) {
      // Beside the mouth, and at the corners of the eyes.
      if (u < -1.9 && u > -3.5 && Math.abs(x - 1.75 + (u + 2.6) * 0.35) < 0.17) return crease;
      if (x > 2.8 && x < 3.7 && Math.abs(Math.abs(u) - (x - 2.7) * 0.5) < 0.14) return crease;
    }
    if (x < wide && Math.abs(u + 3.35 - r * r * (0.22 + up * 0.4)) < 0.27) return lips;
    const cheek = length((x - 2.85) / 1.35, (u + 2.1) / 0.95);
    return cheek < 1 ? blended(skin, 0xe8746c, 0.32 * (1 - cheek * cheek * 0.7)) : skin;
  };
}

const FRECKLES = [
  [1.9, -1.6],
  [2.4, -2.2],
  [2.9, -1.5],
  [3.3, -2.1],
] as const;

const faceOf = (look: Look): Face => ({ ...PLAIN, ...look.face });

/** Hair in locks: each a little lighter or darker, with a sheen round the crown. */
function hairPaint(color: Color, back: boolean): Paint {
  return (f, r, u) => {
    // Falling from the crown, or drawn straight back from the forehead.
    const round = back ? Math.atan2(r, Math.abs(u + 1) + 1) * 1.6 : Math.atan2(r, f + 0.4);
    const lock = Math.sin(round * 9 + u * 0.35) + 0.6 * Math.sin(round * 21 - u * 0.6);
    const sheen = back ? f - 1.2 : u - 3;
    if (Math.abs(sheen - Math.sin(round * 7) * 0.5) < 0.45 && lock > -0.3)
      return lighter(color, 0.13);
    return lock > 0.75 ? lighter(color, 0.1) : lock < -0.85 ? darker(color, 0.14) : color;
  };
}

function drawHair(body: Figure, look: Look, head: Frame, sway: number): void {
  const paint = hairPaint(look.hair, look.style === "bun" || look.style === "tail");
  const hair: Finish = { blend: Blend.Hair, melt: 0.9, paint, frame: head };
  const { style } = look;
  if (style === "bald") return;
  const afro = style === "afro";
  const curly = style === "curls" || afro;
  // A cap of it, cut away to leave the face.
  const line = style === "ring" ? 99 : look.hat ? 2.2 : 2.5;
  body.shape(hair, [-0.4, 0, 0.6], 5.7, (f, r, u) => {
    const bump = curly ? 0.32 * Math.sin(f * 2.3) * Math.sin(r * 2.3) * Math.sin(u * 2.3) : 0;
    const [x, y, z] = [(f + 0.7) / 4.85, r / 4.68, (u - 0.5) / (style === "ring" ? 4.4 : 4.95)];
    const cap = (Math.sqrt(x * x + y * y + z * z) - 1) * 4.6 - bump;
    if (style === "ring") return Math.max(cap, f - 0.2, u - 1.2 - f * 0.25, -2.6 - u);
    // The hairline comes down before the ears, and round behind them.
    const side = Math.abs(r) > 3.2 ? 0.5 : 0;
    const parting = style === "bob" || look.hat ? 0 : 0.8 - Math.abs(r) * 0.35;
    const edge = (f - 0.3 - side - Math.max(0, u - line - parting + 1) * 2.6) * 0.42;
    const nape = -(u + 3.4 + (f + 3) * 0.3);
    return Math.max(cap, edge, nape);
  });
  if (style === "ring") return;

  const lock = (a: Vec, b: Vec, thick: number, end: number) => body.limb(hair, a, b, thick, end);
  if (curly) {
    if (afro) {
      // A cloud of it, held down by a hat if there is one.
      const puff = look.hat ? 1.35 : 1.75;
      for (let i = 0; i < 40; i++) {
        const [turn, up] = [i * 2.4, -2.4 + 7.6 * Math.sqrt((i + 0.5) / 40)];
        const out = Math.sqrt(Math.max(0, 1 - ((up - 1) / 5.4) ** 2)) * 4.9;
        const [f, r] = [Math.cos(turn) * out - 0.9, Math.sin(turn) * out];
        if ((f < 1 || up > 3.2) && (!look.hat || up < 2.6))
          body.egg(hair, [f, r, up], [puff, puff, puff]);
      }
      return;
    }
    for (let i = 0; i < 22; i++) {
      const [turn, up] = [i * 2.4, 1.4 + 3.6 * Math.sqrt((i + 0.5) / 22)];
      const out = Math.sqrt(Math.max(0, 1 - ((up - 0.6) / 5.2) ** 2)) * 4.7;
      const [f, r] = [Math.cos(turn) * out - 0.5, Math.sin(turn) * out];
      if ((f < 3.6 || up > 3) && (!look.hat || up < 2.8))
        body.egg(hair, [f, r, up], [1.25, 1.25, 1.2]);
    }
    return;
  }
  // A fringe: swept to one side, or straight across for a child.
  if (style === "bob") {
    for (const [i, r] of [-3, -1.8, -0.6, 0.7, 1.9, 3].entries())
      lock(
        [2.6, r * 0.8, 2.7],
        [4.35 - Math.abs(r) * 0.38, r * 1.08, 1.75 - (i % 2) * 0.35],
        0.95,
        0.4,
      );
    for (const side of SIDES) lock([0.4, side * 4.2, 2], [0.9, side * 4.1, -3], 1.35, 0.85);
    body.egg(hair, [-2.2, 0, -1.7], [3.2, 4.5, 3]);
  } else if (style === "swept") {
    // Up and back off the forehead.
    for (const r of look.hat ? [] : [-2.6, -1.2, 0.2, 1.6, 2.8])
      lock(
        [3.3 - Math.abs(r) * 0.3, r, 3.7],
        [-0.6, r * 0.8 + 0.3, 5.1 - Math.abs(r) * 0.25],
        1.1,
        1.1,
      );
    for (const side of SIDES) lock([0.2, side * 4.2, 1.2], [-0.2, side * 4.3, -1.3], 0.7, 0.5);
  } else if (style === "short") {
    for (const r of look.hat ? [] : [-2.4, -1, 0.5, 2])
      lock([1.6, r - 0.6, 4.4], [3.9 - Math.abs(r) * 0.3, r + 0.5, 2.95], 1, 0.55);
    for (const side of SIDES) lock([0.3, side * 4.2, 1.2], [0.5, side * 4.15, -1.1], 0.7, 0.4);
  } else {
    // Parted, and drawn back over the temples.
    for (const side of SIDES) {
      lock([2.7, side * 0.6, look.hat ? 2.7 : 3.4], [1.9, side * 3.6, 1.6], 0.95, 0.85);
      lock([2, side * 3.7, 1.7], [0.6, side * 4.35, -0.4], 0.85, style === "bun" ? 0.4 : 0.6);
    }
  }
  const tie: Finish = { blend: Blend.Extra, paint: look.band ?? look.hair, frame: head };
  if (style === "bun") {
    body.egg(
      { ...hair, blend: Blend.Hat },
      look.hat ? [-5.3, 0, -0.6] : [-2.9, 0, 6.4],
      [2.4, 2.6, 2.1],
    );
    if (!look.hat) body.ring(tie, [-2.5, 0, 4.9], 1.7, 0.55, -0.5);
    // One curl always gets away.
    lock([1.3, 4, 0.4], [1.7, 4.2, -2.4], 0.42, 0.22);
  } else if (style === "tail") {
    body.egg(tie, [-4.9, 0, 1.9], [0.9, 1.25, 1.25]);
    lock([-5.2, 0, 1.8], [-6.9, sway * 0.5, -1], 1.35, 1.7);
    lock([-6.9, sway * 0.5, -1], [-6.2, sway, -5.2], 1.7, 0.45);
  } else if (style === "long") {
    body.egg(hair, [-2.4, 0, -2.6], [2.9, 4.5, 4.2]);
    body.egg(hair, [-3, sway * 0.4, -6], [2.2, 3.7, 3.6]);
    for (const side of SIDES) lock([0.2, side * 4.2, 0], [0.6, side * 4, -6.4], 1.15, 0.5);
  } else if (style === "pigtails") {
    for (const side of SIDES) {
      body.egg(tie, [-1, side * 4.8, 0.9], [0.8, 0.7, 0.8]);
      lock([-1.1, side * 5.4, 0.6], [-1.3, side * 6.5, -2.4 + sway * side * 0.3], 1.2, 1.35);
      lock([-1.3, side * 6.5, -2.4 + sway * side * 0.3], [-1, side * 6.2, -4.6], 1.3, 0.35);
    }
  } else if (style === "braids")
    for (const side of SIDES) {
      const at = (i: number): Vec => [0.2 + i * 0.42, side * (4.3 - i * 0.1), -1.6 - i * 1.55];
      for (let i = 0; i < 5; i++) body.egg(hair, at(i), [1.15 - i * 0.07, 1.15 - i * 0.07, 1.1]);
      body.egg(tie, at(5), [0.75, 0.75, 0.6]);
      body.limb(hair, at(5.4), at(6.2), 0.7, 0.3);
    }
}

function drawWhiskers(body: Figure, look: Look, head: Frame): void {
  const color = look.whiskers ?? look.hair;
  const paint: Paint = (_f, r, u) => {
    const strand = Math.sin(r * 4.2 + Math.sin(u * 1.3) * 0.8);
    return strand > 0.6 ? lighter(color, 0.16) : strand < -0.75 ? darker(color, 0.12) : color;
  };
  const on: Finish = { blend: Blend.Whiskers, melt: 0.8, paint, frame: head };
  if (look.moustache)
    for (const side of SIDES)
      body.limb(on, [4.3, side * 0.45, -2.35], [3.5, side * 2, -2.75], 0.62, 0.3);

  if (look.beard === "full" || look.beard === "long") {
    for (const side of SIDES) {
      body.limb(on, [0.7, side * 3.95, -0.7], [1.5, side * 3.4, -3], 0.55, 1.1);
      body.limb(on, [1.5, side * 3.4, -3], [2.9, side * 1.3, -4.5], 1.15, 1.3);
    }
    body.egg(on, [2.9, 0, -4.9], [1.8, 2.5, 1.7]);
    if (look.beard === "long") body.limb(on, [2.8, 0, -5.4], [1.3, 0, -10], 2.2, 0.5);
  }
}

function drawHat(body: Figure, look: Look, head: Frame, sway: number): void {
  const { hat, hatColor = 0, band = hatColor } = look;
  if (!hat) return;
  const crown = (paint: Paint): Finish => ({ blend: Blend.Hat, melt: 0.8, paint, frame: head });
  /** Round and flat, thinner to the rim, its edge drooping and its front at `front`. */
  const brim = (wide: number, up: number, droop: number, paint: Paint, back = 0) =>
    body.shape(
      { blend: Blend.Brim, paint, frame: head },
      [-back / 2, 0, up],
      wide + back,
      (f, r, u) => {
        const flat = length(f < 0 ? (f * wide) / (wide + back) : f, r);
        const level = up - droop * (flat / wide) ** 2 - (f < 0 ? back * 0.06 * -f : 0);
        return Math.max(flat - wide, Math.abs(u - level) - 0.34) * 0.72;
      },
    );
  const banded =
    (from: number, to: number): Paint =>
    (_f, _r, u) =>
      u > from && u < to ? band : hatColor;
  if (hat === "wizard") {
    const paint: Paint = (f, r, u) => {
      if (u < 4.6) return u > 4.2 ? darker(band, 0.1) : band;
      // Gold stars, scattered where they will be seen from every side.
      for (const [turn, up] of [
        [0.5, 7],
        [2.6, 6.4],
        [4.5, 7.6],
        [1.5, 10],
        [5.8, 10.6],
      ] as const) {
        const round = Math.atan2(r, f + 0.6) - turn;
        const across = Math.atan2(Math.sin(round), Math.cos(round)) * 3;
        const d = length(across, u - up);
        if (d < 0.55 + 0.4 * Math.cos(Math.atan2(u - up, across) * 5 - Math.PI / 2)) return GOLD;
      }
      return Math.sin(u * 2.1 + f * 0.7) > 0.93 ? darker(hatColor, 0.09) : hatColor;
    };
    const cone = crown(paint);
    const bend = sway * 0.5;
    body.limb(cone, [-0.3, 0, 3.1], [-0.7, 0, 7.4], 4.75, 3.15);
    body.limb(cone, [-0.7, 0, 7.4], [-2.2, bend * 0.4, 11.4], 3.15, 1.8);
    body.limb(cone, [-2.2, bend * 0.4, 11.4], [-5.2, bend, 13.6], 1.8, 0.95);
    body.limb(cone, [-5.2, bend, 13.6], [-7.4, bend * 1.4, 12.8], 0.95, 0.4);
    brim(7.4, 3.5, 0.2, (f, r) => (length(f, r) > 6.8 ? darker(hatColor, 0.12) : hatColor));
  } else if (hat === "straw") {
    const weave = (base: Color) => (f: number, r: number, u: number) => {
      const ring = Math.sin(length(f, r) * 4.6 + u * 2);
      return ring > 0.55 ? darker(base, 0.1) : base;
    };
    const plain = weave(hatColor);
    body.egg(
      crown((f, r, u) => (u < 4.9 ? band : plain(f, r, u))),
      [-0.4, 0, 3.6],
      [4.9, 4.8, 3.3],
    );
    brim(7.7, 3.5, 0.35, plain);
  } else if (hat === "cap") {
    body.egg(crown(banded(1.6, 3.7)), [-0.3, 0, 3], [5.1, 5, 2.7]);
    body.egg(crown(hatColor), [-0.5, 0, 4.6], [5.3, 5.3, 1.5]);
    body.shape(
      { blend: Blend.Brim, paint: darker(hatColor, 0.4), frame: head },
      [4.4, 0, 2.2],
      4,
      (f, r, u) =>
        Math.max(length(f - 2.8, r) - 4.1, 3.2 - f, Math.abs(u - 3.15 + (f - 3) * 0.2) - 0.3) *
        0.75,
    );
    body.egg({ blend: Blend.Extra, paint: GOLD, frame: head }, [4.6, 0, 4.3], [0.5, 0.8, 0.8]);
  } else if (hat === "souwester") {
    body.egg(crown(hatColor), [-0.4, 0, 2.9], [5.1, 5, 3.9]);
    brim(6.3, 3.3, 0.5, (f, r) => (length(f, r) > 6 ? band : hatColor), 2.4);
  } else if (hat === "beret") {
    body.egg(crown(hatColor), [-0.5, 0.9, 4.5], [5.2, 5.6, 1.9]);
    body.ring(crown(darker(hatColor, 0.12)), [-0.3, 0, 3.2], 4.2, 0.55);
    body.limb(crown(hatColor), [-0.5, 0.9, 6], [-0.5, 1, 7.2], 0.4);
  } else if (hat === "kerchief") {
    const cloth = crown((f, r, u) =>
      Math.sin(f * 1.8 + u) * Math.sin(r * 1.8) > 0.82 ? lighter(hatColor, 0.45) : hatColor,
    );
    body.shape(cloth, [-0.6, 0, 1.2], 5.7, (f, r, u) => {
      const [x, y, z] = [(f + 0.7) / 5.15, r / 4.95, (u - 0.6) / 5.1];
      const cap = (Math.sqrt(x * x + y * y + z * z) - 1) * 4.8;
      return Math.max(cap, (f + 0.2 - Math.max(0, u - 1.4) * 2.4) * 0.42, -2.8 - u);
    });
    for (const side of SIDES)
      body.limb(cloth, [-5, side * 0.3, -1.6], [-6, side * 1.5, -3.4], 0.7, 0.9);
  } else if (hat === "beanie") {
    const rib: Paint = (f, r, u) =>
      u < 3.4 ? (Math.sin(Math.atan2(r, f) * 26) > 0.3 ? darker(band, 0.1) : band) : hatColor;
    body.egg(crown(rib), [-0.4, 0, 2.9], [5, 4.9, 3.6]);
    body.ring(crown(rib), [-0.4, 0, 2.6], 4.35, 0.85, 0.08);
    body.egg({ ...crown(band), blend: Blend.Extra }, [-0.6, 0, 7.1], [1.35, 1.35, 1.3]);
  } else if (hat === "helmet") {
    const steel: Paint = (_f, r, u) => (Math.abs(r) < 0.5 || u < 2.9 ? band : hatColor);
    body.egg(crown(steel), [-0.4, 0, 2.6], [5.15, 5, 4.4]);
    brim(5.9, 2.7, 0.3, hatColor);
    // A crest, from front to back.
    body.limb(crown(0xe59a9a), [2, 0, 7], [-3, 0, 7.2], 0.9, 1.2);
    body.limb(crown(0xe59a9a), [-3, 0, 7.2], [-5.4, 0, 4], 1.2, 0.6);
  } else if (hat === "toque") {
    body.limb(crown(darker(hatColor, 0.05)), [-0.4, 0, 3.2], [-0.5, 0, 5.6], 4.6, 4.5);
    for (const [f, r] of [
      [1.6, 1.8],
      [1.6, -1.8],
      [-2.4, 2],
      [-2.4, -2],
      [-0.4, 0],
    ] as const)
      body.egg(crown(hatColor), [f - 0.4, r, 8.4], [3, 3, 2.3]);
  } else {
    body.shape(crown(banded(3, 4.9)), [-0.2, 0, 7], 7.4, (f, r, u) => {
      const wide = 4.5 + Math.max(0, u - 6) * 0.07;
      return (Math.max(length(f + 0.2, r) - wide, Math.abs(u - 7) - 4.6) - 0.3) * 0.9;
    });
    brim(6.7, 3.4, -0.35, darker(hatColor, 0.08));
  }
}

// ------------------------------------------------------------------ the body

interface Leg {
  hip: Vec;
  knee: Vec;
  ankle: Vec;
  toe: Vec;
}

export type Pose = "idle" | "sit" | { step: number };

/** Somebody, turned to one of eight facings (0 is +x, going round towards +y). */
/** Next to somebody real: legs shorter, the rest of them stouter, and big shoes. */
const LEGS = 0.86;
const STOUT = 1.1;
const SHOES = 1.35;

export function person(who: Look, pose: Pose): Figure {
  const look = { ...who, wide: who.wide * STOUT };
  const { tall, wide } = look;
  const body = new Figure();
  const walking = typeof pose === "object";
  const sitting = pose === "sit";
  const phase = walking ? (pose.step / WALK_FRAMES) * Math.PI * 2 : 0;
  const stride = walking ? Math.sin(phase) : 0;

  // Each leg swings from the hip and folds at the knee as it comes forward.
  const [thigh, shin, sole] = [4.7 * tall * LEGS, 4.4 * tall * LEGS, 1.25];
  const bent = SIDES.map((side): Leg => {
    const at = phase + (side > 0 ? 0 : Math.PI);
    const swing = walking
      ? Math.sin(at) * (look.wears === "gown" ? 0.38 : 0.52) + 0.06
      : sitting
        ? 1.35
        : 0.03;
    const fold = walking ? 0.12 + Math.max(0, Math.cos(at)) * 0.85 : sitting ? 1.4 : 0.05;
    const r = side * 1.75 * wide;
    const knee: Vec = [Math.sin(swing) * thigh, r, -Math.cos(swing) * thigh];
    const lower = swing - fold;
    const ankle: Vec = [
      knee[0] + Math.sin(lower) * shin,
      r + side * 0.15,
      knee[2] - Math.cos(lower) * shin,
    ];
    const tip = walking ? Math.max(-0.7, Math.min(0.35, lower * 0.75 + 0.1)) : 0;
    const toe: Vec = [
      ankle[0] + Math.cos(tip) * 2.1,
      r + side * 0.45,
      ankle[2] + Math.sin(tip) * 2.1,
    ];
    return { hip: [0, r, 0], knee, ankle, toe };
  });
  // The hips are as high as the leg that is on the ground makes them.
  const low = Math.min(...bent.map(({ ankle, toe }) => Math.min(ankle[2], toe[2])));
  const hips = sole - low;
  const raised = ([f, r, u]: Vec): Vec => [f, r, u + hips];

  const legPaint = look.legs;
  for (const [i, { hip, knee, ankle, toe }] of bent.entries()) {
    const leg: Finish = { blend: Blend.LeftLeg + i, melt: 0.5, paint: legPaint };
    const full = look.wears === "gown" ? 1.2 : 1.65;
    body.limb(leg, raised(hip), raised(knee), full * wide + 0.15, full);
    body.limb(leg, raised(knee), raised(ankle), full, full * 0.86);
    const shoe: Finish = {
      ...{ blend: Blend.LeftShoe + i, melt: 0.7 },
      paint: look.shoes,
    };
    body.limb(
      shoe,
      raised([ankle[0] - 0.35, ankle[1], ankle[2]]),
      raised(toe),
      1.25 * SHOES,
      1.12 * SHOES,
    );
    body.limb(shoe, raised(ankle), raised([ankle[0], ankle[1], ankle[2] + 1]), 1.25, 1.35);
  }

  /** From a spot on somebody of middling size, standing, to where it is on this one now. */
  const lean = walking ? 0.05 : 0;
  const on = (f: number, r: number, u: number): Vec => [
    f * wide + (u - 10.4) * lean,
    r * wide,
    hips + (u - 10.4) * tall,
  ];
  const big = (f: number, r: number, u: number): Vec => [f * wide, r * wide, u * tall];
  /** And back, for painting. */
  const middling = (u: number) => (u - hips) / (u < hips ? tall * LEGS : tall) + 10.4;
  const cloth = clothPaint(look, middling, wide);

  const trunk: Finish = { blend: Blend.Body, melt: 1.6, paint: cloth };
  body.egg(trunk, on(0.1, 0, 17.4), big(2.8, 3.5, 3.9));
  body.egg(trunk, on(0, 0, 13.4), big(2.75, 3.2, 3.6));
  body.limb(trunk, on(-0.2, -2.3, 19), on(-0.2, 2.3, 19), 1.7 * wide);
  if (!sitting || look.wears !== "gown") body.egg(trunk, on(-0.1, 0, 11), big(3, 3.5, 2.4));
  drawSkirt(body, look, { hips, stride, sitting, cloth });

  drawArms(body, look, { on, phase, walking, sitting });

  // The head last. It looks up a little: everybody who will ever see it is above.
  const chin = on(0, 0, 21.2);
  const size = 0.92;
  const head = new Frame([chin[0] + 0.5, stride * 0.12, chin[2] + 5.4 * size], 0.28, size);
  body.limb(
    { blend: Blend.Neck, melt: 0.6, paint: look.skin, skin: true },
    on(-0.1, 0, 19.5),
    [chin[0] + 0.1, 0, chin[2] + 2],
    1.75,
  );
  const face: Finish = {
    ...{ blend: Blend.Head, melt: 1.5, skin: true },
    ...{ paint: facePaint(look), frame: head },
  };
  body.egg(face, [0, 0, 0.6], [4.5, 4.3, 4.3]);
  const { jaw, chin: deep, nose } = faceOf(look);
  body.egg(face, [0.95, 0, -2.1], [3.4, jaw, deep]);
  const round = Math.sqrt(nose / 0.62);
  body.egg(
    { ...face, melt: 0.15, paint: blended(look.skin, 0xf07a68, 0.32) },
    [5, 0, -1.75],
    [1.35, 1.12 * round, round],
  );
  for (const side of SIDES)
    body.egg({ ...face, melt: 0.3 }, [-0.1, side * 4.5, -0.7], [1.05, 0.75, 1.5]);
  const sway = walking ? Math.cos(phase) : 0;
  drawHair(body, look, head, sway);
  drawWhiskers(body, look, head);
  drawHat(body, look, head, sway);

  if (look.scarf !== undefined) {
    const knit: Finish = { blend: Blend.Scarf, melt: 0.8, paint: look.scarf };
    body.ring(knit, on(0.2, 0, 20.9), 2.35, 1.15, -0.18);
    body.limb(knit, on(2.7, 1.1, 20.2), on(3.3, 1.7, 16.8), 0.95, 1.05);
  } else {
    // A collar, open at the front.
    for (const side of SIDES)
      body.limb(
        { blend: Blend.Scarf, melt: 0.3, paint: look.shirt },
        on(-1.2, side * 2.1, 20.7),
        on(2.6, side * 0.95, 19.5),
        0.75,
        0.6,
      );
  }
  if (look.bow !== undefined)
    for (const side of SIDES)
      body.limb(
        { blend: Blend.Extra, melt: 0.2, paint: look.bow },
        on(3.2, side * 0.2, 19.6),
        on(3.1, side * 1.5, 19.6),
        0.35,
        0.85,
      );
  if (look.satchel !== undefined) {
    const flap = look.satchel;
    const [cf, cr, cu] = on(0.4, 4.5, 10.6);
    body.shape(
      {
        blend: Blend.Extra,
        paint: (f, _r, u) =>
          u > cu ? (Math.abs(f - cf) < 0.5 && u < cu + 0.7 ? GOLD : flap) : darker(flap, 0.12),
      },
      [cf, cr, cu],
      4.2,
      (f, r, u) => {
        const [x, y, z] = [Math.abs(f - cf) - 2.4, Math.abs(r - cr) - 0.7, Math.abs(u - cu) - 1.8];
        return length(Math.max(0, x), Math.max(0, y), Math.max(0, z)) - 0.5;
      },
    );
  }
  return body;
}

/** What is painted on the clothes themselves: openings, buttons, belts, aprons and straps. */
function clothPaint(look: Look, middling: (u: number) => number, wide: number): Paint {
  const { color, trim, shirt, wears, apron } = look;
  return (f, r0, u0) => {
    const [r, u] = [r0 / wide, middling(u0)];
    const x = Math.abs(r);
    const front = f > 0;
    if (look.satchel !== undefined && u > 11) {
      // The strap goes from one shoulder to the other hip, before and behind.
      if (Math.abs(r - 4.4 + (u - 11.5) * 0.9) < 0.55) return look.satchel;
    }
    if (apron !== undefined && front) {
      const bib = u > 13.4 && u < 18 && x < 2.3;
      const lap = u <= 13.4 && u > look.hem + 1.6 && x < 3.6;
      if (bib || lap) {
        const edge = bib ? x > 1.9 || u > 17.5 : x > 3.2 || u < look.hem + 2.1;
        const pocket = u > 8.4 && u < 11 && x < 1.9 && (u > 10.5 || x > 1.5 || u < 8.9);
        return edge || pocket ? darker(apron, 0.13) : apron;
      }
      if (u > 17.5 && Math.abs(x - 1.9) < 0.4) return apron;
    }
    if (Math.abs(u - 13.1) < 0.55 && wears === "gown")
      return front && x < 0.75 && apron === undefined ? lighter(trim, 0.3) : (apron ?? trim);
    if (wears === "gown") {
      if (u < look.hem + 0.9) return trim;
      if (look.starry && star(f, r, u)) return trim;
      return u > 13.1 && front && x < 1.5 - (20 - u) * 0.33 ? shirt : color;
    }
    // Coats and waistcoats open on a shirt, and do up below it.
    if (front) {
      const open = (u - (wears === "coat" ? 16.4 : 15.2)) * 0.62;
      if (x < open) return shirt;
      if (x < open + 0.6) return trim;
      if (x < 0.22) return darker(color, 0.16);
      if (Math.abs(r + 0.75) < 0.36 && Math.abs(((u + 0.3) % 2.1) - 1.05) < 0.36 && u < 16.2)
        return trim;
    }
    return u < look.hem + 0.6 ? trim : color;
  };
}

/** A few small stars, strewn over a gown. */
function star(f: number, r: number, u: number): boolean {
  const round = Math.atan2(r, f) * 4;
  const [col, row] = [Math.floor(round / 3.2), Math.floor(u / 3.2)];
  if (hash(col, row, 0, 95) > 0.5) return false;
  const across = round - (col + 0.3 + hash(col, row, 1, 95) * 0.4) * 3.2;
  const up = u - (row + 0.3 + hash(col, row, 2, 95) * 0.4) * 3.2;
  return Math.abs(across) + Math.abs(up) < 0.62;
}

function drawSkirt(
  body: Figure,
  look: Look,
  {
    hips,
    stride,
    sitting,
    cloth,
  }: { hips: number; stride: number; sitting: boolean; cloth: Paint },
): void {
  const { tall, wide, wears } = look;
  const gown = wears === "gown";
  if (sitting) {
    // Over the lap, and down to the shins.
    if (!gown) return;
    const lap: Finish = { blend: Blend.Skirt, melt: 1.6, paint: look.color };
    for (const side of SIDES) {
      body.limb(
        lap,
        [0, side * 1.6 * wide, hips],
        [4.9 * tall, side * 1.9 * wide, hips - 0.6],
        2.5,
      );
      const hem: Vec = [5.2 * tall, side * 2.1 * wide, hips - 3 * tall];
      body.limb(lap, [4.9 * tall, side * 1.9 * wide, hips - 0.6], hem, 2.4, 2.3);
    }
    return;
  }
  const top = hips + 3 * tall;
  const bottom = Math.max(1, hips + (look.hem - 10.4) * tall * LEGS);
  const from = (gown ? 2.8 : 3.1) * wide;
  const to = look.flare * wide;
  const reach = Math.hypot((top - bottom) / 2, to + 1.6);
  const finish: Finish = { blend: gown ? Blend.Skirt : Blend.Body, melt: 1.2, paint: cloth };
  body.shape(finish, [0, 0, (top + bottom) / 2], reach, (f, r, u) => {
    const t = Math.max(0, Math.min(1, (top - u) / (top - bottom)));
    // Longer from front to back when the legs are apart.
    const long = 1 + Math.abs(stride) * (gown ? 0.4 : 0.24) * t;
    const [x, y] = [(f - stride * 0.25 * t) / long, r];
    const fold = gown ? 0.36 * t * Math.cos(Math.atan2(y, x) * 9 + stride * 0.8) : 0;
    const wideHere = from + (to - from) * (gown ? t ** 0.75 : t) + fold;
    const side = (length(x, y * 0.95) - wideHere) * 0.82;
    return Math.max(side, bottom - u, u - top) - 0.15;
  });
}

function drawArms(
  body: Figure,
  look: Look,
  {
    on,
    phase,
    walking,
    sitting,
  }: {
    on: (f: number, r: number, u: number) => Vec;
    phase: number;
    walking: boolean;
    sitting: boolean;
  },
): void {
  const { tall, wide } = look;
  const loose = look.wears === "gown" && look.apron === undefined && look.starry;
  for (const [i, side] of SIDES.entries()) {
    const at = phase + (side > 0 ? 0 : Math.PI);
    // Against the leg on the same side.
    const swing = walking ? -Math.sin(at) * 0.45 : sitting ? 0.45 : 0.04;
    const holds = look.book !== undefined && side < 0;
    const fold = holds ? 1.75 : walking ? 0.4 + Math.max(0, swing) * 0.6 : sitting ? 0.9 : 0.28;
    const upper = holds ? 0.05 : swing;
    const shoulder = on(-0.1, side * 3.5, 18.9);
    const elbow: Vec = [
      shoulder[0] + Math.sin(upper) * 4.4 * tall,
      shoulder[1] + side * 0.95,
      shoulder[2] - Math.cos(upper) * 4.4 * tall,
    ];
    const wrist: Vec = [
      elbow[0] + Math.sin(upper + fold) * 3.7 * tall,
      elbow[1] + side * (holds ? -1.6 : 0.1),
      elbow[2] - Math.cos(upper + fold) * 3.7 * tall,
    ];
    const reach = (k: number): Vec =>
      [0, 1, 2].map((n) => {
        const [a, b] = [elbow[n] ?? 0, wrist[n] ?? 0];
        return b + (b - a) * k;
      }) as unknown as Vec;
    const paint: Paint = (f, r, u) => {
      const near = length(f - wrist[0], r - wrist[1], u - wrist[2]);
      const cuff = look.wears === "waistcoat" ? darker(look.sleeve, 0.08) : look.trim;
      return near < (loose ? 1.75 : 1.35) ? cuff : look.sleeve;
    };
    const sleeve: Finish = { blend: Blend.LeftArm + i, melt: 0.7, paint };
    body.limb(sleeve, shoulder, elbow, 1.45 * wide, 1.25);
    body.limb(sleeve, elbow, wrist, 1.25, loose ? 1.65 : 1.1);
    const hand: Finish = {
      ...{ blend: Blend.LeftHand + i, melt: 0.5 },
      ...{ paint: look.skin, skin: true },
    };
    body.limb(hand, reach(0.15), reach(loose ? 0.62 : 0.5), 1, 1.02);
    const thumb = reach(0.32);
    body.limb(hand, reach(0.15), [thumb[0] + 0.75, thumb[1] - side * 0.5, thumb[2]], 0.5, 0.42);
    if (look.stick !== undefined && side > 0) {
      const wood: Finish = { blend: Blend.Extra, melt: 0.2, paint: look.stick };
      const [f, r] = [wrist[0] + 1.1, wrist[1] + 0.5];
      body.limb(wood, [f + 0.5, r, 0.5], [f, r, wrist[2] + 1.6], 0.42, 0.5);
      body.limb(wood, [f, r, wrist[2] + 1.6], [f - 1.5, r, wrist[2] + 2], 0.55);
    }
    if (holds) {
      const cover = look.book ?? 0;
      const [cf, cr, cu] = [wrist[0] + 0.9, wrist[1] + 0.9, wrist[2] + 1.6];
      body.shape(
        {
          blend: Blend.Extra,
          paint: (f, r, u) => {
            if (Math.abs(f - cf) < 0.45 && Math.abs(r - cr) > 0) return f > cf ? 0xfdf8ec : CREAM;
            const emblem = Math.abs(r - cr) + Math.abs(u - cu) < 0.9;
            return emblem ? GOLD : cover;
          },
        },
        [cf, cr, cu],
        4.2,
        (f, r, u) => {
          const [x, y, z] = [
            Math.abs(f - cf) - 0.65,
            Math.abs(r - cr) - 1.9,
            Math.abs(u - cu) - 2.4,
          ];
          return length(Math.max(0, x), Math.max(0, y), Math.max(0, z)) - 0.2;
        },
      );
    }
  }
}
