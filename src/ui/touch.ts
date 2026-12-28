// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

type Spot = readonly [x: number, y: number];

/** How many corners a touch area has: enough to be round. */
const CORNERS = 48;

/**
 * The corners of what can be touched round a spot: a circle, but where another spot is close by
 * it stops halfway there, so that a finger always gets the one it is nearest to.
 */
export function touchArea([x, y]: Spot, others: readonly Spot[], reach: number): Spot[] {
  return Array.from({ length: CORNERS }, (_, i): Spot => {
    const turn = (i / CORNERS) * Math.PI * 2;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    let far = reach;
    for (const other of others) {
      const [dx, dy] = [other[0] - x, other[1] - y];
      const towards = dx * cos + dy * sin;
      if (towards > 0) far = Math.min(far, (dx * dx + dy * dy) / 2 / towards);
    }
    return [x + cos * far, y + sin * far];
  });
}
