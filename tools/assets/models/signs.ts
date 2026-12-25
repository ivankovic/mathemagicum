// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Pictures that are not things: runes, bubbles, marks. Drawn flat, facing the player. */

import { INK } from "../ink";
import { length } from "../noise";
import { type Color, MID, Model, type Sprite, VOXEL, picture } from "../voxel";

const GOLD = 0xf6cf5a;

const segment = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return length(x - ax - dx * t, y - ay - dy * t);
};

/** Just outside a shape, where its dark line goes: one unit wide, rounded at corners. */
const RIM = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  return [Math.cos(angle), Math.sin(angle)] as const;
});
const edged = (on: (x: number, y: number) => boolean, x: number, y: number): boolean =>
  RIM.some(([dx, dy]) => on(x + dx, y + dy));

/** A shape in one colour, lit along its top, with a dark line round it. */
function glyph(
  size: number,
  inside: (x: number, y: number) => boolean,
  color: Color = GOLD,
): Sprite {
  const half = size / 2;
  const on = (px: number, py: number) => inside(px + MID - half, py + MID - half);
  const light = color === GOLD ? 0xffeeaa : color;
  return picture(size, size, (x, y) => {
    if (on(x, y)) return on(x, y - 1) ? color : light;
    return edged(on, x, y) ? INK : null;
  });
}

export const runes: Record<string, () => Sprite> = {
  plus: () =>
    glyph(
      22,
      (x, y) => (Math.abs(x) < 2.6 && Math.abs(y) < 9) || (Math.abs(y) < 2.6 && Math.abs(x) < 9),
    ),
  minus: () => glyph(22, (x, y) => Math.abs(y) < 2.6 && Math.abs(x) < 9),
  /** Six dots, two rows of three. A cross would only be the plus, turned. */
  times: () =>
    glyph(26, (x, y) =>
      [-8, 0, 8].some((cx) => [-4.5, 4.5].some((cy) => length(x - cx, y - cy) < 2.6)),
    ),
  /** One heap over three equal shares. */
  share: () =>
    glyph(
      26,
      (x, y) =>
        length(x, y + 7) < 3 ||
        [-8, 0, 8].some((cx) => {
          const d = length(x - cx, y - 4.5);
          return d < 3 && d > 1.3;
        }),
    ),
  /** A pair of dividers, stepping off a distance. */
  portal: () =>
    glyph(
      22,
      (x, y) =>
        length(x, y + 7) < 2.6 ||
        segment(x, y, 0, -6, -6.5, 8.5) < 1.2 ||
        segment(x, y, 0, -6, 6.5, 8.5) < 1.2 ||
        (Math.abs(length(x, y + 6) - 9.5) < 0.9 && y > 0),
    ),
  clock: () =>
    glyph(
      22,
      (x, y) =>
        (Math.abs(Math.abs(y) - 8) < 1.3 && Math.abs(x) < 7) ||
        (Math.abs(y) < 8 && Math.abs(x) < Math.abs(y) * 0.72 + 0.8),
    ),
};

export const cross = () =>
  glyph(20, (x, y) => segment(x, y, -6, -6, 6, 6) < 2 || segment(x, y, 6, -6, -6, 6) < 2, 0xe0463e);

export const spark = () =>
  glyph(9, (x, y) => Math.abs(x) + Math.abs(y) < 3 && Math.min(Math.abs(x), Math.abs(y)) < 1);

export const heart = () =>
  glyph(
    18,
    (x, y) => {
      const [a, b] = [x / 5.4, (1.2 - y) / 5.4];
      return (a * a + b * b - 1) ** 3 - a * a * b ** 3 < 0;
    },
    0xf2919c,
  );

export const sun = () =>
  glyph(20, (x, y) => {
    const d = length(x, y);
    return d < 4.6 || (d < 8.6 && d > 6 && Math.abs(Math.sin(Math.atan2(y, x) * 4)) < 0.42);
  });

