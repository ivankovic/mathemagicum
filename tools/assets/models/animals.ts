// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The animals. Two plans do for nearly all of them, one with four legs and one
 * with wings; what makes a cat not a fox is its ears, its tail and how long it
 * is in the back. Rabbits hop, so they are made by themselves.
 */

import type { AnimalKind } from "../../../src/world/animals";
import { Figure, type Finish, Frame, type Paint, type Vec, mix } from "../figure";
import { INK } from "../ink";
import { length, noise } from "../noise";
import type { Color } from "../voxel";

/** Standing, with its head down to the ground, or a step out of eight. */
export type AnimalPose = "idle" | "eat" | { step: number };

const SIDES = [-1, 1] as const;
const DARK = 0x4a3c44;
const PINK = 0xf0a8a6;

enum Blend {
  Body = 1,
  Head = 2,
  Ears = 3,
  Nose = 4,
  Tail = 5,
  Horn = 6,
  Wing = 7,
  Leg = 8,
}

const rosy = (color: Color): Color => {
  const part = (at: number) => Math.round(mix((color >> at) & 255, (PINK >> at) & 255, 0.55)) << at;
  return part(16) | part(8) | part(0);
};

/** Eyes on the sides of a face, each with a glint, and a blush under them. */
function facePaint(base: Paint, [ef, er, eu]: Vec, size: number, blush = false): Paint {
  return (f, r, u) => {
    const [x, y] = [f - ef, u - eu];
    if (Math.abs(r) > er) {
      // White round a pupil that looks where it is going; the smallest have only the pupil.
      if (size > 0.4 && length(x - size * 0.35, y) < size * 0.68) return INK;
      if (length(x, y * 0.8) < size * (size > 0.4 ? 1.35 : 1)) return size > 0.4 ? 0xfffdf6 : INK;
      if (blush && length(x - 0.3, y + size * 2) < size * 0.9)
        return rosy(typeof base === "function" ? base(f, r, u) : base);
    }
    return typeof base === "function" ? base(f, r, u) : base;
  };
}

interface Beast {
  /** From hip to shoulder, and from the ground to the belly. */
  long: number;
  high: number;
  /** How thick it is at the back and at the front. */
  rump: number;
  chest: number;
  wide: number;
  leg: number;
  /** From the shoulders to the middle of the head: forward and up. */
  neck: readonly [number, number];
  neckThick: number;
  head: Vec;
  /** How far the muzzle comes out, how thick it is, and its colour. */
  muzzle: readonly [number, number];
  muzzleColor?: Color;
  nose: Color;
  coat: Paint;
  face?: Color;
  legs: Color;
  feet: Color;
  ears: "pricked" | "flopped" | "sideways";
  earSize: number;
  earColor: Color;
  tail: "up" | "wag" | "puff" | "brush" | "curl" | "tuft";
  tailColor: Color;
  eye: number;
  stride: number;
  wool?: boolean;
  horns?: "short" | "back" | "antlers";
  beard?: boolean;
  collar?: Color;
}

