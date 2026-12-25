// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The outside of every home, no two alike: its colours, its windows, and signs
 * of who lives there. In the village that is a front garden, and in the city,
 * where the doors open on the street, a sign over it.
 */

import type { Color, Model } from "../voxel";
import { type Coat, HOUSES, type House, TOWN, dwelling } from "./houses";
import { frontGarden, hangSign, pots } from "./yard";

type Pair = readonly [Color, Color];

const WALLS: readonly { plaster: Pair; walls?: Coat["walls"] }[] = [
  { plaster: [0xf3dfae, 0xe8d09a] },
  { plaster: [0xc08069, 0xb3745e], walls: "brick" },
  { plaster: [0xcfe0dc, 0xbdd1cd] },
  { plaster: [0xf0c9b8, 0xe4b8a5] },
  { plaster: [0xc3bcae, 0xb4ad9f], walls: "stone" },
  { plaster: [0xf2ede0, 0xe6dfcf] },
  { plaster: [0xa9c4d6, 0x9ab7ca], walls: "boards" },
  { plaster: [0xd9d3ea, 0xcac3de] },
  { plaster: [0xd9a86c, 0xcb995d], walls: "brick" },
  { plaster: [0xd3dfb4, 0xc4d2a2] },
  { plaster: [0xf4e3a1, 0xe8d58e], walls: "boards" },
];

const ROOFS: readonly Pick<House, "roof" | "ridge" | "gap">[] = [
  { roof: [0x5b7894, 0x6685a1, 0x7292ad], ridge: 0x48627c, gap: 0x4c6680 },
  { roof: [0xb85544, 0xc4614e, 0xcf6e59], ridge: 0x9a4236, gap: 0x984538 },
  { roof: [0x4f8a6a, 0x5a9875, 0x67a681], ridge: 0x3e7056, gap: 0x427559 },
  { roof: [0x8a5f86, 0x986c93, 0xa67aa0], ridge: 0x704a6d, gap: 0x754f72 },
  { roof: [0xc98440, 0xd4914d, 0xde9e5b], ridge: 0xa8692d, gap: 0xab6d32 },
  { roof: [0x5a5f6e, 0x666b7b, 0x737888], ridge: 0x474b59, gap: 0x4a4f5d },
  { roof: [0x3f8088, 0x4a8e96, 0x579ca3], ridge: 0x31676e, gap: 0x356c73 },
];
const STRAW: readonly Pick<House, "roof" | "ridge" | "gap" | "edge">[] = [
  { roof: [0xc79f52, 0xd4ae60, 0xe0bd70], ridge: 0xa8823f, gap: 0xb08a45, edge: 0xb08a45 },
  { roof: [0xa39472, 0xb0a17e, 0xbdae8b], ridge: 0x85775a, gap: 0x8c7e5f, edge: 0x8c7e5f },
];

const DOORS: readonly Pair[] = [
  [0xb4543f, 0x923f30],
  [0x5b6fa8, 0x47598a],
  [0xe0b04a, 0xbd8f36],
  [0x3f7f77, 0x33665f],
  [0x8a5a8f, 0x704674],
  [0x6f8f4f, 0x58743d],
  [0x85562f, 0x6b4327],
  [0xd97f8f, 0xbd6575],
];

const BEAMS = [0x7a5236, 0x5b4334, 0xd8d0c0, 0x8d6a48, 0x4f6470];
const FRAMES = [0xf8f2e2, 0xf8f2e2, 0x4f7f6b, 0xf8f2e2, 0x6b4a34, 0x4c6a94];
const PANES = [undefined, "arched", "lattice", undefined, "round"] as const;
const TILES = [undefined, "scales", "ribs"] as const;
const BLOOMS: readonly (readonly Color[])[] = [
  [0xf2c14e, 0xe7657a, 0xfbf3ea],
  [0xe7657a, 0xf29bb0, 0xfbf3ea],
  [0x8f7fd0, 0xb3a4e6, 0xfbf3ea],
  [0xe8573f, 0xf08a4b, 0xf2c14e],
];

const of = <T>(from: readonly T[], i: number): T => from[i % from.length] as T;

/** What home number `n` is like. Neighbours have numbers next to each other, so each step shows. */
export function coat(name: string, n: number): House {
  const [kind = "", variety] = name.split(".");
  const base = (kind === "town" ? TOWN : HOUSES)[Number(variety)] as House;
  const straw = base.tiles === "straw";
  const low = base.wall < 60;
  const side = n % 2 ? 1 : -1;
  const doorColor = of(DOORS, n * 3 + 1);
  return {
    ...base,
    ...of(WALLS, n * 4 + 2),
    ...(straw ? of(STRAW, n >> 1) : of(ROOFS, n * 3 + 1)),
    door: doorColor,
    beam: of(BEAMS, n * 2 + (n >> 2)),
    frame: of(FRAMES, n + (n >> 3)),
    panes: of(PANES, n * 2 + 1),
    tiles: straw ? "straw" : of(TILES, n + (n >> 2)),
    chimney: [base.chimney[0] * side, base.chimney[1]],
    stoneChimney: n % 3 === 1,
    braced: n % 3 !== 0,
    square: n % 5 > 2,
    // In the city the sign hangs there.
    hood: !low && kind === "house" && n % 4 === 1,
    // Shutters match the door.
    shutters: n % 3 === 2 ? doorColor[0] : undefined,
    blooms: n % 4 === 3 ? [] : of(BLOOMS, n + (n >> 2)),
    climber:
      n % 4 === 2
        ? { side: -side as 1 | -1, rose: of([0xe7657a, null, 0xfbf3ea], n >> 2) }
        : undefined,
    dormer: low && base.half[0] > 30 ? (n % 4 < 2 ? 14 : -14) * side : undefined,
  };
}

/** Half the ground each stands on, if there is enough of it in front for a garden. */
const PLOTS: Record<string, readonly [number, number]> = {
  "house.0": [48, 48],
  "house.1": [64, 48],
  "house.3": [48, 48],
};

export function home(name: string, n: number): Model {
  const look = coat(name, n);
  const plot = PLOTS[name];
  const city = name.startsWith("town");
  const m = dwelling(look, plot ?? [0, look.half[1] + (city ? 12 : 9)]);
  if (plot) frontGarden(m, look.half[1], plot, n);
  else {
    if (!look.blooms?.length) pots(m, look, n);
    if (city) hangSign(m, look.half[1], n);
  }
  return m;
}
