// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The hand everything is drawn by: that of a French humour comic. A dark line
 * round each thing, three flat tones and no more, and strong clean colours.
 * Both renderers keep to it, so a house and whoever lives in it belong together.
 */

/** Nearly black, and a little violet. */
export const INK = 0x261e2c;
const LINE = [(INK >> 16) & 255, (INK >> 8) & 255, INK & 255] as const;

/** How dark the line is round a thing, and where one part of it stands before another. */
export const AROUND = 0.85;
export const WITHIN = 0.6;

/** How brightly something is lit, 0 to 1, as one of three tones. */
export const toneOf = (light: number): number => (light > 0.72 ? 1 : light > 0.5 ? 0.72 : 0.42);

/** One channel of a pixel, 0 red to 2 blue, with this much of the line over it. */
export const inked = (value: number, channel: number, much: number): number =>
  value + ((LINE[channel] ?? 0) - value) * much;

const clamped = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** A colour made stronger, or for `much` under 1, weaker. */
export function vivid(
  r: number,
  g: number,
  b: number,
  much: number,
): readonly [number, number, number] {
  const grey = r * 0.3 + g * 0.55 + b * 0.15;
  const stronger = (v: number) => clamped(grey + (v - grey) * much);
  return [stronger(r), stronger(g), stronger(b)];
}
