// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import {
  CONSTELLATIONS,
  Gaze,
  type Star,
  distanceTo,
  dot3,
  gazeAt,
  milkyWay,
  wayTo,
} from "./stars";

const apart = (a: Star, b: Star) =>
  (Math.acos(dot3(wayTo(a[0], a[1]), wayTo(b[0], b[1]))) * 180) / Math.PI;
const star = (name: string, key: string): Star => {
  const found = CONSTELLATIONS.find((c) => c.name === name)?.stars[key];
  if (!found) throw new Error(`no ${key} in ${name}`);
  return found;
};

describe("the sky", () => {
  test("is seen with north up and the hours going to the left, as from inside it", () => {
    const gaze = new Gaze(6, 0);
    expect(gaze.see(wayTo(6, 0))?.map(Math.abs)).toEqual([0, 0]);
    expect(gaze.see(wayTo(6.2, 0))?.[0]).toBeLessThan(-2.9);
    expect(gaze.see(wayTo(6, 3))?.[1]).toBeCloseTo(3, 1);
    expect(gaze.see(wayTo(18, 0))).toBeNull();
  });

  test("a place on the picture is the same place in the sky", () => {
    const gaze = new Gaze(3.4, 52);
    for (const [x, y] of [
      [0, 0],
      [12, -7],
      [-29, 18],
    ] as const) {
      const back = gaze.see(gaze.at(x, y));
      expect(back?.[0]).toBeCloseTo(x, 6);
      expect(back?.[1]).toBeCloseTo(y, 6);
    }
  });

  test("is the real one", () => {
    // The two at the end of the Dipper point to the pole star, five times as far on.
    const [merak, dubhe] = [star("Great Bear", "b"), star("Great Bear", "a")];
    const pole = star("Little Bear", "a");
    expect(apart(merak, dubhe)).toBeCloseTo(5.4, 1);
    expect(apart(dubhe, pole) + apart(merak, dubhe) - apart(merak, pole)).toBeLessThan(0.5);
    expect(apart(star("Orion", "a"), star("Orion", "b"))).toBeCloseTo(18.6, 1);
    // The Swan flies down the milky way, and the Lion is nowhere near it.
    const off = ({ 0: hour, 1: up }: Star) =>
      Math.min(
        ...Array.from({ length: 360 }, (_, i) => Math.acos(dot3(wayTo(hour, up), milkyWay(i)))),
      );
    expect(off(star("Swan", "b"))).toBeLessThan(0.1);
    expect(off(star("Lion", "a"))).toBeGreaterThan(0.7);
  });

  test("everything joined up is there, can be touched, and is touched as itself", () => {
    for (const constellation of CONSTELLATIONS) {
      const gaze = gazeAt(constellation);
      const used = new Set(constellation.lines.join(""));
      expect([...used].sort()).toEqual(Object.keys(constellation.stars).sort());
      for (const [hour, up] of Object.values(constellation.stars)) {
        const [x, y] = gaze.see(wayTo(hour, up)) ?? [99, 99];
        const near = CONSTELLATIONS.map((c) => ({ c, off: distanceTo(c, gaze, x, y) }));
        expect(near.reduce((a, b) => (b.off < a.off ? b : a)).c.name).toBe(constellation.name);
      }
    }
  });

  test("every figure has whole points, and stays by its stars", () => {
    for (const { name, figure } of CONSTELLATIONS)
      for (const path of figure) {
        const flat = path.replace("/", "").split(" ").map(Number);
        expect([name, flat.length % 2]).toEqual([name, 0]);
        for (const v of flat) expect(Math.abs(v)).toBeLessThan(30);
      }
  });
});