function beast(b: Beast, pose: AnimalPose): Figure {
  const body = new Figure();
  const walking = typeof pose === "object";
  const phase = walking ? (pose.step / 8) * Math.PI * 2 : 0;
  const bob = walking ? Math.abs(Math.sin(phase)) * b.leg * 0.35 : 0;
  const back = b.long / 2;
  const mid = b.high + Math.min(b.rump, b.chest) * 0.8 + bob;

  for (const [i, [f, side, lag]] of (
    [
      [back - b.chest * 0.25, 1, 0],
      [-back, -1, 0],
      [back - b.chest * 0.25, -1, Math.PI],
      [-back, 1, Math.PI],
    ] as const
  ).entries()) {
    const at = phase + lag;
    const swing = walking ? Math.sin(at) * b.stride : 0;
    const lift = walking ? Math.max(0, Math.cos(at)) * b.stride * 0.45 : 0;
    const r = side * b.wide * 0.55;
    const leg: Finish = { blend: Blend.Leg + i * 2, melt: 0.4, paint: b.legs };
    const foot: Vec = [f + swing, r, b.leg * 0.8 + lift];
    const knee: Vec = [
      f + swing * 0.45 + (f < 0 ? -0.1 : 0.12) * b.high,
      r,
      mid * 0.52 + lift * 0.5,
    ];
    body.limb(leg, [f, r * 0.9, mid], knee, b.leg * 1.5, b.leg);
    body.limb(leg, knee, foot, b.leg, b.leg * 0.85);
    body.limb(
      { blend: Blend.Leg + 20 + i, melt: 0, paint: b.feet },
      foot,
      [foot[0] + b.leg * 0.5, r, foot[2]],
      b.leg * 1.02,
    );
  }

  const hide: Finish = { blend: Blend.Body, melt: b.rump * 0.7, paint: b.coat };
  const flat = b.wide / Math.max(b.rump, b.chest);
  body.egg(hide, [-back * 0.75, 0, mid], [b.rump * 1.15, b.rump * flat, b.rump]);
  body.egg(hide, [0, 0, mid - 0.1], [back * 1.15, b.wide * 0.96, (b.rump + b.chest) * 0.48]);
  body.egg(hide, [back * 0.75, 0, mid + 0.2], [b.chest * 1.1, b.chest * flat, b.chest]);
  if (b.wool) {
    const fleece: Finish = { ...hide, melt: 0.9 };
    for (let i = 0; i < 46; i++) {
      // Curls, evenly over it.
      const z = 1 - ((i + 0.5) / 46) * 1.7;
      const [round, out] = [i * 2.4, Math.sqrt(Math.max(0, 1 - z * z))];
      const at: Vec = [
        Math.cos(round) * out * (back + b.rump * 0.75),
        Math.sin(round) * out * b.wide,
        mid + z * b.rump,
      ];
      body.egg(fleece, at, [1.25, 1.25, 1.15]);
    }
  }

  // Down to the grass, or up and looking about.
  const eating = pose === "eat";
  const [nf, nu] = eating
    ? [b.neck[0] * 1.15 + b.head[0] * 0.5, -mid + b.head[2] + 0.4 + b.muzzle[1] * 0.4]
    : [b.neck[0], b.neck[1] + (walking ? Math.sin(phase * 2) * 0.25 : 0)];
  const shoulder: Vec = [back * 0.85, 0, mid + b.chest * 0.25];
  const at: Vec = [shoulder[0] + nf, 0, mid + nu];
  body.limb({ ...hide, melt: b.neckThick }, shoulder, at, b.neckThick * 1.25, b.neckThick);
  const head = new Frame(at, eating ? -0.75 : 0.12);
  const skull: Finish = {
    ...{ blend: Blend.Head, melt: b.head[2] * 0.5, frame: head },
    paint: facePaint(
      b.face ?? b.coat,
      [b.head[0] * 0.6, b.head[1] * 0.3, b.head[2] * 0.2],
      b.eye,
      true,
    ),
  };
  body.egg(skull, [0, 0, 0], b.head);
  const [out, thick] = b.muzzle;
  const tip = b.head[0] * 0.7 + out;
  const snout: Finish = b.muzzleColor === undefined ? skull : { ...skull, paint: b.muzzleColor };
  body.limb(
    snout,
    [b.head[0] * 0.5, 0, -b.head[2] * 0.3],
    [tip, 0, -b.head[2] * 0.42],
    thick * 1.15,
    thick,
  );
  body.egg(
    { blend: Blend.Nose, paint: b.nose, frame: head },
    [tip + thick * 0.75, 0, -b.head[2] * 0.42 + thick * 0.35],
    [thick * 0.42, thick * 0.6, thick * 0.42],
  );

  const ear: Finish = { blend: Blend.Ears, melt: 0.3, paint: b.earColor, frame: head };
  const e = b.earSize;
  for (const side of SIDES) {
    const root: Vec = [-b.head[0] * 0.2, side * b.head[1] * 0.62, b.head[2] * 0.72];
    if (b.ears === "pricked") {
      body.limb(ear, root, [root[0], root[1] + side * e * 0.22, root[2] + e], e * 0.42, 0.18);
      body.limb(
        { ...ear, blend: Blend.Ears + 30, paint: PINK },
        [root[0] + e * 0.25, root[1], root[2] + e * 0.12],
        [root[0] + e * 0.18, root[1] + side * e * 0.2, root[2] + e * 0.62],
        e * 0.24,
        0.12,
      );
    } else if (b.ears === "flopped")
      body.limb(
        ear,
        root,
        [root[0] + e * 0.1, root[1] + side * e * 0.55, root[2] - e],
        e * 0.32,
        e * 0.42,
      );
    else
      body.limb(
        ear,
        root,
        [root[0] - e * 0.2, root[1] + side * e, root[2] + e * 0.1],
        e * 0.34,
        e * 0.18,
      );
    const horn: Finish = { blend: Blend.Horn, melt: 0.2, paint: 0xe9dcc0, frame: head };
    const [hr, hu] = [side * b.head[1] * 0.36, b.head[2] * 0.85];
    if (b.horns === "short")
      body.limb(horn, [0, hr, hu], [0.6, hr + side * 1.5, hu + 1.8], 0.6, 0.22);
    else if (b.horns === "back") {
      body.limb(horn, [0, hr, hu], [-1, hr + side * 0.3, hu + 2.4], 0.6, 0.45);
      body.limb(horn, [-1, hr + side * 0.3, hu + 2.4], [-3, hr + side * 0.7, hu + 2.6], 0.45, 0.15);
    } else if (b.horns === "antlers") {
      const beam: Finish = { ...horn, paint: 0xc9a682 };
      const fork: Vec = [-0.8, hr + side * 2, hu + 3.4];
      body.limb(beam, [-0.3, hr, hu], fork, 0.5, 0.4);
      body.limb(beam, fork, [-0.2, hr + side * 2.6, hu + 6.4], 0.4, 0.2);
      body.limb(beam, fork, [1.4, hr + side * 2.4, hu + 4.8], 0.36, 0.18);
      body.limb(beam, [-0.5, hr + side, hu + 1.7], [1.3, hr + side * 1.3, hu + 2.9], 0.34, 0.18);
    }
  }
  if (b.beard)
    body.limb(
      { blend: Blend.Nose, paint: 0xf6f0e4, frame: head },
      [tip * 0.7, 0, -b.head[2] * 0.8],
      [tip * 0.6, 0, -b.head[2] * 1.9],
      0.6,
      0.2,
    );
  if (b.collar !== undefined)
    body.ring(
      { blend: Blend.Horn, paint: b.collar },
      [shoulder[0] + nf * 0.5, 0, shoulder[2] + (at[2] - shoulder[2]) * 0.55],
      b.neckThick * 1.05,
      0.45,
      -0.5,
    );

  const wag = walking ? Math.sin(phase) : 0.5;
  const root: Vec = [-back * 0.75 - b.rump, 0, mid + b.rump * 0.35];
  const tail: Finish = { blend: Blend.Tail, melt: 0.5, paint: b.tailColor };
  const t = b.rump;
  if (b.tail === "up") {
    const bend: Vec = [root[0] - t * 0.9, wag * 0.5, root[2] + t * 1.2];
    body.limb(tail, root, bend, t * 0.32, t * 0.3);
    body.limb(tail, bend, [bend[0] + t * 0.3, wag * 1.2, bend[2] + t * 1.5], t * 0.3, t * 0.24);
  } else if (b.tail === "wag")
    body.limb(
      tail,
      root,
      [root[0] - t * 1.1, wag * t * 0.7, root[2] + t * 1.1],
      t * 0.36,
      t * 0.16,
    );
  else if (b.tail === "puff") body.egg(tail, root, [t * 0.42, t * 0.4, t * 0.42]);
  else if (b.tail === "brush") {
    const bend: Vec = [root[0] - t * 1.3, wag * t * 0.4, root[2] - t * 0.2];
    body.limb(tail, root, bend, t * 0.4, t * 0.72);
    body.limb(
      { ...tail, paint: 0xfbf4e8 },
      bend,
      [bend[0] - t * 1.2, wag * t * 0.8, bend[2] + t * 0.3],
      t * 0.66,
      t * 0.2,
    );
  } else if (b.tail === "curl")
    body.shape(tail, [root[0] - 0.7, 0, root[2] + 0.4], 1.8, (f, r, u) => {
      const [x, z] = [f - root[0] + 0.7, u - root[2] - 0.4];
      return length(length(x, z) - 0.95, r - Math.atan2(z, x) * 0.25) - 0.36;
    });
  else {
    const end: Vec = [root[0] - 0.8, wag * 0.8, root[2] - t * 1.6];
    body.limb(tail, root, end, 0.42, 0.34);
    body.egg({ ...tail, paint: DARK }, end, [0.7, 0.7, 1.1]);
  }
  return body;
}

