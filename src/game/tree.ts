// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * What there is to find out about spirits and light, as a tree that grows upwards.
 *
 * The left of it is cards, for telling a spirit what to do; the right of it is things
 * that work by light, for deciding when; and near the top they need each other. It is
 * paid for out of the garden, in amounts that a spirit is soon a great help with.
 */

import type { Crop } from "../spells/spellbook";
import { CHARMS, type CharmName } from "../world/charms";
import type { CardName } from "../world/spirits";

/** Something to find out: a thing to put down, or a card. */
export type Bud = CharmName | Exclude<CardName, "pick" | "home">;

export interface Branch {
  after: readonly Bud[];
  costs: Partial<Record<Crop, number>>;
  /** Where it is on the picture. */
  x: number;
  y: number;
}

export const TREE_SIZE = { width: 360, height: 540 } as const;

export const TREE: Record<Bud, Branch> = {
  // The first one comes with its first two cards, for waking it.
  spirit: { after: [], costs: {}, x: 180, y: 494 },
  sow: { after: ["spirit"], costs: { carrot: 4 }, x: 90, y: 402 },
  bloom: { after: ["spirit"], costs: { carrot: 3 }, x: 270, y: 402 },
  grow: { after: ["sow"], costs: { cabbage: 5 }, x: 42, y: 308 },
  repeat: { after: ["sow"], costs: { carrot: 6 }, x: 134, y: 308 },
  touch: { after: ["bloom"], costs: { pumpkin: 3 }, x: 226, y: 308 },
  mirror: { after: ["bloom"], costs: { cabbage: 3 }, x: 318, y: 308 },
  if: { after: ["grow", "repeat"], costs: { carrot: 5, cabbage: 5 }, x: 42, y: 214 },
  wait: { after: ["repeat", "touch"], costs: { pumpkin: 5 }, x: 134, y: 214 },
  moonbud: { after: ["touch"], costs: { pumpkin: 6 }, x: 226, y: 214 },
  prism: { after: ["mirror"], costs: { cabbage: 6 }, x: 318, y: 214 },
  flip: { after: ["if", "wait"], costs: { carrot: 8, pumpkin: 4 }, x: 88, y: 122 },
  crystal: { after: ["moonbud", "prism"], costs: { cabbage: 8, pumpkin: 4 }, x: 272, y: 122 },
  skylily: { after: ["flip", "crystal"], costs: { carrot: 12, cabbage: 12 }, x: 180, y: 50 },
};
export const BUDS = Object.keys(TREE) as Bud[];

export const costsOf = (bud: Bud): [Crop, number][] =>
  Object.entries(TREE[bud].costs) as [Crop, number][];

/** Not known yet, and nothing in the way of it but its price. */
export const isOpen = (bud: Bud, known: ReadonlySet<Bud>): boolean =>
  known.size > 0 && !known.has(bud) && TREE[bud].after.every((before) => known.has(before));

export const canPay = (bud: Bud, basket: ReadonlyMap<string, number>): boolean =>
  costsOf(bud).every(([crop, count]) => (basket.get(crop) ?? 0) >= count);

export const isThing = (bud: Bud): bud is CharmName => (CHARMS as readonly string[]).includes(bud);