export const moon = () =>
  glyph(20, (x, y) => length(x, y) < 7.4 && length(x - 3.6, y + 2) > 6, 0xdfe6ff);

/** A pointing hand, for a lesson to press things with. */
export const hand = () =>
  glyph(
    22,
    (x, y) =>
      segment(x, y, -2.5, -8, -2.5, 4) < 1.8 ||
      (x > -5 && x < 6.5 && y > -0.5 && y < 7) ||
      segment(x, y, -7, 1.5, -4, 5) < 1.6 ||
      (x > -3.5 && x < 5.5 && y > 6 && y < 9),
    0xf7dcc0,
  );

export const basket = () =>
  picture(22, 20, (px, py) => {
    const [x, y] = [px + MID - 11, py];
    if (Math.abs(length(x, (y - 9) * 1.1) - 8.5) < 1 && y < 9) return 0x8c5f3c;
    if (y >= 8 && y < 11 && Math.abs(x) < 10.5) return 0xc79a62;
    if (y >= 11 && y < 19 && Math.abs(x) < 9.6 - (y - 11) * 0.35)
      return (px + (py >> 1) * 2) % 4 < 2 ? 0xa67c4e : 0xb98d5b;
    return null;
  });

/** What things are bought with. */
export const coin = () =>
  picture(18, 18, (px, py) => {
    const [x, y] = [px + MID - 9, py + MID - 9];
    const d = length(x, y);
    if (d > 8.6) return null;
    if (d > 7.4) return INK;
    if (d > 5 && d < 6) return 0xd99a1e;
    // A star stamped on it, and light on its upper edge.
    if (d < 4.2 && Math.abs(x) * Math.abs(y) < 1.6) return 0xc9851a;
    return d > 6 && x + y < 0 ? 0xffeeaa : GOLD;
  });

/** The faces of a spirit's cards: each is one thing to do, or one thing to ask. */
export const cards: Record<string, () => Sprite> = {
  pick: () => hand(),
  sow: () =>
    glyph(
      24,
      (x, y) =>
        (y > 4 && length(x / 9.5, (y - 9) / 4.6) < 1 && y < 9) ||
        (Math.abs(x) < 1.2 && y < 5 && y > -4) ||
        length((x + 4.4) / 4.6, (y + 5 - x * 0.2) / 2.5) < 1 ||
        length((x - 4.4) / 4.6, (y + 5 + x * 0.2) / 2.5) < 1,
      0x74bd55,
    ),
  grow: () =>
    glyph(
      18,
      (x, y) => length(x, y - 2) < 4.6 || (y < 0 && Math.abs(x) < (y + 7.4) * 0.5),
      0xffe066,
    ),
  repeat: () => turn(),
  /** A way that parts in two. */
  if: () =>
    glyph(
      24,
      (x, y) =>
        segment(x, y, 0, 9, 0, 2) < 1.7 ||
        segment(x, y, 0, 2, -6.5, -5) < 1.7 ||
        segment(x, y, 0, 2, 6.5, -5) < 1.7 ||
        Math.abs(x + 6.5) + Math.abs(y + 6) < 4.4 ||
        Math.abs(x - 6.5) + Math.abs(y + 6) < 4.4,
      0xc9a8ff,
    ),
  wait: () => sun(),
};

/** Paper lanterns, for the sky. */
export const lantern = (kind: number) =>
  picture(18, 24, (px, py) => {
    const [x, y] = [px + MID - 9, py + MID - 11];
    const wide = 7.4 - Math.max(0, y - 2) * 0.35 - Math.max(0, -y - 6) * 1.6;
    if (y > -9 && y < 8 && Math.abs(x) < wide) {
      if (Math.abs(x) > wide - 1 || y > 7 || y < -8) return INK;
      if (length(x, y - 3) < 3) return 0xfff6cf;
      return [0xffb84d, 0xff8f73, 0xffd76a][kind] ?? GOLD;
    }
    return y >= 8 && y < 11 && Math.abs(x) < 1 ? INK : null;
  });