// ------------------------------------------------------------------ coats

/** Splodges of one colour on another, in the same places from every side. */
const patches =
  (base: Color, patch: Color, size: number, share: number, seed: number): Paint =>
  (f, r, u) =>
    noise(f + 60, r + 60, u + 60, size, seed) > 1 - share ? patch : base;
const striped =
  (base: Color, stripe: Color, belly: Color): Paint =>
  (f, r, u) => {
    if (u < 2.6 && Math.abs(r) < 1) return belly;
    return Math.sin(f * 2.6 + Math.abs(r) * 0.6) > 0.55 && u > 3 ? stripe : base;
  };

const CAT = {
  ...{
    long: 5.6,
    high: 2.5,
    rump: 1.75,
    chest: 1.6,
    wide: 1.5,
    leg: 0.62,
    neck: [2, 2.3] as const,
  },
  ...{
    neckThick: 1.1,
    head: [1.95, 2.15, 1.85] as Vec,
    muzzle: [0.1, 0.72] as const,
    nose: 0xe58f8f,
  },
  ...({ ears: "pricked", earSize: 1.75, tail: "up", eye: 0.5, stride: 1.3 } as const),
};
const DOG = {
  ...{ long: 8, high: 4, rump: 2.3, chest: 2.6, wide: 2.1, leg: 0.85, neck: [2.4, 3.6] as const },
  ...{ neckThick: 1.6, head: [2.5, 2.45, 2.3] as Vec, muzzle: [1.5, 1.15] as const, nose: DARK },
  ...({ ears: "flopped", earSize: 2.5, tail: "wag", eye: 0.52, stride: 2 } as const),
};
const SHEEP = {
  ...{ long: 7.6, high: 3.6, rump: 3.5, chest: 3.3, wide: 3.2, leg: 0.8, neck: [3.2, 2] as const },
  ...{ neckThick: 1.6, head: [2.4, 1.85, 2.05] as Vec, muzzle: [0.7, 1.1] as const },
  ...({
    ears: "sideways",
    earSize: 2.1,
    tail: "puff",
    eye: 0.48,
    stride: 1.5,
    wool: true,
  } as const),
};
const COW = {
  ...{ long: 13, high: 6.4, rump: 4.6, chest: 4.7, wide: 4, leg: 1.25, neck: [4.4, 3] as const },
  ...{
    neckThick: 2.6,
    head: [3.4, 2.9, 3] as Vec,
    muzzle: [1.7, 2] as const,
    muzzleColor: 0xf5c6bc,
  },
  ...({ nose: 0xe39c96, feet: 0x8d7d7a, ears: "sideways", earSize: 2.6 } as const),
  ...({ tail: "tuft", eye: 0.62, stride: 2.6, horns: "short" } as const),
};
const GOAT = {
  ...{ long: 7.4, high: 4.6, rump: 2.5, chest: 2.6, wide: 2.2, leg: 0.8, neck: [2.4, 4] as const },
  ...{ neckThick: 1.4, head: [2.4, 1.75, 2] as Vec, muzzle: [1.1, 1] as const, nose: 0xc98f8a },
  ...({ feet: 0x7d6f72, ears: "sideways", earSize: 1.9, tail: "puff", eye: 0.46 } as const),
  ...({ stride: 1.8, horns: "back", beard: true } as const),
};
const fawnCoat =
  (back: Color, spots: boolean): Paint =>
  (f, r, u) => {
    if (u < 6.8 && Math.abs(r) < 1.4) return 0xfbeedd;
    if (spots && u > 7.4 && Math.sin(f * 2.4) * Math.sin(u * 2.4 + r * 2) > 0.72) return 0xfdf3e4;
    return back;
  };
