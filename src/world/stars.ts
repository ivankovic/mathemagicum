// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The night sky, as it really is: every star that is joined to another is where it is
 * over us (J2000), so what is found here can be found again out of the window.
 */

/** A way to look: a unit vector, z to the pole star, x to where the hours are counted from. */
export type Way = readonly [number, number, number];

/** Hours round, degrees up, and magnitude: the brighter, the less. */
export type Star = readonly [hour: number, up: number, magnitude: number];

export interface Constellation {
  name: string;
  stars: Readonly<Record<string, Star>>;
  /** Which are joined, as strokes of a pen. */
  lines: readonly string[];
  /**
   * What people saw in it: outlines, smoothed, in degrees across and up from the middle of its
   * stars. One that starts with a slash is only a line, or an eye.
   */
  figure: readonly string[];
}

const RADIANS = Math.PI / 180;

export function wayTo(hour: number, up: number): Way {
  const [a, b] = [hour * 15 * RADIANS, up * RADIANS];
  return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
}

export const dot3 = (a: Way, b: Way): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The sky seen from inside it, north up: so hours go to the left. */
export class Gaze {
  readonly middle: Way;
  readonly right: Way;
  readonly up: Way;

  constructor(hour: number, up: number) {
    const [a, b] = [hour * 15 * RADIANS, up * RADIANS];
    this.middle = wayTo(hour, up);
    this.right = [Math.sin(a), -Math.cos(a), 0];
    this.up = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)];
  }

  /** Where that is on a flat picture, in degrees from its middle, up being up; null if behind. */
  see(way: Way): readonly [x: number, y: number] | null {
    const near = dot3(way, this.middle);
    if (near < 0.2) return null;
    const scale = 2 / (1 + near) / RADIANS;
    return [dot3(way, this.right) * scale, dot3(way, this.up) * scale];
  }

  /** And back: what is there on the picture. */
  at(x: number, y: number): Way {
    const [a, b] = [x * RADIANS, y * RADIANS];
    const k = 4 / (4 + a * a + b * b);
    const mix = (i: 0 | 1 | 2) =>
      (2 * k - 1) * this.middle[i] + k * (a * this.right[i] + b * this.up[i]);
    return [mix(0), mix(1), mix(2)];
  }
}

