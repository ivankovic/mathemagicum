// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { expect, test } from "bun:test";
import { touchArea } from "./touch";

test("on its own, a spot can be touched all round", () => {
  for (const [x, y] of touchArea([50, 40], [], 24))
    expect(Math.hypot(x - 50, y - 40)).toBeCloseTo(24);
});

test("nothing is touched from nearer to another spot", () => {
  const spots = [
    [100, 100],
    [115, 108],
    [90, 120],
    [300, 100],
  ] as const;
  for (const spot of spots) {
    const others = spots.filter((s) => s !== spot);
    for (const [x, y] of touchArea(spot, others, 24)) {
      const own = Math.hypot(x - spot[0], y - spot[1]);
      expect(own).toBeLessThan(24.001);
      for (const other of others)
        expect(own).toBeLessThan(Math.hypot(x - other[0], y - other[1]) + 1e-6);
    }
  }
});
