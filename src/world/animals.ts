// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The animals, and where each is at home. */

import type { Point } from "./iso";
import type { Ground } from "./walker";
import type { World } from "./world";

/** A kind, and which of its coats: the name of its pictures. */
export const ANIMAL_KINDS = [
  "cat.ginger",
  "cat.grey",
  "cat.patched",
  "dog.brown",
  "dog.golden",
  "dog.spotted",
  "rabbit.brown",
  "rabbit.white",
  "sheep.white",
  "sheep.dark",
  "lamb",
  "cow.patched",
  "cow.brown",
  "pig",
  "goat.white",
  "goat.brown",
  "deer",
  "fawn",
  "fox",
  "hen.white",
  "hen.brown",
  "cock",
  "chick",
  "duck.green",
  "duck.white",
  "gull",
] as const;
export type AnimalKind = (typeof ANIMAL_KINDS)[number];

export interface Animal extends Point {
  id: string;
  kind: AnimalKind;
  /** How far from home it goes, in tiles, and how fast, in tiles a second. */
  wander: number;
  speed: number;
}

/** How each sort goes about: how far, how fast, and how many steps it takes to a tile. */
const WAYS: Record<string, readonly [number, number, number]> = {
  cat: [4, 1.5, 9],
  dog: [5, 1.9, 7],
  rabbit: [3, 1.5, 9],
  sheep: [2.5, 0.7, 11],
  lamb: [3, 1.2, 9],
  cow: [3, 0.6, 9],
  pig: [2.5, 0.8, 11],
  goat: [3, 1, 7],
  deer: [5, 1.5, 5],
  fawn: [5, 1.6, 7],
  fox: [6, 1.7, 7],
  hen: [2, 0.8, 14],
  cock: [2.5, 0.9, 10],
  chick: [2, 0.9, 14],
  duck: [2.5, 0.6, 8],
  gull: [3, 0.9, 10],
};

const sort = (kind: AnimalKind): string => kind.split(".")[0] ?? "";
export const swims = (kind: AnimalKind): boolean => sort(kind) === "duck";
export const pacesOf = (kind: AnimalKind): number => WAYS[sort(kind)]?.[2] ?? 6;
/** What a shadow under it is called. */
export const shadowOf = (kind: AnimalKind): string =>
  /cow|deer/.test(kind)
    ? "shadow.big"
    : /hen|chick|gull|cat|rabbit/.test(kind)
      ? "shadow.small"
      : "person.shadow";

const HOMES: readonly (readonly [AnimalKind, number, number])[] = [
  // Round the village.
  ["cat.ginger", 26.5, 30.5],
  ["dog.brown", 23.5, 33.5],
  ["hen.white", 29.5, 34.5],
  ["hen.brown", 28.5, 33.5],
  ["cock", 30.5, 33.5],
  ["chick", 29.5, 33.5],
  ["chick", 30.5, 34.5],
  ["cat.grey", 39.5, 41.5],
  ["dog.spotted", 47.5, 45.5],
  // The meadow east of it, and the pasture beyond.
  ["sheep.white", 52.5, 44.5],
  ["sheep.white", 54.5, 47.5],
  ["sheep.dark", 50.5, 47.5],
  ["lamb", 53.5, 45.5],
  ["pig", 41.5, 47.5],
  ["pig", 37.5, 54.5],
  ["cow.patched", 72.5, 50.5],
  ["cow.brown", 75.5, 54.5],
  ["cow.patched", 74.5, 57.5],
  // The woods.
  ["rabbit.brown", 32.5, 11.5],
  ["rabbit.white", 34.5, 15.5],
  ["rabbit.brown", 28.5, 62.5],
  ["deer", 30.5, 78.5],
  ["fawn", 30.5, 79.5],
  ["deer", 15.5, 84.5],
  ["fox", 32.5, 90.5],
  ["rabbit.white", 27.5, 87.5],
  // The mountain.
  ["goat.white", 92.5, 51.5],
  ["goat.brown", 93.5, 50.5],
  ["goat.white", 104.5, 33.5],
  // The port, where there is fish.
  ["cat.patched", 48.5, 103.5],
  ["cat.ginger", 63.5, 102.5],
  ["gull", 52.5, 105.5],
  ["gull", 57.5, 107.5],
  ["gull", 65.5, 107.5],
  ["gull", 60.5, 104.5],
  ["dog.golden", 59.5, 98.5],
  // The city.
  ["dog.golden", 99.5, 95.5],
  ["cat.grey", 96.5, 86.5],
  ["cat.patched", 109.5, 96.5],
  ["dog.brown", 110.5, 92.5],
  ["hen.white", 118.5, 87.5],
  ["hen.brown", 117.5, 87.5],
  // On the water.
  ["duck.green", 34.5, 18.5],
  ["duck.white", 35.5, 19.5],
  ["duck.green", 55.5, 57.5],
  ["duck.white", 55.5, 58.5],
  ["duck.green", 54.5, 59.5],
  ["duck.white", 36.5, 95.5],
  ["duck.green", 35.5, 94.5],
];

export const ANIMALS: readonly Animal[] = HOMES.map(([kind, x, y], i) => {
  const [wander, speed] = WAYS[sort(kind)] ?? [2, 1];
  return { id: `animal.${i}`, kind, x, y, wander, speed };
});

/** How high water is, in levels: a little below the land about it. */
export const AFLOAT = 11 / 16;

/** The island as a duck has it: only the water, and well off its edge, for the beach runs down into it. */
export function waterOf(world: World): Ground {
  const wet = (x: number, y: number) => world.tile(Math.floor(x), Math.floor(y)).kind === "water";
  const inside = (col: number, row: number) =>
    col >= 0 && row >= 0 && col < world.size && row < world.size;
  const clear = (x: number, y: number) =>
    inside(x, y) &&
    [-0.75, 0.75].every((d) => wet(x + d, y) && wet(x, y + d)) &&
    [-0.45, 0.45].every((d) => wet(x + d, y + d) && wet(x + d, y - d));
  return {
    size: world.size,
    heightAt: (x, y) => (wet(x, y) ? AFLOAT : null),
    canStep: (_from, to) => clear(to.x, to.y),
    isOpen: (col, row) => clear(col + 0.5, row + 0.5),
  };
}