export const CONSTELLATIONS: readonly Constellation[] = [
  {
    name: "Great Bear",
    stars: {
      ...{ a: [11.062, 61.75, 1.8], b: [11.031, 56.38, 2.4], c: [11.897, 53.69, 2.4] },
      ...{ d: [12.257, 57.03, 3.3], e: [12.9, 55.96, 1.8], f: [13.399, 54.93, 2.2] },
      ...{ g: [13.792, 49.31, 1.9], h: [9.526, 63.06, 3.7], i: [8.504, 60.72, 3.4] },
      ...{ j: [9.85, 59.04, 3.8], k: [9.548, 51.68, 3.2], l: [8.987, 48.04, 3.1] },
      ...{ m: [11.767, 47.78, 3.7], n: [11.161, 44.5, 3], o: [10.372, 41.5, 3.1] },
      ...{ p: [11.308, 33.09, 3.5] },
    },
    lines: ["dabcd", "defg", "ahijb", "jkl", "cmno", "mp"],
    figure: [
      "-9 5 -15 6 -20 7 -26 3.5 -27 1 -24 .5 -19 3 -14 2.2 -10.5 1 -11 -5 -9 -12 -5 -19 -5 -23 0 -23.5 .5 -21 -1.5 -18 -3 -12.5 0 -12 6 -14.5 9 -14.5 10 -11.5 7 -10.5 2 -8 0 -4 5 -2.5 10 -1 13 -3.5 20 -4.5 24 -3 23 0 17 1.5 14 4.5 16 8 22 9 24 11 22.5 13 19 14.5 17.5 17 15 16.5 14.5 14 10 12.5 4 10 -3 8.5",
      "/19 12.6",
    ],
  },
  {
    name: "Little Bear",
    stars: {
      ...{ a: [2.53, 89.26, 2], b: [17.537, 86.59, 4.3], c: [16.766, 82.04, 4.2] },
      ...{ d: [15.734, 77.79, 4.3], e: [16.292, 75.76, 4.6], f: [15.345, 71.83, 3] },
      ...{ g: [14.845, 74.16, 2.1] },
    },
    lines: ["abcdefgd"],
    figure: [
      ".8 -1.5 -1 2.5 -.5 7 .6 10.8 -.6 11.6 -1.8 9.5 -2.8 6 -3 2 -2 -2 -3.2 -3.5 -6 -3 -7 -4 -6.3 -5.2 -3.2 -5.5 -1.5 -7 -3.5 -8.2 -4.5 -9.3 -3.5 -10.2 -.5 -9.3 .3 -11 0 -13 1.2 -13.8 2.8 -12.8 4.5 -12.3 5.6 -11.6 5.6 -10.4 4.8 -9.6 5.2 -7 4.8 -4.5 3 -2.5",
      "/3 -11.2",
    ],
  },
  {
    name: "Cassiopeia",
    stars: {
      ...{ a: [0.153, 59.15, 2.3], b: [0.675, 56.54, 2.2], c: [0.945, 60.72, 2.2] },
      ...{ d: [1.43, 60.24, 2.7], e: [1.907, 63.67, 3.4] },
    },
    lines: ["abcde"],
    figure: [
      "-6.2 4.8 -5.3 4.3 -3.1 0.8 -1.1 -0.5 -0.6 -0.2 -0.8 1 -0.2 2.1 0.1 3.5 0.4 2.5 1.3 3.2 1.6 2.1 2.5 2.6 1.8 1.3 1.5 0.2 0.5 -0.7 0.9 -1.4 2.9 -2.9 6.1 0.2 7.2 -0 6.9 -1 3.1 -4.6 1.9 -4.5 0.5 -2.9 -0.1 -4.2 0.4 -9.3 -5.9 -6.9 -2.3 -3.4 -1.8 -1.7 -3.6 -0.8 -6.7 4",
    ],
  },
  {
    name: "Orion",
    stars: {
      ...{ a: [5.919, 7.41, 0.5], b: [5.242, -8.2, 0.1], c: [5.419, 6.35, 1.6] },
      ...{ d: [5.533, -0.3, 2.2], e: [5.604, -1.2, 1.7], f: [5.679, -1.94, 1.8] },
      ...{ g: [5.796, -9.67, 2.1], h: [5.585, 9.93, 3.3], i: [4.831, 6.96, 3.2] },
      ...{ j: [4.915, 10.15, 4.6], k: [4.904, 2.44, 3.7], l: [6.04, 9.65, 4.1] },
      ...{ m: [6.199, 14.21, 4.4], n: [5.906, 20.28, 4.4] },
    },
    lines: ["hafgbdch", "def", "ci", "jik", "almn"],
    figure: [
      "-.7 9.3 1 8.5 1.2 6.3 .6 4.8 3.2 3.2 6.5 3.6 9.3 4 9.6 1.5 6 1 2.9 -.5 1.4 -4.5 3.2 -8.5 5.4 -13 6.8 -15 4 -15.2 2.8 -13 .2 -9.5 -2 -10.5 -2.5 -14.5 -3 -16.6 -5.8 -16.5 -5.2 -14 -5 -9 -3.4 -6 -4.8 0 -6.5 1.5 -9 4.5 -11 9 -10.4 10.6 -8.8 10.3 -7.2 6.2 -5 4.4 -2 4.6 -2.6 6.4 -2.4 8.4",
      "-9.2 9 -10.4 10 -7 17 -4.5 17.8 -3.6 15.6",
      "9 7.5 11 5.5 12 2 10.5 -4 9.2 -4 10.2 1.5",
    ],
  },
  {
    name: "Swan",
    stars: {
      ...{ a: [20.69, 45.28, 1.25], b: [20.37, 40.26, 2.2], c: [20.77, 33.97, 2.5] },
      ...{ d: [19.75, 45.13, 2.9], e: [19.512, 27.96, 3.1], f: [19.938, 35.08, 3.9] },
      ...{ g: [21.216, 30.23, 3.2], h: [19.495, 51.73, 3.8], i: [19.285, 53.37, 3.8] },
    },
    lines: ["abfe", "bcg", "bdhi"],
    figure: [
      "-7.6 5.2 -5.2 7 -3.5 3.5 -.5 2.8 2.5 6.5 4.5 12 8 15 9.2 14 8.2 10.5 6.3 4.5 2.5 -.5 1.3 -2.2 4 -5.5 7 -9.3 9.4 -10.6 10.6 -12.6 11.2 -15 8.8 -13.7 6.9 -12.2 4.5 -9 1.2 -5.8 -1.2 -3.6 -4 -7.2 -8 -9.3 -14 -11 -15.6 -10 -14 -8.3 -9.5 -4.8 -5.6 -1.2 -5 1.5",
      "/9.3 -12.4",
    ],
  },
  {
    name: "Harp",
    stars: {
      ...{ a: [18.616, 38.78, 0], b: [18.739, 39.67, 4.4], c: [18.746, 37.61, 4.3] },
      ...{ d: [18.908, 36.9, 4.3], e: [18.982, 32.69, 3.2], f: [18.835, 33.36, 3.5] },
    },
    lines: ["abca", "cdefc"],
    figure: [
      "-2.4 1.2 -1.9 .5 -2.3 -1 -3 -3.2 -2.4 -4.7 -.8 -4.6 .5 -3.8 .9 -2 1.3 0 2.4 1.8 2.9 3 1.9 3.1 .9 1.6 .2 -.6 -.3 -2.4 -1.3 -3 -1.9 -2.4 -1.4 -.6 -1.2 1 -1.7 2",
      "/-1.7 1.1 1.4 1.8",
      "/-1.1 1.2 -1.5 -2.9",
      "/-.4 1.4 -1.1 -3",
      "/.3 1.5 -.7 -2.8",
    ],
  },
  {
    name: "Lion",
    stars: {
      ...{ a: [10.139, 11.97, 1.4], b: [10.122, 16.76, 3.5], c: [10.333, 19.84, 2] },
      ...{ d: [10.278, 23.42, 3.4], e: [9.879, 26.01, 3.9], f: [9.764, 23.77, 3] },
      ...{ g: [11.235, 20.52, 2.6], h: [11.237, 15.43, 3.3], i: [11.818, 14.57, 2.1] },
    },
    lines: ["fedcbahigc", "gh"],
    figure: [
      "-9.5 3 -3 2 2 3.5 3 7 6 9.5 10 9 12.5 7 13.3 5 12 3.5 10 3 9 0 8 -4 8.2 -7 10 -11 12.5 -12.8 9 -13.5 6.5 -11.5 4.6 -8.8 -2 -7 -7 -6.5 -6.5 -10 -4.5 -12.5 -8 -13.2 -10 -11 -12 -6.5 -13.5 -3 -16 -4.5 -19 -5.5 -21.5 -3 -20.5 -1.5 -18.5 -2.2 -15.5 -1.8 -12.5 .5",
      "/11 6.6",
    ],
  },
  {
    name: "Scorpion",
    stars: {
      ...{ a: [16.49, -26.43, 1], b: [16.091, -19.81, 2.6], c: [16.006, -22.62, 2.3] },
      ...{ d: [15.981, -26.11, 2.9], e: [16.353, -25.59, 2.9], f: [16.598, -28.22, 2.8] },
      ...{ g: [16.836, -34.29, 2.3], h: [16.864, -38.05, 3], i: [16.91, -42.36, 3.6] },
      ...{ j: [17.203, -43.24, 3.3], k: [17.622, -43, 1.9], l: [17.793, -40.13, 3] },
      ...{ m: [17.708, -39.03, 2.4], n: [17.56, -37.1, 1.6] },
    },
    lines: ["bcd", "ceafghijklmn"],
    figure: [
      "3.2 8.2 6.5 9.8 8.8 11 9 13.8 10.8 15.8 10.9 13.6 12.6 13.6 12.2 11 12.9 9 12.6 6 11 4.6 11.2 6.6 9.6 6.2 9.8 8.6 7.5 6.6 5 5 3 3 1.5 -1 1 -5 .7 -9 -1.5 -11.2 -5 -12 -9.5 -12 -12.5 -9.8 -13.2 -7 -11.8 -4.8 -9.2 -2.6 -7.6 -1.9 -8.4 -4.3 -9.8 -6.3 -9.6 -8 -7.5 -8.3 -4 -7.9 -2.4 -7 -2 -4 -1.9 -.5 -.5 3 1 6.3",
      "/4.5 5 6.5 2.5 8.5 1.5",
      "/3 3 5 0 7 -1",
      "/1.2 6.8 -1.5 8 -3 6.5",
      "/2.8 8 .5 11 -1.5 10.5",
    ],
  },
  {
    name: "Bull",
    stars: {
      ...{ a: [4.599, 16.51, 0.9], b: [4.478, 15.87, 3.4], c: [4.33, 15.63, 3.6] },
      ...{ d: [4.382, 17.54, 3.8], e: [4.477, 19.18, 3.5], f: [5.438, 28.61, 1.65] },
      ...{ g: [5.627, 21.14, 3], h: [4.011, 12.49, 3.5], i: [3.413, 9.03, 3.6] },
    },
    lines: ["gabcdef", "chi"],
    figure: [
      "2 3.4 6 5.4 10 4.6 16 4.6 20 2.5 22 -1 22.5 -6 21 -6.5 20.3 -3 19.8 -7 20.5 -12.5 18 -13 16.8 -8 12 -6.5 9 -7 10 -12.5 7.5 -13 5.8 -8 4 -5",
      "2 3.6 .5 5 -.3 3.6 -2 3.8 -6 7 -9.5 10 -12.8 12.2 -10 8 -6 4.2 -3.2 1.8 -7.5 2.6 -12 4 -16.2 4.8 -12 2.4 -7.5 .6 -2.8 -.8 -2.8 -2 -3.6 -3.4 -1.5 -3 1.8 -4.6 4.6 -4.8 5.4 -2.8 4 0",
      "/.6 .4",
    ],
  },
  {
    name: "Twins",
    stars: {
      ...{ a: [7.577, 31.89, 1.6], b: [7.755, 28.03, 1.1], c: [6.629, 16.4, 1.9] },
      ...{ d: [6.383, 22.51, 2.9], e: [6.248, 22.51, 3.3], f: [6.732, 25.13, 3] },
      ...{ g: [7.186, 30.25, 4.4], h: [6.88, 33.96, 3.6], i: [7.335, 21.98, 3.5] },
      ...{ j: [7.068, 20.57, 4], k: [7.302, 16.54, 3.6], l: [7.741, 24.4, 3.6] },
      ...{ m: [7.599, 26.9, 4.1], n: [7.429, 27.8, 3.8], o: [6.755, 12.9, 3.4] },
    },
    lines: ["agfde", "gh", "bmijc", "ml", "mng", "iko"],
    figure: [
      "-7.8 8.6 -6.5 9.8 -4.6 9.2 -4.2 7.7 -2 7.6 .2 9.4 2.6 11 4 10.4 3 8.8 .8 6.2 3 3.8 5.5 2.3 9.8 .2 12.6 0 13 -1.8 9.8 -2.6 5 -.6 2.4 .6 -.8 3 -3 5.2 -5.2 6 -7.4 7",
      "-10.4 4.6 -9.6 5.8 -7.9 5.7 -6.9 4.3 -5.2 4.6 -3.4 4.2 -4.2 2.4 -2.6 0 -1 -2.2 3 -4.2 7.5 -6.6 7.6 -8.6 5.6 -8.8 1 -6 -1.3 -5.2 .5 -8 5 -10 6.6 -11.8 4.8 -12.8 0 -10.6 -3.8 -8.8 -4.8 -4 -6 0 -8.4 -.8 -10 -.2 -9.8 1.2 -8.2 1.8 -8.2 2.8 -10 3.2",
    ],
  },
  {
    name: "Great Dog",
    stars: {
      ...{ a: [6.752, -16.72, -1.5], b: [6.378, -17.96, 2], c: [7.14, -26.39, 1.8] },
      ...{ d: [6.977, -28.97, 1.5], e: [7.402, -29.3, 2.4], f: [7.063, -15.63, 4.1] },
      ...{ g: [6.936, -17.05, 4.4], h: [6.338, -30.06, 3], i: [7.05, -23.83, 3] },
      ...{ j: [6.903, -12.04, 4.1] },
    },
    lines: ["ba", "aice", "cdh", "agjfg"],
    figure: [
      "2.6 8.6 2.8 9.8 .8 10.8 -.5 11.3 -2.5 11.5 -3.8 9.5 -3.4 7.5 -3.4 4.5 -4.2 0 -5 -3.5 -7.5 -6 -10 -7 -9.6 -8.6 -6.5 -8.7 -4 -7.6 -2.5 -9 2 -9.4 7 -10 8.8 -9 7.5 -7.4 2.5 -7 .6 -5.2 .4 -1 2 1.8 5 2.2 8.6 2.4 8.8 4.2 6.5 5 3 6.3 1.2 7.5",
      "/-.2 9.7",
    ],
  },
  {
    name: "Dolphin",
    stars: {
      ...{ a: [20.553, 11.3, 4], b: [20.626, 14.6, 3.6], c: [20.661, 15.91, 3.8] },
      ...{ d: [20.777, 16.12, 3.9], e: [20.724, 15.07, 4.4] },
    },
    lines: ["abcdeb"],
    figure: [
      "-2.9 1.6 -2.1 2.2 -.8 2.5 .3 2.2 1.2 2.7 1.2 1.5 1.6 0 1.9 -2 3.2 -3.6 1.9 -3.4 .5 -4.3 1 -3 .9 -1.6 .2 -.5 -.9 0 -1.4 -.9 -1.6 .3 -2.2 1",
      "/-1.8 1.7",
    ],
  },
  {
    name: "Crown",
    stars: {
      ...{ a: [15.549, 31.36, 4.1], b: [15.464, 29.11, 3.7], c: [15.578, 26.71, 2.2] },
      ...{ d: [15.712, 26.3, 3.8], e: [15.827, 26.07, 4.6], f: [15.96, 26.88, 4.1] },
      ...{ g: [16.024, 29.85, 4.7] },
    },
    lines: ["abcdefg"],
    figure: [
      "-4.4 2.6 -3.2 .8 -2.4 2.6 -1.2 .2 -.1 3 1.1 .2 2.2 3.6 2.6 1.2 4.3 2 3 -1.6 .3 -2.7 -1.4 -2.8 -3.6 -1.9",
    ],
  },
  {
    name: "Winged Horse",
    stars: {
      ...{ a: [23.079, 15.21, 2.5], b: [23.063, 28.08, 2.4], c: [0.221, 15.18, 2.8] },
      ...{ d: [0.14, 29.09, 2.1], e: [21.736, 9.88, 2.4], f: [22.17, 6.2, 3.5] },
      ...{ g: [22.691, 10.83, 3.4], h: [22.717, 30.22, 2.9], i: [22.117, 25.35, 3.8] },
      ...{ j: [22.833, 24.6, 3.5] },
    },
    lines: ["abdca", "agfe", "bh", "bji"],
    figure: [
      "0 9 2 12 4 11.5 3 8.5 2.5 6.5 7 8 10.5 7.6 12 5.6 10 4.2 4 3.2 2.5 1 4 -4 8 -9 11 -10.5 15 -7.5 18.5 -7.5 19.3 -9.8 16 -12 13.5 -14.5 12.5 -17 10.5 -15.8 5 -13.5 0 -10 -3.5 -7 -9 -4 -13 -3 -16 2 -18.5 10 -17 12.5 -13 10 -8 8.5 -3 8.5",
      "-3.5 -5 -7 -9 -12 -11.5 -18 -12 -24 -10 -20.5 -8.5 -24.5 -6 -20.5 -5.2 -23.5 -2 -18 -2.5 -19 .5 -13 -.5 -9 1 -5 0",
      "/14 -11.3",
    ],
  },
];