const DEER = {
  ...{ long: 9, high: 7.4, rump: 2.8, chest: 2.9, wide: 2.4, leg: 0.8, neck: [3, 6.2] as const },
  ...{ neckThick: 1.5, head: [2.6, 1.95, 2.1] as Vec, muzzle: [1.5, 1] as const, nose: DARK },
  ...({
    feet: 0x7d6158,
    ears: "sideways",
    earSize: 2.6,
    tail: "puff",
    eye: 0.56,
    stride: 2.6,
  } as const),
};

const BEASTS: Partial<Record<AnimalKind, Beast>> = {
  "cat.ginger": {
    ...CAT,
    ...{ coat: striped(0xf2b27c, 0xe0935c, 0xfdf0dd), muzzleColor: 0xfdf0dd, legs: 0xf2b27c },
    ...{ feet: 0xfdf0dd, earColor: 0xf2b27c, tailColor: 0xe9a26c, face: 0xf2b27c },
  },
  "cat.grey": {
    ...CAT,
    ...{ coat: striped(0xb4b6c4, 0x9698aa, 0xf0f0f4), muzzleColor: 0xf0f0f4, legs: 0xb4b6c4 },
    ...{
      feet: 0xf0f0f4,
      earColor: 0xa6a8b8,
      tailColor: 0xa6a8b8,
      face: 0xb4b6c4,
      collar: 0xf09a9a,
    },
  },
  "cat.patched": {
    ...CAT,
    ...{ coat: patches(0xfaf3ea, 0x6a5f6c, 2.6, 0.48, 3), legs: 0xfaf3ea, feet: 0xfaf3ea },
    ...{ earColor: 0x6a5f6c, tailColor: 0x6a5f6c, collar: 0x8fb7d8 },
  },
  "dog.brown": {
    ...DOG,
    ...{ coat: patches(0xc99871, 0xfaf0e2, 5, 0.42, 5), face: 0xc99871, muzzleColor: 0xfaf0e2 },
    ...{
      legs: 0xfaf0e2,
      feet: 0xfaf0e2,
      earColor: 0xa67855,
      tailColor: 0xc99871,
      collar: 0xec8f8a,
    },
  },
  "dog.golden": {
    ...DOG,
    ...{ coat: 0xf0cf98, legs: 0xf0cf98, feet: 0xf7e2ba, earColor: 0xddb277, tailColor: 0xf5dcae },
    ...{ muzzleColor: 0xf7e2ba, collar: 0x86b6c8 },
  },
  "dog.spotted": {
    ...{ ...DOG, head: [2.3, 2.3, 2.2] as Vec, high: 4.4 },
    ...{ coat: patches(0xfbf7f0, 0x5f5664, 1.7, 0.3, 9), face: 0xfbf7f0, legs: 0xfbf7f0 },
    ...{ feet: 0xfbf7f0, earColor: 0x5f5664, tailColor: 0xfbf7f0, collar: 0xf3cf7c },
  },
  "sheep.white": {
    ...SHEEP,
    ...{ coat: 0xfaf5ea, face: 0xe9d5c2, legs: 0xcdb8a8, feet: 0x8d7d7a, earColor: 0xe9d5c2 },
    ...{ tailColor: 0xfaf5ea, nose: 0xc98f8a },
  },
  "sheep.dark": {
    ...SHEEP,
    ...{ coat: 0x8d808c, face: 0x655a68, legs: 0x655a68, feet: 0x4a4150, earColor: 0x655a68 },
    ...{ tailColor: 0x8d808c, nose: 0x4a4150 },
  },
  lamb: {
    ...{ ...SHEEP, long: 4.6, high: 2.7, rump: 2.1, chest: 2, wide: 1.9, leg: 0.6 },
    ...{ neck: [2, 2] as const, neckThick: 1, head: [1.8, 1.55, 1.7] as Vec, stride: 1.2 },
    ...{ muzzle: [0.4, 0.8] as const, earSize: 1.6, eye: 0.44, coat: 0xfffaf0, face: 0xf6dfce },
    ...{ legs: 0xecd6c6, feet: 0xa08d88, earColor: 0xf6dfce, tailColor: 0xfffaf0, nose: 0xe39c96 },
  },
  "cow.patched": {
    ...COW,
    ...{ coat: patches(0xfbf6ee, 0x6f6470, 5.5, 0.46, 12), face: 0xfbf6ee, legs: 0xfbf6ee },
    ...{ earColor: 0x6f6470, tailColor: 0xfbf6ee },
  },
  "cow.brown": {
    ...COW,
    ...{ coat: patches(0xcf9a74, 0xfaeedd, 6, 0.3, 14), face: 0xcf9a74, legs: 0xcf9a74 },
    ...{ earColor: 0xb98260, tailColor: 0xcf9a74, collar: 0xf3cf7c },
  },
  pig: {
    ...{
      long: 7.6,
      high: 2.7,
      rump: 3.3,
      chest: 3.1,
      wide: 3,
      leg: 0.95,
      neck: [3.1, 0.9] as const,
    },
    ...{ neckThick: 2.2, head: [2.6, 2.4, 2.4] as Vec, muzzle: [0.9, 1.25] as const },
    ...{ muzzleColor: 0xf2a9ab, nose: 0xd98a92, coat: 0xf8c6c4, legs: 0xf4bab9, feet: 0xb98a8c },
    ...{ ears: "flopped", earSize: 1.5, earColor: 0xf0aeb0, tail: "curl", tailColor: 0xf0aeb0 },
    ...{ eye: 0.44, stride: 1.4 },
  },
  "goat.white": {
    ...GOAT,
    ...{ coat: 0xf9f4ea, legs: 0xf0e8da, earColor: 0xe9d9c6, tailColor: 0xf9f4ea },
  },
  "goat.brown": {
    ...GOAT,
    ...{ coat: patches(0xc9a485, 0xf6ead8, 4, 0.36, 17), face: 0xc9a485, legs: 0xa98468 },
    ...{ earColor: 0xa98468, tailColor: 0xf6ead8 },
  },
  deer: {
    ...DEER,
    ...{ coat: fawnCoat(0xd6a880, false), face: 0xd6a880, muzzleColor: 0xf6e4cf, legs: 0xc4946c },
    ...{ earColor: 0xe3bb95, tailColor: 0xfdf6ea, horns: "antlers" },
  },
  fawn: {
    ...{ ...DEER, long: 5.6, high: 5, rump: 1.9, chest: 1.9, wide: 1.7, leg: 0.6, stride: 1.8 },
    ...{ neck: [2, 3.8] as const, neckThick: 1.05, head: [2, 1.7, 1.8] as Vec, earSize: 2.2 },
    ...{ muzzle: [0.8, 0.75] as const, coat: fawnCoat(0xe2b78e, true), face: 0xe2b78e },
    ...{ muzzleColor: 0xf9ead8, legs: 0xd3a67e, earColor: 0xecc8a4, tailColor: 0xfdf6ea },
  },
  fox: {
    ...{
      long: 6.8,
      high: 3.2,
      rump: 1.9,
      chest: 1.9,
      wide: 1.65,
      leg: 0.68,
      neck: [2.2, 2.6] as const,
    },
    ...{ neckThick: 1.3, head: [2.2, 2.2, 1.9] as Vec, muzzle: [1.5, 0.75] as const, nose: DARK },
    ...{ coat: 0xefa06c, muzzleColor: 0xfdf2e2, legs: 0x7d5f5c, feet: 0x6b5152, ears: "pricked" },
    ...{
      earSize: 2.1,
      earColor: 0xe08d58,
      tail: "brush",
      tailColor: 0xefa06c,
      eye: 0.48,
      stride: 1.8,
    },
  },
};

