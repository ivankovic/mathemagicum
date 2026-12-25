// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * How hard the sums are.
 *
 * Each spell has a ladder of settings, easiest first. A band, picked by a
 * person from a sample sum, fences off a stretch of every ladder; inside it
 * the game climbs after four clean casts and eases after two stumbles, and
 * never says so. It never leaves the band: that is somebody's judgement about
 * a child, and not the game's to overrule.
 */

import type { Spell } from "./spellbook";

/** What there is a ladder for: every spell, the wall a house is built with, money, and following a program. */
export type Skill = Spell | "bricks" | "coins" | "trace";

/** The top rung of each ladder. */
export const TOP: Record<Skill, number> = {
  bricks: 9,
  coins: 6,
  trace: 4,
  plus: 9,
  minus: 9,
  portal: 4,
  times: 4,
  share: 4,
  clock: 4,
};

/** Fences as shares of a ladder. Neighbours touch, so a near miss is only a nudge. */
export const BANDS = [
  { from: 0, to: 0.23 },
  { from: 0.23, to: 0.65 },
  { from: 0.65, to: 1 },
] as const;

const CLEAN_TO_CLIMB = 4;
const STUMBLES_TO_EASE = 2;

export function fence(spell: Skill, band: number): { from: number; to: number } {
  const { from, to } = BANDS[band] ?? BANDS[0];
  return { from: Math.round(from * TOP[spell]), to: Math.round(to * TOP[spell]) };
}

/** Where one child stands on every ladder. */
export class Ladder {
  private readonly rungs = new Map<Skill, number>();
  private readonly recent = new Map<Skill, boolean[]>();

  constructor(readonly band: number) {}

  rung(spell: Skill): number {
    return this.rungs.get(spell) ?? fence(spell, this.band).from;
  }

  /** Only a finished cast counts: closing the parchment is not a stumble. */
  record(spell: Skill, clean: boolean): void {
    const recent = [...(this.recent.get(spell) ?? []), clean];
    const { from, to } = fence(spell, this.band);
    const last = (count: number, was: boolean) =>
      recent.length >= count && recent.slice(-count).every((c) => c === was);
    const step = last(CLEAN_TO_CLIMB, true) ? 1 : last(STUMBLES_TO_EASE, false) ? -1 : 0;
    this.rungs.set(spell, Math.max(from, Math.min(to, this.rung(spell) + step)));
    this.recent.set(spell, step ? [] : recent.slice(-CLEAN_TO_CLIMB));
  }
}
