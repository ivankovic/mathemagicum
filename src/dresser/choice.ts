// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** What the mage can look like: whatever is chosen before the game begins. */

import type { Look } from "../../tools/assets/models/people";

export interface Choice {
  skin: number;
  eyes: number;
  marks: "plain" | "freckles" | "glasses" | "both";
  style: Look["style"];
  hair: number;
  hat: NonNullable<Look["hat"]> | "none";
  hatColor: number;
  wears: Look["wears"];
  color: number;
}

const CREAM = 0xfaf1e0;
const GOLD = 0xf3d58c;

/** The first of each is how the mage is drawn in the atlas. */
export const OPTIONS: { [K in keyof Choice]: readonly Choice[K][] } = {
  skin: [0xf9d5bb, 0xf3c6a2, 0xe2ae88, 0xc98f6c, 0xa87654, 0x83583f, 0x65432f],
  eyes: [0x5b9a86, 0x6b87a8, 0x5b4238, 0x7a5a48, 0x8a7a4e, 0x8a78b0],
  marks: ["freckles", "plain", "glasses", "both"],
  style: [
    ...(["bob", "short", "swept", "curls", "afro", "long"] as const),
    ...(["braids", "pigtails", "tail", "bun", "bald"] as const),
  ],
  hair: [0xc27e59, 0x4e4146, 0x6b5148, 0xe0b878, 0xd9764e, 0xe59ab8, 0x86a8d8],
  hat: ["wizard", "none", "beret", "beanie", "straw", "kerchief", "cap", "top"],
  hatColor: [0xb3a0e4, 0x8fb2e0, 0x8fc9a4, 0xf4dd9d, 0xf0ab84, 0xec9a9f, 0x8b86a3],
  wears: ["gown", "coat", "waistcoat"],
  color: [0xb9a8e8, 0x93b8e2, 0x9accaa, 0xf3dc9a, 0xf0ab84, 0xeeb0c4, 0x9a94b4],
};

const first = <K extends keyof Choice>(key: K): Choice[K] => OPTIONS[key][0] as Choice[K];
const each = (pick: <K extends keyof Choice>(key: K) => Choice[K]): Choice => ({
  ...{ skin: pick("skin"), eyes: pick("eyes"), marks: pick("marks"), style: pick("style") },
  ...{ hair: pick("hair"), hat: pick("hat"), hatColor: pick("hatColor") },
  ...{ wears: pick("wears"), color: pick("color") },
});

export const USUAL: Choice = each(first);

/** Somebody, by a throw of the dice. */
export const anybody = (rng: () => number): Choice =>
  each((key) => OPTIONS[key][Math.floor(rng() * OPTIONS[key].length)] ?? first(key));

const paler = (color: number): number => {
  const part = (at: number) => {
    const old = (color >> at) & 255;
    return Math.round(old + (255 - old) * 0.2) << at;
  };
  return part(16) | part(8) | part(0);
};

export function lookOf(choice: Choice): Look {
  const { skin, eyes, marks, style, hair, hat, hatColor, wears, color } = choice;
  const gown = wears === "gown";
  const look: Look = {
    ...{ skin, eyes, hair, style, tall: 0.84, wide: 1, wears, color, shirt: CREAM },
    // Whatever ties the hair is as gold as what goes round the hat.
    ...{ trim: gown ? GOLD : CREAM, band: GOLD, starry: gown || hat === "wizard" },
    ...{ hem: gown ? 4.6 : 8.4, flare: gown ? 5.2 : 4 },
    ...{
      sleeve: wears === "waistcoat" ? CREAM : color === first("color") ? 0xc6b7ee : paler(color),
    },
    ...{ legs: 0x8d7fae, shoes: 0xa87a62, scarf: 0xf4a79b },
    face: { eye: 1.08, nose: 0.5, freckles: marks === "freckles" || marks === "both" },
  };
  if (hat !== "none") Object.assign(look, { hat, hatColor });
  if (marks === "glasses" || marks === "both") look.glasses = 0x7a5f9c;
  return look;
}