// ------------------------------------------------------------------ birds

interface Bird {
  /** Half its length, width and height, and how far its legs lift it. */
  body: Vec;
  legs: number;
  neck: readonly [number, number];
  neckThick: number;
  head: number;
  beak: readonly [number, number];
  beakColor: Color;
  legColor: Color;
  coat: Color;
  wing: Color;
  tipped?: Color;
  headColor?: Color;
  ringed?: Color;
  comb?: number;
  tail: "fan" | "plume" | "flat";
  tailColor: Color;
  afloat?: boolean;
}

function bird(b: Bird, pose: AnimalPose): Figure {
  const body = new Figure();
  const walking = typeof pose === "object";
  const phase = walking ? (pose.step / 8) * Math.PI * 2 : 0;
  const [long, wide, tall] = b.body;
  const rock = walking ? Math.sin(phase * 2) * 0.18 : 0;
  const mid = b.afloat ? tall * 0.45 + rock : b.legs + tall * 0.85 + Math.abs(rock);
  if (!b.afloat)
    for (const [i, side] of SIDES.entries()) {
      const at = phase + (side > 0 ? 0 : Math.PI);
      const swing = walking ? Math.sin(at) * b.legs * 0.6 : 0;
      const lift = walking ? Math.max(0, Math.cos(at)) * b.legs * 0.35 : 0;
      const leg: Finish = { blend: Blend.Leg + i, melt: 0.2, paint: b.legColor };
      body.limb(leg, [0, side * wide * 0.4, mid], [swing, side * wide * 0.45, 0.4 + lift], 0.36);
      body.limb(
        leg,
        [swing, side * wide * 0.45, 0.4 + lift],
        [swing + 1.1, side * wide * 0.5, 0.35 + lift],
        0.38,
      );
    }
  const down: Finish = { blend: Blend.Body, melt: 1, paint: b.coat };
  body.egg(down, [0, 0, mid], b.body);
  const tail: Finish = { blend: Blend.Tail, melt: 0.6, paint: b.tailColor };
  const end = -long * 0.8;
  if (b.tail === "fan")
    for (const r of [-0.7, 0, 0.7])
      body.limb(
        tail,
        [end, r * 0.6, mid + tall * 0.3],
        [end - 1.5, r * 1.3, mid + tall * 1.25],
        0.8,
        0.5,
      );
  else if (b.tail === "plume")
    for (const [i, r] of [-0.6, 0, 0.6].entries()) {
      const top: Vec = [end - 1.6, r, mid + tall * 1.7 - (i % 2) * -0.4];
      body.limb(tail, [end, r * 0.5, mid + tall * 0.3], top, 0.75, 0.6);
      body.limb(tail, top, [end - 3.4, r * 1.6, mid + tall * 0.8], 0.6, 0.25);
    }
  else
    body.limb(
      tail,
      [end, 0, mid + tall * 0.15],
      [end - long * 0.55, 0, mid + tall * 0.4],
      0.9,
      0.4,
    );
  for (const side of SIDES) {
    const wing: Finish = {
      ...{ blend: Blend.Wing, melt: 0.2 },
      paint: (f) => (b.tipped !== undefined && f < -long * 0.45 ? b.tipped : b.wing),
    };
    const flap = walking ? Math.max(0, Math.sin(phase * 2)) * 0.15 : 0;
    body.egg(
      wing,
      [-long * 0.18, side * (wide * 0.86 + flap), mid + tall * 0.14],
      [long * 0.74, 0.62, tall * 0.62],
    );
  }
  const eating = pose === "eat";
  const [nf, nu] = eating
    ? b.afloat
      ? [b.neck[0] + 1.2, 0.5]
      : [b.neck[0] + 1.4, -mid + b.head + 0.9]
    : [b.neck[0] + (walking ? Math.sin(phase * 2) * 0.35 : 0), b.neck[1]];
  const at: Vec = [long * 0.55 + nf, 0, mid + nu];
  const headColor = b.headColor ?? b.coat;
  body.limb(
    {
      ...{ blend: Blend.Body, melt: 0.9 },
      paint: (_f, _r, u) => {
        const up = (u - mid) / (at[2] - mid || 1);
        if (b.ringed !== undefined && up > 0.45 && up < 0.62) return b.ringed;
        return up > 0.55 ? headColor : b.coat;
      },
    },
    [long * 0.5, 0, mid + tall * 0.25],
    at,
    b.neckThick * 1.35,
    b.neckThick,
  );
  const head = new Frame(at, eating ? -0.8 : 0.05);
  const h = b.head;
  body.egg(
    {
      ...{ blend: Blend.Head, melt: 0.3, frame: head },
      paint: facePaint(headColor, [h * 0.35, h * 0.4, h * 0.2], Math.max(0.36, h * 0.27)),
    },
    [0, 0, 0],
    [h * 1.05, h * 0.95, h],
  );
  const beak: Finish = { blend: Blend.Nose, paint: b.beakColor, frame: head };
  body.limb(
    beak,
    [h * 0.7, 0, -h * 0.15],
    [h * 0.7 + b.beak[0], 0, -h * 0.28],
    b.beak[1],
    b.beak[1] * 0.5,
  );
  if (b.comb) {
    const red: Finish = { blend: Blend.Horn, melt: 0.2, paint: 0xec7f7a, frame: head };
    for (const [f, up] of [
      [0.6, 0.9],
      [-0.1, 1.15],
      [-0.8, 0.95],
    ] as const)
      body.egg(red, [f * h, 0, up * h], [0.5 * b.comb, 0.34, 0.6 * b.comb]);
    body.egg(red, [h * 0.8, 0, -h * 0.95], [0.4, 0.4, 0.65 * b.comb]);
  }
  return body;
}