/** The look that has all of it in the middle, which is what its picture is drawn round. */
export function gazeAt({ stars }: Constellation): Gaze {
  const sum = [0, 0, 0];
  for (const [hour, up] of Object.values(stars))
    for (const [i, v] of wayTo(hour, up).entries()) sum[i] = (sum[i] ?? 0) + v;
  const [x = 0, y = 0, z = 0] = sum;
  return new Gaze(Math.atan2(y, x) / RADIANS / 15, Math.atan2(z, Math.hypot(x, y)) / RADIANS);
}

/** Things that wander, each somewhere on the road that such things keep to. */
export const WANDERERS = [
  { name: "Moon", hour: 8.75, up: 17.5 },
  { name: "Saturn", hour: 1.75, up: 10.5 },
] as const;

/** Bright ones that belong to nobody here. */
export const LONERS: readonly Star[] = [
  ...([
    [14.261, 19.18, 0],
    [13.42, -11.16, 1],
    [19.846, 8.87, 0.8],
    [5.278, 46, 0.1],
  ] as const),
  ...([
    [7.655, 5.22, 0.4],
    [22.961, -29.62, 1.2],
    [3.405, 49.86, 1.8],
    [2.12, 23.46, 2],
  ] as const),
  ...([
    [17.943, 51.49, 2.2],
    [17.582, 12.56, 2.1],
    [9.46, -8.66, 2],
    [0.726, -17.99, 2],
  ] as const),
  // The seven sisters, on the Bull's shoulder.
  ...([
    [3.791, 24.11, 2.9],
    [3.819, 24.05, 3.6],
    [3.748, 24.11, 3.7],
  ] as const),
  ...([
    [3.763, 24.37, 3.9],
    [3.772, 23.95, 4.2],
    [3.753, 24.47, 4.3],
  ] as const),
];

