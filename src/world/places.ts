// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The places on the map, and who is found there. */

import type { Words } from "../lang";
import type { Spell } from "../spells/spellbook";
import type { BuildingName } from "./buildings";
import { FOLK } from "./folk";
import type { Point } from "./iso";
import { TREE } from "./regions";

export type PlaceName = keyof Words["places"];

export interface Place {
  id: PlaceName;
  /** Where somebody arriving is set down. */
  x: number;
  y: number;
}

export const PLACES: readonly Place[] = [
  { id: "village", x: 23.5, y: 30.5 },
  { id: "hilltop", x: 14.5, y: 13.5 },
  { id: "orchard", x: 36.5, y: 14.5 },
  { id: "sundial", x: 13.5, y: 32.5 },
  { id: "square", x: 43.5, y: 40.5 },
  { id: "stones", x: 57.5, y: 12.5 },
  { id: "grove", x: 26.5, y: 84.5 },
  { id: "port", x: 58.5, y: 103.5 },
  { id: "city", x: 103.5, y: 93.5 },
  { id: "foot", x: 91.5, y: 64.5 },
  { id: "observatory", x: 103.5, y: 30.5 },
];

export interface Person {
  id: string;
  /** A proper noun, so the same in every language. */
  name: string;
  x: number;
  y: number;
  /** How far from there they stroll, in tiles. */
  wander: number;
  /** The spell that is theirs to give. */
  teaches?: Spell;
  /** Work to be done before it is given. All the others give theirs at once, and then a use for it. */
  asks?: "brambles";
  /** The building they are to be found in, if it is one: where they are is then in its room. */
  inside?: BuildingName;
  /** Has nothing to give, and is not talked to. */
  silent?: boolean;
}

/** Tomo's carrots, in a bed on the quay: ripe, for the first who can share them out. */
export const BED: readonly Point[] = [55, 56, 57].flatMap((x) => [103, 104].map((y) => ({ x, y })));

export const PEOPLE: readonly Person[] = [
  // Bruno begins across the square, and comes over to say hello.
  { id: "bruno", name: "Bruno", x: 20.5, y: 31.5, wander: 3 },
  { id: "lena", name: "Lena", x: 21.5, y: 30.5, wander: 1 },
  { id: "mira", name: "Mira", x: 30.5, y: 31.5, wander: 1.5 },
  // Behind the counter of her shop, and stays there.
  { id: "vera", name: "Vera", x: 9.5, y: 7.5, wander: 0, inside: "shop" },
  // Before the tower.
  { id: "anton", name: "Anton", x: 44.5, y: 35.5, wander: 1, teaches: "portal" },
  // On his pier, by his carrots.
  {
    id: "tomo",
    name: "Tomo",
    x: 57.5,
    y: 107.5,
    wander: 1,
    teaches: "share",
  },
  // Under the city's clock.
  {
    id: "emil",
    name: "Emil",
    x: 106.5,
    y: 92.5,
    wander: 1,
    teaches: "clock",
  },
  // At the top of the mountain, from where everywhere can be seen.
  { id: "nora", name: "Nora", x: 104.5, y: 29.5, wander: 1 },
  // Not a person, and never moves; but it has a face, and it is asking.
  { id: "great-tree", name: "", ...TREE, wander: 0, teaches: "times", asks: "brambles" },
  // The rest have nothing to give, so there is no talking to them; they turn to look.
  ...FOLK.map(({ id, trade, x, y }) => ({
    ...{ id, name: "", x, y, silent: true, wander: trade === "guard" ? 1 : 2 },
  })),
];