const HEN = {
  ...{ body: [2.9, 2.2, 2.2] as Vec, legs: 1.6, neck: [0.7, 2.9] as const, neckThick: 1.05 },
  ...{ head: 1.35, beak: [0.8, 0.45] as const, beakColor: 0xf2b45c, legColor: 0xeeb264 },
  ...({ comb: 0.9, tail: "fan" } as const),
};
const DUCK = {
  ...{ body: [3.7, 2.4, 2.1] as Vec, legs: 1, neck: [0.8, 3.2] as const, neckThick: 0.95 },
  ...({ head: 1.5, beak: [1.3, 0.62] as const, beakColor: 0xf4b65f, legColor: 0xf0a45c } as const),
  ...({ tail: "flat", afloat: true } as const),
};
const BIRDS: Partial<Record<AnimalKind, Bird>> = {
  "hen.white": { ...HEN, coat: 0xfdf8ee, wing: 0xf1e8da, tailColor: 0xf6eee0 },
  "hen.brown": { ...HEN, coat: 0xd9a47c, wing: 0xc48c65, tailColor: 0xb57d5a, headColor: 0xe2b48d },
  cock: {
    ...{ ...HEN, body: [3.2, 2.3, 2.5] as Vec, legs: 2.1, neck: [0.9, 3.8] as const, comb: 1.35 },
    ...{ coat: 0xe0935f, wing: 0xb96f55, tail: "plume", tailColor: 0x5f8f8c, headColor: 0xf2c27a },
  },
  chick: {
    ...{ ...HEN, body: [1.45, 1.3, 1.3] as Vec, legs: 0.7, neck: [0.2, 1.5] as const, comb: 0 },
    ...{ neckThick: 0.7, head: 1.1, beak: [0.5, 0.32] as const, coat: 0xfbe08c, wing: 0xf3d071 },
    ...{ tail: "flat", tailColor: 0xf3d071 },
  },
  "duck.green": {
    ...DUCK,
    ...{ coat: 0xcdbfb2, wing: 0xb3a49b, tipped: 0x7f94bc, headColor: 0x6fa88c, ringed: 0xfbf6ec },
    ...{ tailColor: 0x8d8388 },
  },
  "duck.white": { ...DUCK, coat: 0xfefaf2, wing: 0xf0eadf, tailColor: 0xfefaf2 },
  gull: {
    ...{ body: [3.3, 1.8, 1.7] as Vec, legs: 1.7, neck: [0.8, 2.2] as const, neckThick: 0.95 },
    ...{ head: 1.3, beak: [1.2, 0.4] as const, beakColor: 0xf3bf5f, legColor: 0xf0b06c },
    ...{ coat: 0xfdfbf6, wing: 0xb6c0d0, tipped: 0x6a6b7c, tail: "flat", tailColor: 0xf3f1ee },
  },
};

