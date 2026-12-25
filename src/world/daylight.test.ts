// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { daylightAt, indoorLight, isNight, sunbeamAt } from "./daylight";

const HOURS = Array.from({ length: 24 * 20 }, (_, i) => i / 20);

describe("daylight", () => {
  test("at noon everything is seen as it was drawn", () => {
    expect(daylightAt(12)).toMatchObject({ sky: [1, 1, 1], key: [0, 0, 0], lamps: 0 });
  });

  test("never jumps, not even at midnight", () => {
    for (const hour of HOURS) {
      const [now, next] = [daylightAt(hour), daylightAt(hour + 0.05)];
      for (const part of ["sky", "key", "towards"] as const)
        for (const i of [0, 1, 2])
          expect(Math.abs((now[part][i] ?? 0) - (next[part][i] ?? 0))).toBeLessThan(0.05);
      expect(Math.abs(now.lamps - next.lamps)).toBeLessThan(0.05);
    }
  });

  test("lamps burn all night, and it is never too dark to see", () => {
    for (const hour of HOURS) {
      if (isNight(hour)) expect(daylightAt(hour).lamps).toBeGreaterThan(0.2);
      expect(Math.max(...daylightAt(hour).sky)).toBeGreaterThan(0.5);
    }
  });

  test("a room with a fire in it is brighter at night than one without", () => {
    expect(indoorLight(23, 2)[0]).toBeGreaterThan(indoorLight(23, 0)[0]);
    expect(indoorLight(12, 2)).toEqual(indoorLight(12, 0));
  });
});

describe("the sun through a window", () => {
  test("always comes from behind the walls the windows are in, and from above", () => {
    for (const hour of HOURS) {
      const [x, y, z] = sunbeamAt(hour).towards;
      expect(x).toBeLessThan(0);
      expect(y).toBeLessThan(0);
      expect(z).toBeGreaterThan(0);
    }
  });

  test("fades out before the moon takes over, so that nobody sees it swing round", () => {
    for (const hour of HOURS) {
      const [now, next] = [sunbeamAt(hour), sunbeamAt(hour + 0.05)];
      const swung = Math.hypot(...now.towards.map((v, i) => v - (next.towards[i] ?? 0)));
      if (swung > 0.1)
        expect(Math.min(...[now, next].map((s) => Math.max(...s.color)))).toBeLessThan(0.03);
    }
  });
});
