// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** How each of the townsfolk looks: their trade says what they wear, and their number who they are. */

import type { Trade } from "../../../src/world/folk";
import { chance } from "../../../src/world/furnish";
import type { Color } from "../voxel";
import type { Look } from "./people";

const SKINS = [
  0xfbdac2, 0xc98f6c, 0xf3c6a2, 0x9a6b50, 0xe2ae88, 0xfad3b4, 0x83583f, 0xd6a079, 0xefbf98,
];
const EYES = [0x6b87a8, 0x7a5a48, 0x6a9b6c, 0x5b4238, 0x8a7a4e, 0x7398b8, 0x64493a];
const HAIR = [
  0x6b5148, 0xe0b878, 0x4e4146, 0xc27e59, 0x8f6a50, 0xd98a5e, 0x5d4a44, 0xeacb8c, 0xa06a4e,
  0x7a5a4a,
];
const DARK = [0x4e4146, 0x5d4a44, 0x54403c, 0x6b4a40];
const BROWN = [0x5b4238, 0x64493a, 0x7a5a48];
const OLD = [0xf0ede8, 0xc9c6cf, 0xe0dcd8, 0xb5b0b8];
const CLOTH = [
  0xa7c6e4, 0xeeb9cb, 0xb9c896, 0xf4c99a, 0xc6b2e4, 0x9fd0c4, 0xf2b3a6, 0xf3dc9a, 0x9fb2dc,
  0xd3b8a0, 0xb4d8a8, 0xd9a5c0,
];
const TROUSERS = [0x8f93a8, 0xa98f7c, 0x7f9dba, 0x9a8a9c, 0x8d9c90];
const SHOES = [0xa87a62, 0x8a6856, 0x7d6f80, 0x94705d];
const CREAM = 0xfaf1e0;
const WHITE = 0xfbf8f2;

const LONG_STYLES = ["bun", "long", "braids", "tail", "bob", "afro", "curls", "pigtails"] as const;
const SHORT_STYLES = ["short", "curls", "swept", "afro", "bald", "short", "swept"] as const;
const YOUNG_STYLES = ["pigtails", "short", "bob", "curls", "braids", "afro"] as const;
const OLD_STYLES = ["bun", "ring", "curls", "swept", "bob", "bald"] as const;

const of = <T>(from: readonly T[], i: number): T => from[i % from.length] as T;

/** Somebody. `who` is a number nobody else has. */
export function folk(trade: Trade, who: number): Look {
  const rng = chance(who * 7 + 3);
  const between = (low: number, high: number) => low + (high - low) * rng();
  const any = <T>(from: readonly T[]): T => from[Math.floor(rng() * from.length)] as T;
  const child = trade === "child";
  const old = trade === "elder" || (!child && trade !== "guard" && rng() < 0.16);
  const gown = !["guard", "sailor", "clockmaker"].includes(trade) && (who * 5 + 1) % 9 < 5;

  // Stepped through and not drawn by lot, so that people near each other differ.
  const skin = of(SKINS, who * 2 + (who >> 2));
  const deep = (skin & 255) < 0x60;
  const hair: Color = old ? of(OLD, who) : of(deep ? DARK : HAIR, who * 3 + (who >> 3));
  const style = child
    ? of(YOUNG_STYLES, who)
    : old
      ? of(OLD_STYLES, gown ? (who & 1) * 2 + (who % 3 ? 0 : 4 - (who & 1) * 2) : (who % 3) * 2 + 1)
      : gown
        ? of(LONG_STYLES, who * 3 + (who >> 2))
        : of(SHORT_STYLES, who * 2 + (who >> 2));
  const bearded = !gown && !child && (style === "bald" || rng() < 0.4);
  const color = of(CLOTH, who * 5 + (who >> 2));
  const second = of(CLOTH, who * 5 + (who >> 2) + 4 + (who % 3));
  const look: Look = {
    ...{ skin, eyes: any(deep ? BROWN : EYES), hair, style },
    tall: child ? between(0.68, 0.8) : (old ? 0.95 : 1) * between(0.94, 1.08),
    wide: child ? between(0.88, 0.98) : between(0.9, 1.2),
    wears: gown ? "gown" : rng() < 0.5 ? "coat" : "waistcoat",
    ...{ color, trim: rng() < 0.5 ? CREAM : second, band: second },
    hem: gown ? (child ? 5.4 : between(2.6, 4)) : between(7.8, 9.2),
    flare: gown ? between(5, 5.8) : between(3.6, 4.3),
    ...{ shirt: rng() < 0.6 ? CREAM : second, sleeve: rng() < 0.45 ? CREAM : color },
    ...{ legs: of(TROUSERS, who), shoes: any(SHOES) },
    face: {
      eye: between(0.88, 1.14) * (child ? 1.08 : 1),
      apart: between(1.68, 2.02),
      brow: between(0.16, gown ? 0.24 : 0.34),
      arch: between(0.12, 0.4),
      nose: between(0.42, child ? 0.55 : 0.86),
      jaw: between(2.85, 3.6),
      chin: between(2.5, 3.15),
      mouth: between(0.95, 1.55),
      smile: between(0.28, 0.55),
      freckles: rng() < (child ? 0.5 : 0.22),
      lined: old,
    },
  };
  if (look.wears === "coat") look.sleeve = color;
  if (bearded) {
    look.moustache = true;
    if (rng() < 0.6) look.beard = old && rng() < 0.5 ? "long" : "full";
  }
  if (rng() < (old ? 0.5 : 0.12)) look.glasses = any([0xe9c06a, 0x9a8fb0, 0xd58f86]);
  if (rng() < 0.3) look.scarf = second;
  dress(look, trade, who, second);
  // Tied out of the way under a scarf.
  if (look.hat === "kerchief") look.style = gown || look.wears === "gown" ? "tail" : "short";
  return look;
}