/** Round to face another way. */
export const turn = () =>
  glyph(24, (x, y) => {
    const [d, angle] = [length(x, y), Math.atan2(y, x)];
    if (Math.abs(d - 7) < 1.7 && !(angle > -0.9 && angle < 0.35)) return true;
    // The arrow's head, at the end that is going down.
    return y > -4.5 && y < 2.5 && Math.abs(x - 7) < (2.5 - y) * 0.68;
  });

/** A thought: white, with its tail at the bottom, and room for one picture. */
export const bubble = () =>
  picture(34, 36, (px, py) => {
    const shape = (ax: number, ay: number) => {
      const [x, y] = [
        Math.max(0, Math.abs(ax + MID - 17) - 9),
        Math.max(0, Math.abs(ay + MID - 15) - 7),
      ];
      return (
        length(x, y) < 7 ||
        length(ax + MID - 17, ay + MID - 26) < 2.6 ||
        length(ax + MID - 17, ay + MID - 32.5) < 1.6
      );
    };
    if (shape(px, py)) return 0xfffaf0;
    return edged(shape, px, py) ? INK : null;
  });

/** The edge of one tile, lying on the ground. */
export function square(color: Color): Model {
  return new Model([0, 32, 0, 32, 0, VOXEL]).fill((x, y) => {
    const edge = Math.min(x, y, 32 - VOXEL - x, 32 - VOXEL - y);
    return edge >= 1 && edge < 3 ? color : null;
  });
}

/** A round pool on the ground: lamplight, and the doorway a traveller goes through. */
export function pool(radius: number, inner: number, color: Color): Model {
  return new Model([-radius, radius, -radius, radius, 0, VOXEL]).fill((x, y) => {
    const d = length(x + MID, y + MID);
    return d < radius && d >= inner ? color : null;
  });
}

/** One of each crop, small enough for a basket or a thought. */
export const crops: Record<string, () => Sprite> = {
  carrot: () =>
    icon((x, y) => {
      if (y > -3 && y < 8.5 && Math.abs(x) < 3.6 - (y + 3) * 0.29)
        return Math.floor(y) % 4 === 1 && x > 0 ? 0xc96a1c : 0xf28a2e;
      return y <= -3 && [-3.4, 0, 3.4].some((tip) => segment(x, y, 0, -3, tip, -6.4) < 1.1)
        ? 0x62ad48
        : null;
    }),
  cabbage: () =>
    icon((x, y) => {
      if (length(x, y) > 7.6) return null;
      if (length(x, y - 1) < 4.6) return Math.abs(x) < 0.6 ? 0x8fc96b : 0xc9ea98;
      return Math.abs(Math.abs(x) - 4 - y * 0.2) < 0.7 ? 0xa9d886 : 0x72b562;
    }),
  pumpkin: () =>
    icon((x, y) => {
      if (Math.abs(x + y * 0.2 + 1) < 1.2 && y < -4 && y > -8.5) return 0x5c7a3a;
      if (length(x / 8, (y - 1.5) / 6.2) > 1) return null;
      return [-4.6, 0, 4.6].some((rib) => Math.abs(x - rib) < 0.6) ? 0xd06a1c : 0xf08a2c;
    }),
};

function icon(color: (x: number, y: number) => Color | null): Sprite {
  const at = (px: number, py: number) => color(px + MID - 9, py + MID - 9);
  return picture(18, 18, (x, y) => {
    const own = at(x, y);
    if (own !== null) return own;
    return edged((ex, ey) => at(ex, ey) !== null, x, y) ? INK : null;
  });
}

/** The brightness round a flame. */
export const halo = () =>
  picture(18, 18, (x, y) => (length(x + MID - 9, y + MID - 9) < 8.5 ? 0xffffff : null));
