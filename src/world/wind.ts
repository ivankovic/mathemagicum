// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The slight wind over the island, and what gives way to it. */

/** How far the top of each leans at the most, in pixels of the art. What is not here stands still. */
const GIVES: readonly (readonly [RegExp, number])[] = [
  [/^great-tree/, 3],
  [/^birch/, 4.5],
  [/^(oak|blossom)/, 3.6],
  [/^pine/, 3],
  [/^(tuft|flowers)/, 2.6],
  // Seeds are still in the ground.
  [/^crop\.\w+\.[12]/, 2],
  [/^bush/, 1.8],
  [/^bramble/, 1.2],
];

export const giveOf = (sprite: string): number =>
  GIVES.find(([name]) => name.test(sprite))?.[1] ?? 0;

/**
 * How far behind the wind something at a place on the picture is, so that a gust is seen to cross
 * the island; and no two that stand together are quite in step.
 */
export function lagAt(x: number, y: number): number {
  const own = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return x * 0.0045 + y * 0.003 + (own - Math.floor(own)) * 0.9;
}
