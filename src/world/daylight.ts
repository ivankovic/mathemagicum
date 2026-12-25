// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The light through the day. The art is drawn as it looks at noon; this is
 * what every colour is multiplied by at other hours: some light from all of
 * the sky, and more from the sun or the moon on whatever is turned to it.
 */

export type Rgb = readonly [number, number, number];

export interface Daylight {
  /** What falls on everything. */
  sky: Rgb;
  /** What the sun or the moon adds to a surface facing it, and the way to it. */
  key: Rgb;
  towards: Rgb;
  /** How brightly the lamps burn, 0 by day and 1 at night. */
  lamps: number;
  /** How dark shadows are, 0 to 1. */
  shadow: number;
}

/** Always from the viewer's left, for that is how the shadows are drawn. */
const LOW: Rgb = [-0.25, 0.86, 0.45];
const HIGH: Rgb = [-0.21, 0.52, 0.83];

const NOON: Daylight = { sky: [1, 1, 1], key: [0, 0, 0], towards: HIGH, lamps: 0, shadow: 0.3 };
const DAWN: Daylight = {
  ...{ sky: [0.7, 0.66, 0.86], key: [0.42, 0.3, 0.12], towards: LOW, lamps: 0.3, shadow: 0.24 },
};
const GOLDEN: Daylight = {
  ...{ sky: [0.86, 0.76, 0.78], key: [0.3, 0.2, 0.02], towards: LOW, lamps: 0, shadow: 0.34 },
};
const DUSK: Daylight = {
  ...{ sky: [0.6, 0.53, 0.7], key: [0.5, 0.3, 0.02], towards: LOW, lamps: 0.75, shadow: 0.3 },
};
const NIGHT: Daylight = {
  ...{ sky: [0.27, 0.32, 0.6], key: [0.13, 0.17, 0.27], towards: HIGH, lamps: 1, shadow: 0.24 },
};

const KEYS: readonly (readonly [number, Daylight])[] = [
  [0, NIGHT],
  [5, NIGHT],
  [6.5, DAWN],
  [8.5, NOON],
  [16, NOON],
  [18, GOLDEN],
  [19.5, DUSK],
  [21, NIGHT],
  [24, NIGHT],
];

const within = (v: number) => Math.max(0, Math.min(1, v));
const oclock = (hour: number) => ((hour % 24) + 24) % 24;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

export function daylightAt(hour: number): Daylight {
  const h = oclock(hour);
  const next = KEYS.findIndex(([at]) => at > h);
  const [a, from] = KEYS[next - 1] ?? [0, NIGHT];
  const [b, to] = KEYS[next] ?? [24, NIGHT];
  const t = (h - a) / (b - a);
  return {
    sky: blend(from.sky, to.sky, t),
    key: blend(from.key, to.key, t),
    towards: blend(from.towards, to.towards, t),
    lamps: mix(from.lamps, to.lamps, t),
    shadow: mix(from.shadow, to.shadow, t),
  };
}

/** What comes in at a window: the way to it, and what it adds to whatever it falls on. */
export interface Sunbeam {
  towards: Rgb;
  color: Rgb;
}

/**
 * The windows are at the back of a room, so the sun looks in from behind it,
 * and goes round from the one wall to the other as the day passes.
 */
export function sunbeamAt(hour: number): Sunbeam {
  const h = oclock(hour);
  const day = within(Math.min(h - 6.2, 19 - h));
  // The more towards either end of the day, the lower and the redder.
  const late = within(Math.abs(h - 12.6) / 6.4) ** 2;
  const round = (0.18 + 0.64 * within((h - 6.2) / 12.8)) * (Math.PI / 2);
  if (day > 0)
    return {
      towards: [-Math.cos(round), -Math.sin(round), mix(0.62, 0.42, late)],
      color: [0.36 * day, mix(0.3, 0.17, late) * day, mix(0.14, 0.02, late) * day],
    };
  const dark = within(Math.min(Math.abs(h - 6.2), Math.abs(h - 19)));
  return { towards: [-0.7, -0.7, 0.6], color: [0.06 * dark, 0.1 * dark, 0.2 * dark] };
}

/** In a room: less than outside by day, and dark at night but for what is lit there. */
export function indoorLight(hour: number, fires: number): Rgb {
  const { lamps } = daylightAt(hour);
  const warm = Math.min(1, fires / 2);
  return blend([0.92, 0.9, 0.95], [0.4 + 0.2 * warm, 0.38 + 0.12 * warm, 0.6], lamps);
}

export const isNight = (hour: number): boolean => oclock(hour) < 6 || oclock(hour) >= 20;