// ------------------------------------------------------------------ rabbits

function rabbit(color: Color, belly: Color, pose: AnimalPose): Figure {
  const body = new Figure();
  const walking = typeof pose === "object";
  // Off the ground for half of it, and on it for the rest.
  const phase = walking ? (pose.step / 8) * Math.PI * 2 : 0;
  const up = walking ? Math.max(0, Math.sin(phase)) * 2.2 : 0;
  const reach = walking ? Math.max(0, Math.sin(phase)) * 1.1 : 0;
  const fur: Finish = {
    blend: Blend.Body,
    melt: 0.9,
    paint: (f, _r, u) => (u < up + 1.1 && f > -1 ? belly : color),
  };
  body.egg(fur, [-1.3 - reach * 0.4, 0, up + 2.2], [2.2, 1.9, 2.1]);
  body.egg(fur, [1.2 + reach * 0.3, 0, up + 2], [1.7, 1.45, 1.6]);
  body.egg(
    { blend: Blend.Tail, paint: 0xfffaf2 },
    [-3.5 - reach * 0.4, 0, up + 2.3],
    [0.95, 0.95, 0.95],
  );
  for (const [i, side] of SIDES.entries()) {
    const leg: Finish = { blend: Blend.Leg + i, melt: 0.5, paint: color };
    body.egg(leg, [-1.3 - reach, side * 1.5, up + 1.5], [1.35, 0.8, 1.4]);
    body.limb(
      leg,
      [-1.7 - reach * 1.6, side * 1.55, up * 0.75 + 0.55],
      [0.1 - reach, side * 1.6, up + 0.5],
      0.55,
    );
    body.limb(
      { ...leg, blend: Blend.Leg + 4 + i, paint: belly },
      [1.5 + reach, side * 0.75, up + 1.4],
      [2 + reach * 1.8, side * 0.8, up * 0.8 + 0.5],
      0.55,
      0.5,
    );
  }
  const eating = pose === "eat";
  const at: Vec = eating ? [2.9, 0, 2.2] : [2.5 + reach * 0.4, 0, up + 4.1];
  const head = new Frame(at, eating ? -0.4 : 0.08);
  const face: Finish = {
    ...{ blend: Blend.Head, melt: 0.6, frame: head },
    paint: facePaint(color, [0.75, 0.6, 0.25], 0.46, true),
  };
  body.egg(face, [0, 0, 0], [1.85, 1.6, 1.6]);
  body.egg({ ...face, paint: belly }, [1.45, 0, -0.5], [0.75, 0.85, 0.65]);
  body.egg({ blend: Blend.Nose, paint: PINK, frame: head }, [2.15, 0, -0.2], [0.28, 0.36, 0.26]);
  for (const side of SIDES) {
    const back = 0.7 + reach * 0.9;
    const ear: Finish = { blend: Blend.Ears, melt: 0.1, paint: color, frame: head };
    body.limb(ear, [-0.5, side * 0.7, 1.2], [-0.5 - back, side * 1.15, 4.6], 0.62, 0.42);
    body.limb(
      { ...ear, blend: Blend.Horn, paint: PINK },
      [-0.08, side * 0.75, 1.7],
      [-0.2 - back, side * 1.15, 4.1],
      0.34,
      0.2,
    );
  }
  return body;
}

/** The small ones are drawn larger than life, for a finger has to find them. */
const LARGER: Record<string, number> = {
  ...{ cat: 1.3, dog: 1.1, rabbit: 1.35, lamb: 1.15, pig: 1.1, fox: 1.15, fawn: 1.1 },
  ...{ hen: 1.35, cock: 1.35, chick: 1.5, duck: 1.4, gull: 1.35 },
};
export const sizeOf = (kind: AnimalKind): number => LARGER[kind.split(".")[0] ?? ""] ?? 1;

export function animal(kind: AnimalKind, pose: AnimalPose): Figure {
  if (kind === "rabbit.brown") return rabbit(0xc9a283, 0xf3e2cc, pose);
  if (kind === "rabbit.white") return rabbit(0xfbf6ee, 0xffffff, pose);
  const [fourLegged, winged] = [BEASTS[kind], BIRDS[kind]];
  if (fourLegged) return beast(fourLegged, pose);
  if (winged) return bird(winged, pose);
  throw new Error(`nobody has drawn a ${kind}`);
}
