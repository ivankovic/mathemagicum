// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The six spells. What each one does in the world mirrors what its mathematics does. */

export const SPELLS = ["plus", "minus", "portal", "times", "share", "clock"] as const;
export type Spell = (typeof SPELLS)[number];

/** Nobody has to be met before a garden can be tended. The rest belong to somebody. */
export const KNOWN_FROM_THE_START: readonly Spell[] = ["plus", "minus"];

export const CROPS = ["carrot", "cabbage", "pumpkin"] as const;
export type Crop = (typeof CROPS)[number];

export type Rng = () => number;
export const between = (rng: Rng, low: number, high: number): number =>
  low + Math.floor(rng() * (high - low + 1));