/** What goes with the trade. */
function dress(look: Look, trade: Trade, who: number, second: Color): void {
  const odd = who % 2 === 1;
  const wear = (what: Partial<Look>) => Object.assign(look, what);
  switch (trade) {
    case "cook":
      wear({ apron: WHITE, scarf: undefined, hat: "toque", hatColor: WHITE, band: CREAM });
      break;
    case "reader":
      wear({ book: second, glasses: look.glasses ?? 0xe9c06a });
      break;
    case "gardener":
      wear({ apron: odd ? 0xc9d8a8 : 0xe6cfa4, hat: "straw", hatColor: odd ? 0xf4dd9d : 0xeed6b0 });
      break;
    case "painter":
      wear({ hat: "beret", hatColor: odd ? 0xd98f9a : 0x8fa8d4, scarf: second, apron: CREAM });
      break;
    case "bather":
      // Just out of it: a dressing gown, and a towel round the head.
      wear({
        wears: "gown",
        hem: 3,
        flare: 4.6,
        trim: WHITE,
        sleeve: look.color,
        scarf: undefined,
      });
      wear({ hat: "kerchief", hatColor: odd ? WHITE : second, shirt: look.skin });
      break;
    case "clockmaker":
      wear({ wears: "waistcoat", sleeve: CREAM, shirt: CREAM, bow: second, scarf: undefined });
      wear({ glasses: 0xe9c06a, trim: 0xf3d58c });
      break;
    case "sailor":
      wear({ wears: "coat", color: odd ? 0x8fa8d4 : 0xa9cbe0, sleeve: odd ? 0x8fa8d4 : 0xa9cbe0 });
      wear({ trim: WHITE, shirt: WHITE, scarf: odd ? 0xec9a92 : 0xf3dc9a, hem: 8.6 });
      if (who % 3) wear({ hat: "beanie", hatColor: of([0xec9a92, 0x7f9dba, 0xf3dc9a], who) });
      break;
    case "guard":
      wear({ wears: "coat", color: 0xc9a0b4, sleeve: 0xaab4c8, trim: 0xf3d58c, legs: 0x8b90a8 });
      wear({ hat: "helmet", hatColor: 0xc4ccda, band: 0xf3d58c, scarf: undefined, tall: 1.09 });
      break;
    case "farmer":
      wear({ hat: "straw", hatColor: 0xf0d79a, scarf: second, glasses: undefined });
      break;
    case "elder":
      wear({ stick: 0xa87f5c });
      if (odd) wear({ hat: "cap", hatColor: second });
      break;
    case "child":
      wear({ glasses: undefined });
      if (who % 3 === 0) wear({ hat: "beanie", hatColor: second, band: CREAM });
      break;
    case "parent":
      if (odd) wear({ hat: "kerchief", hatColor: second });
      break;
    default:
      if (who % 3 === 0) wear({ hat: "beret", hatColor: second });
  }
}