/** The middle of the milky way, `turn` degrees round it from its thickest part. */
export function milkyWay(turn: number, off = 0): Way {
  const [pole, heart] = [wayTo(12.857, 27.13), wayTo(17.761, -28.94)];
  const across: Way = [
    pole[1] * heart[2] - pole[2] * heart[1],
    pole[2] * heart[0] - pole[0] * heart[2],
    pole[0] * heart[1] - pole[1] * heart[0],
  ];
  const [a, b] = [turn * RADIANS, off * RADIANS];
  const mix = (i: 0 | 1 | 2) =>
    Math.cos(b) * (Math.cos(a) * heart[i] + Math.sin(a) * across[i]) + Math.sin(b) * pole[i];
  return [mix(0), mix(1), mix(2)];
}

/** How far a touch is from any of its stars or the lines between them, in degrees on the picture. */
export function distanceTo({ stars, lines }: Constellation, gaze: Gaze, x: number, y: number) {
  let least = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    const points = [...line].map((key) => {
      const [hour, up] = stars[key] as Star;
      return gaze.see(wayTo(hour, up));
    });
    for (const [i, to] of points.entries()) {
      const from = points[Math.max(0, i - 1)];
      if (!from || !to) continue;
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const along = ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy || 1);
      const t = Math.max(0, Math.min(1, along));
      least = Math.min(least, Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t));
    }
  }
  return least;
}
