// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The colour of the light through the day, as what every colour is multiplied by. */

type Light = readonly [number, number, number];

const DAY: Light = [1, 1, 1];
const DUSK: Light = [1, 0.76, 0.62];
const NIGHT: Light = [0.42, 0.47, 0.82];

const KEYS: readonly (readonly [number, Light])[] = [
  [0, NIGHT],
  [5, NIGHT],
  [6.5, DUSK],
  [8, DAY],
  [17, DAY],
  [19.5, DUSK],
  [21, NIGHT],
  [24, NIGHT],
];

export function lightAt(hour: number): Light {
  const h = ((hour % 24) + 24) % 24;
  const next = KEYS.findIndex(([at]) => at > h);
  const [a, from] = KEYS[next - 1] ?? [0, NIGHT];
  const [b, to] = KEYS[next] ?? [24, NIGHT];
  const t = (h - a) / (b - a);
  return [0, 1, 2].map(
    (i) => (from[i] ?? 0) + ((to[i] ?? 0) - (from[i] ?? 0)) * t,
  ) as unknown as Light;
}

/** How brightly the lamps burn, 0 by day and 1 at night. */
export const lampsAt = (hour: number): number =>
  Math.max(0, Math.min(1, (1 - lightAt(hour)[1]) / 0.45));

/** Indoors the evening is as bright as whatever has been lit against it. */
export function indoorLight(hour: number, fires: number): Light {
  const dark = lampsAt(hour);
  const warm = Math.min(1, fires / 2);
  const night = [0.44 + 0.48 * warm, 0.42 + 0.36 * warm, 0.66 - 0.04 * warm] as const;
  return night.map((n) => 1 + (n - 1) * dark) as unknown as Light;
}

export const isNight = (hour: number): boolean => ((hour % 24) + 24) % 24 < 6 || hour % 24 >= 20;
