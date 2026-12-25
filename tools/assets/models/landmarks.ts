// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** What the far places are known by: the city's walls and clock, the port's light and ship, the dome. */

import { grain, hash, length, noise } from "../noise";
import { CLOTH, type Color, MID, Model, SHINES, UNLIT, VOXEL } from "../voxel";

const TIMBER = 0x7a5236;
const GLASS = 0x9fd6e0;
const DARK_GLASS = 0x79b9cc;
const GOLD = 0xf2c14e;

const pick = (colors: readonly Color[], t: number): Color =>
  colors[Math.max(0, Math.min(colors.length - 1, Math.floor(t * colors.length)))] ?? 0;

const STONE = [0xaaa294, 0xb7afa0, 0xc4bcac] as const;
/** Dressed stone in courses; `along` runs round whatever it is a wall of, in units. */
function masonry(along: number, z: number, seed: number): Color {
  const course = Math.floor(z / 5);
  const shifted = along + 400 + (course % 2) * 4;
  if (z % 5 < VOXEL || shifted % 8 < VOXEL) return 0x968e81;
  return pick(STONE, hash(Math.floor((shifted / 8) % 200), course, 0, seed));
}

/** Merlons: teeth along the top of a wall, wherever its top has an edge. */
const tooth = (along: number) => (((along + 400) % 8) + 8) % 8 < 5;

export const WALL_TOP = 46;

/** A piece of the city's wall, joined to its neighbours: bit 0 +x, 1 +y, 2 -x, 3 -y. */
export function rampart(mask: number): Model {
  const HALF = 10;
  const inside = (x: number, y: number) =>
    (Math.abs(x) < HALF && Math.abs(y) < HALF) ||
    (Math.abs(y) < HALF && ((mask & 1 && x >= 0) || (mask & 4 && x < 0))) ||
    (Math.abs(x) < HALF && ((mask & 2 && y >= 0) || (mask & 8 && y < 0)));
  return new Model([-16, 16, -16, 16, 0, WALL_TOP + 7]).fill((vx, vy, z) => {
    const [x, y] = [vx + MID, vy + MID];
    if (!inside(x, y)) return null;
    // Which way the wall runs here, for its stones to follow.
    const along = Math.abs(y) < HALF && mask & 5 && !(mask & 10 && Math.abs(x) < HALF) ? vx : vy;
    if (z >= WALL_TOP) {
      const rim = !inside(x + 4, y) || !inside(x - 4, y) || !inside(x, y + 4) || !inside(x, y - 4);
      return rim && tooth(along) ? masonry(along, z, 80) : null;
    }
    if (z >= WALL_TOP - VOXEL) return grain(vx, vy, 0, 81) > 0.5 ? 0xb3aa9c : 0xbdb5a6;
    if (z >= WALL_TOP - 6 && z < WALL_TOP - 4) return 0xd2cabb;
    return masonry(Math.abs(y) < HALF && mask & 5 ? vx : vy, z, 80);
  });
}

/** A round tower where the wall turns. */
export function bastion(): Model {
  const [R, TOP] = [19, 64];
  return new Model([-23, 23, -23, 23, 0, TOP + 8]).fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    const wide = R + Math.max(0, 8 - z) * 0.3 + (z >= TOP - 6 ? 2.5 : 0);
    if (d > wide) return null;
    const along = (Math.atan2(y + MID, x + MID) + Math.PI) * R;
    if (z >= TOP) return d > wide - 4 && tooth(along * 0.94) ? masonry(along, z, 82) : null;
    if (d < wide - 4 && z < TOP - 1) return null;
    if (z >= TOP - 6 && z < TOP - 4) return 0xd2cabb;
    // Slits to look out of.
    if (z >= 34 && z < 46 && Math.abs((along % 30) - 15) < 1.2) return 0x4b4650;
    return masonry(along, z, 82);
  });
}

/** One of the pair of square towers a gate stands between. */
export function gateTower(): Model {
  const ARCH = 76;
  return new Model([-23, 23, -23, 23, 0, 118]).fill((vx, vy, z) => {
    const [x, y] = [Math.abs(vx + MID), Math.abs(vy + MID)];
    const side = Math.max(x, y);
    if (side < 17 + (z >= ARCH - 6 && z < ARCH ? 2 : 0) && z < ARCH) {
      if (side < 12 && z < ARCH - 1) return null;
      if (z >= ARCH - 6 && z < ARCH - 4) return 0xd2cabb;
      if (Math.min(x, y) < 1.4 && z >= 34 && z < 48) return 0x4b4650;
      return masonry(x > y ? vy : vx, z, 83);
    }
    // A roof, and a gold ball on it.
    const wide = 20 * (1 - (z - ARCH) / 34);
    if (z >= ARCH && side < wide)
      return side < wide - 4
        ? null
        : pick([0x3f6595, 0x4a72a3, 0x5680b1], hash(vx >> 2, vy >> 2, z >> 2, 84));
    return z >= ARCH + 31 && length(x, y, z - ARCH - 34) < 2.6 ? GOLD : null;
  });
}

/** What spans a gate, three tiles from tower to tower. The wall it is in runs along x. */
export function arch(): Model {
  const TOP = 66;
  return new Model([-48, 48, -11, 11, 0, TOP + 7]).fill((vx, vy, z) => {
    const [x, y] = [vx + MID, vy + MID];
    if (Math.abs(x) > 48 || Math.abs(y) >= 10) return null;
    // The arch, and the wall walk over it.
    const high = 26 + 26 * Math.sqrt(Math.max(0, 1 - (x / 46) ** 2));
    if (z >= TOP) return Math.abs(y) > 6 && z < TOP + 6 && tooth(vx) ? masonry(vx, z, 80) : null;
    if (z < high) {
      // The portcullis, drawn up, with its teeth showing.
      const bar = ((vx + 96) % 8) + MID;
      return Math.abs(y) < 1 && z > high - 7 && bar > 3 && bar < 5 ? 0x4b4a55 : null;
    }
    if (z < high + 4) return Math.floor((vx + 96) / 6) % 2 ? 0xd2cabb : 0xbfb6a6;
    // The city's arms: a clock's gold ring on blue.
    if (y > 9 && Math.abs(x) < 6 && z > 53 && z < 65) {
      const d = length(x, z - 59);
      if (d < 5.5) return d > 3.8 || length(x, z - 60) < 1 ? GOLD : 0x3f6595;
    }
    return masonry(vx, z, 80);
  });
}

const CLOCK = { half: 18, z: 116, radius: 12 };

/** The clock's tower, square, with a face on each side that can be seen. */
export function clockTower(): Model {
  const [BODY, EAVES, TIP] = [134, 140, 186];
  const { half, z: face, radius } = CLOCK;
  return new Model([-26, 26, -26, 26, 0, 200]).fill((vx, vy, z) => {
    const [x, y] = [vx + MID, vy + MID];
    const side = Math.max(Math.abs(x), Math.abs(y));
    const other = Math.min(Math.abs(x), Math.abs(y));
    if (z < BODY) {
      const wide = half + (z < 8 ? 4 : z < 12 ? 2 : 0) + (z >= 94 && z < 97 ? 1.5 : 0);
      if (side > wide || (side < wide - 5 && z < BODY - 1)) return null;
      const across = Math.abs(y) > Math.abs(x) ? vx : vy;
      const round = length(across + MID, z - face);
      if (z > 97 && side > half - 1.5 && round < radius + 2)
        return round > radius ? GOLD : 0xf8f2e2;
      if (z >= 94 && z < 97) return 0xe6dece;
      // The door, and tall windows over it.
      if (y > 0 && Math.abs(y) >= Math.abs(x) && z < 34) {
        const arch = length(across + MID, Math.max(0, z - 22));
        if (arch < 7) return across >= 3 && across < 4 && z > 14 && z < 17 ? GOLD : 0x5b3d2a;
        if (arch < 9.5) return 0xe6dece;
      }
      for (const up of [52, 78]) {
        const pane = length(across + MID, Math.max(0, z - up - 5, up - 6 - z));
        if (pane < 3.4) return Math.abs(across + MID) < 0.6 ? 0xe6dece : DARK_GLASS | SHINES;
        if (pane < 5) return 0xe6dece;
      }
      // Pale stone up the corners, warm brick between.
      if (other > half - 5 + (Math.floor(z / 6) % 2) * 2) return 0xd8d0c0;
      const course = Math.floor(z / 3);
      const brick = across + 400 + (course % 2) * 3;
      if (z % 3 < VOXEL || brick % 6 < VOXEL) return 0x9c6a56;
      return pick([0xb0705a, 0xba7a62, 0xc4866d], hash(Math.floor(brick / 6), course, 0, 85));
    }
    if (z < EAVES) return side < half + 5 - (EAVES - z) * 0.5 && side > 12 ? 0xe6dece : null;
    if (z < TIP) {
      const up = (z - EAVES) / (TIP - EAVES);
      const wide = 24 * (1 - up) ** 1.4 + 1;
      if (side > wide || side < wide - 5) return null;
      return pick([0x4f7f78, 0x5b8f86, 0x68a095], hash(vx >> 2, vy >> 2, Math.floor(z / 4), 86));
    }
    const d = length(x, y);
    if (d < 1.2 && z < 198) return GOLD;
    return length(d, z - 189) < 3 ? GOLD : null;
  });
}

export const CLOCK_FRAMES = 24;

/** The hands on both faces, half an hour to a frame. */
export function clockHands(frame: number): Model {
  const { half, z: face, radius } = CLOCK;
  const hours = frame / 2;
  const turn = Math.PI * 2;
  const hand = (across: number, up: number, angle: number, long: number, thick: number) => {
    const [ox, oz] = [Math.sin(angle), Math.cos(angle)];
    const along = across * ox + up * oz;
    return along > -1.5 && along < long && Math.abs(across * oz - up * ox) < thick;
  };
  const dial = (across: number, z: number): Color | null => {
    const up = z + MID - face;
    if (length(across, up) > radius) return null;
    if (hand(across, up, (hours / 12) * turn, 6.5, 1.3)) return 0x3b2f4a;
    if (hand(across, up, (hours % 1) * turn, 10, 0.8)) return 0x3b2f4a;
    const near = ((Math.atan2(across, up) / turn) * 12 + 12) % 1;
    const mark = length(across, up) > 9.4 && (near < 0.12 || near > 0.88);
    return (mark ? 0x8a6a3a : 0xf8f2e2) | UNLIT;
  };
  const top = face + radius + 1;
  return new Model([-half, half + 1, -half, half + 1, face - radius - 1, top]).fill((x, y, z) => {
    if (y >= half && y < half + VOXEL && x < half) return dial(x + MID, z);
    // Seen from +x, right is towards -y.
    if (x >= half && x < half + VOXEL && y < half) return dial(-y - MID, z);
    return null;
  });
}

export function fountain(): Model {
  return new Model([-36, 36, -36, 36, 0, 44]).fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    const along = (Math.atan2(y + MID, x + MID) + Math.PI) * 32;
    if (z < 11 && d < 35 && d > 30) return z >= 9 ? 0xd8d0c0 : masonry(along, z, 87);
    if (z < 7 && d <= 30)
      return z < 6 ? null : d > 27 || grain(x, y, 0, 88) > 0.95 ? 0x9fdbe6 : 0x4aa3c8;
    if (d < 5 + Math.max(0, 12 - z) * 0.5 && z < 24) return 0xc4bcac;
    if (z >= 24 && z < 30 && d < 7 + (z - 24) * 1.6) return z >= 29 && d < 14 ? 0x62b6d2 : 0xd8d0c0;
    if (z >= 30 && z < 38 && d < 2.6) return 0xc4bcac;
    if (z >= 38 && length(d, z - 40) < 3.4) return 0xe4f7f5;
    // Four falls, from the bowl to the basin.
    const fall =
      length(Math.abs(x + MID) - 17, y + MID) < 1.4 ||
      length(x + MID, Math.abs(y + MID) - 17) < 1.4;
    return z >= 7 && z < 28 && fall ? 0xbfe8ee : null;
  });
}

/** White and red, on a skirt of rock. */
export function lighthouse(): Model {
  const [BODY, LAMP] = [122, 140];
  return new Model([-30, 30, -30, 30, 0, 172]).fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    const angle = Math.atan2(y + MID, x + MID);
    if (z < 9 && d < 28 - z * 0.8 + (noise(x + 60, y + 60, z, 6, 89) - 0.5) * 8)
      return hash(x >> 2, y >> 2, z >> 2, 90) > 0.5 ? 0x9b9691 : 0xa8a39c;
    const wide = 20 - (z / BODY) * 7;
    if (z < BODY && d < wide) {
      if (d < wide - 4) return null;
      const across = x + MID;
      if (y > 0 && z >= 8 && Math.abs(across) < 9) {
        const arch = length(across, Math.max(0, z - 28));
        if (arch < 6.5) return 0x3f6f77;
        if (arch < 8.5) return 0xb7afa0;
        for (const up of [62, 94]) {
          const pane = length(across, z - up);
          if (pane < 3) return DARK_GLASS | SHINES;
          if (pane < 4.6) return 0xb7afa0;
        }
      }
      return Math.floor((z + 4) / 24) % 2 ? 0xd2564b : 0xf6f1e6;
    }
    if (z >= BODY && z < BODY + 3) return d < 20 ? 0x4b4a55 : null;
    if (z >= BODY + 3 && z < BODY + 11 && d > 17.5 && d < 19)
      return z >= BODY + 10 || ((angle + 4) * 6) % 1 < 0.2 ? 0x4b4a55 : null;
    if (z >= BODY && z < LAMP && d < 11)
      return ((angle + 4) * 1.6) % 1 < 0.12 ? 0x4b4a55 : d > 9 ? 0xffe9a8 | SHINES : null;
    if (z >= LAMP && z < LAMP + 18)
      return d < 14 * Math.sqrt(1 - (z - LAMP) / 18) ? 0xb8453c : null;
    return z >= LAMP + 18 && d < 1.4 && z < 170 ? 0x4b4a55 : null;
  });
}

/** A trading ship at her mooring, bow towards +y, sails set to dry. */
export function ship(): Model {
  const m = new Model([-36, 36, -96, 108, 0, 158]);
  const halfAt = (y: number) => 22 * (1 - Math.max(0, (y - 10) / 78) ** 2.2) * (y < -60 ? 0.9 : 1);
  m.fill((x, y, z) => {
    const across = Math.abs(x + MID);
    if (y < -84 || y >= 88) return null;
    const half = halfAt(y) * (0.72 + Math.min(z, 26) * 0.011);
    // The rail rises at both ends.
    const rail = 26 + (y > 30 ? ((y - 30) / 58) ** 2 * 12 : 0) + (y < -44 ? 14 : 0);
    if (z > rail || across > half) return null;
    const deck = y < -44 ? 33 : 20;
    if (z >= deck && across < half - 2 && y > -82) return null;
    if (z >= deck - 1 && across < half - 2) return y % 5 < VOXEL ? 0x9a7046 : 0xb98d5b;
    if (z > rail - 2) return 0xe8d9b4;
    if (z >= 17 && z < 20) return GOLD;
    if (z < 5) return 0x5b2f2a;
    // Ports along her side, and the great cabin's lights at her stern.
    if (y > -40 && y < 40 && z >= 10 && z < 15 && (y + 80) % 16 < 5) return 0x3b2a28;
    if (y < -48 && z >= 23 && z < 30 && (y + 100) % 9 < 5) return GLASS | SHINES;
    return (z + 40) % 4 < VOXEL
      ? 0x6d4229
      : hash(x >> 3, y >> 3, z >> 2, 91) > 0.5
        ? 0x855434
        : 0x7a4b2e;
  });
  // The bowsprit, and two masts with their yards.
  m.fill((x, y, z) => {
    const across = x + MID;
    if (y >= 78 && y < 106 && length(across, z - 36 - (y - 78) * 0.4) < 1.5) return TIMBER;
    for (const [my, top] of [
      [30, 140],
      [-24, 154],
    ] as const) {
      const off = y + MID - my;
      if (z >= 18 && z < top && length(across, off) < 2.2 - (z / top) * 0.8) return TIMBER;
      for (const [low, high, wide] of [
        [48, 84, 32],
        [90, 118, 24],
      ] as const) {
        if (Math.abs(z - high) < 1.2 && Math.abs(across) < wide + 2 && Math.abs(off - 2) < 1.2)
          return TIMBER;
        // Sails belly out towards the bow.
        const t = (z - low) / (high - low);
        if (t < 0 || t > 1) continue;
        const reach = wide * (1 - (1 - t) * 0.08);
        const belly = 3 + 7 * Math.sin(t * Math.PI) * (1 - (across / reach) ** 2);
        if (Math.abs(across) < reach && Math.abs(off - belly) < 0.9) {
          // Shaded by hand: lit by its shape, thin cloth comes out in rings.
          if (Math.abs(across % 11) < 0.6) return 0xcbbd9c | CLOTH;
          return (t > 0.3 + across * 0.006 ? 0xfaf3e0 : 0xddd0b4) | CLOTH;
        }
      }
      if (z >= top - 9 && z < top - 1 && off > 0 && off < 17 - Math.abs(z - top + 5) * 2)
        return Math.abs(across - Math.sin(off * 0.4)) < 0.8 ? 0xd8574c : null;
    }
    return null;
  });
  return m;
}

export function barrel(): Model {
  return new Model([-8, 8, -8, 8, 0, 18]).fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    const wide = 5.6 + Math.sin((z / 17) * Math.PI) * 1.4;
    if (d > wide || z >= 17) return null;
    if (z >= 16) return d > wide - 1.3 ? null : 0xa87c4f;
    if ((z >= 3 && z < 4.5) || (z >= 12 && z < 13.5)) return 0x5c5a63;
    const stave = Math.floor((Math.atan2(y, x) + 4) * 3);
    return hash(stave, 0, 0, 92) > 0.5 ? 0x94693f : 0x855a35;
  });
}

/** A net hung on a rail to dry. */
export function nets(): Model {
  return new Model([-26, 26, -5, 8, 0, 32]).fill((x, y, z) => {
    const across = x + MID;
    if (Math.abs(Math.abs(across) - 23) < 1.5 && Math.abs(y + MID) < 1.5) return 0x7d5733;
    if (z >= 27 && z < 29.5 && Math.abs(y + MID) < 1.3 && Math.abs(across) < 25) return 0x94693f;
    const sag = 4 + Math.abs(Math.sin(across * 0.14)) * 6;
    if (z < sag || z >= 28 || Math.abs(across) > 21) return null;
    if (Math.abs(y + MID - 2 - (28 - z) * 0.12) > 0.6) return null;
    if (z < sag + 2 && Math.floor(across + 30) % 8 < 3) return 0xe08a3c;
    return Math.floor(x + z + 60) % 5 === 0 || Math.floor(x - z + 90) % 5 === 0 ? 0x8fa9a0 : null;
  });
}

/** Where the stars are counted: a drum, a dome turned to the sky, and the glass looking out of it. */
export function observatory(): Model {
  const [R, DRUM] = [44, 40];
  const m = new Model([-52, 52, -52, 58, 0, 110]);
  m.fill((x, y, z) => {
    const d = length(x + MID, y + MID);
    const angle = Math.atan2(y + MID, x + MID) + Math.PI;
    if (z < DRUM) {
      const wide = R + (z < 6 ? 3 : 0) + (z >= DRUM - 4 ? 3 : 0);
      if (d > wide || (d < wide - 7 && z < DRUM - 1)) return null;
      if (z >= DRUM - 4) return z < DRUM - 2 ? GOLD : 0xe6dece;
      if (z < 6) return masonry(angle * R, z, 93);
      // Tall windows between pilasters, but none where the door is.
      const part = ((angle / Math.PI) * 8 + 0.5) % 1;
      if (part < 0.14 || part > 0.86) return 0xd8d0c0;
      if (z >= 14 && z < 30 && Math.abs(part - 0.5) < 0.13)
        return z >= 21 && z < 22 ? 0xf8f2e2 : (z > 22 ? GLASS : DARK_GLASS) | SHINES;
      return noise(x + 90, y + 90, z, 7, 94) > 0.7 ? 0xe4ddd0 : 0xefe9dd;
    }
    const shell = length(d, (z - DRUM) * 0.84);
    if (shell > R || shell < R - 4) return null;
    // The slit runs from the rim up over the top, towards whoever is looking.
    const [towards, across] = [(x + y) * Math.SQRT1_2, (x - y) * Math.SQRT1_2];
    if (towards > -8 && Math.abs(across) < 8 && z > DRUM + 8) return null;
    if (towards > -9 && Math.abs(across) < 10 && z > DRUM + 6) return GOLD;
    const rib = ((angle / Math.PI) * 9) % 1;
    if (rib < 0.05) return 0x4d7f86;
    return pick([0x5f959b, 0x6ba3a8, 0x78b0b4], noise(x + 90, y + 90, z, 9, 95));
  });
  m.fill((x, y, z) => {
    const [towards, across] = [(x + y + 2 * MID) * Math.SQRT1_2, (x - y) * Math.SQRT1_2];
    // The dark inside the slit, and the telescope.
    const along = (towards - 2) * 0.44 + (z - 52) * 0.9;
    const off = (z - 52) * 0.44 - (towards - 2) * 0.9;
    const thick = along > 44 ? 6.4 : 5;
    if (along > 0 && along < 50 && length(off, across) < thick)
      return along > 49 ? GLASS : along > 44 || (along > 24 && along < 27) ? GOLD : 0x9a6f35;
    if (length(x, y, (z - DRUM) * 0.84) < R - 6 && Math.abs(across) < 9 && z >= DRUM)
      return 0x2c2b45;
    // The door.
    const a = Math.abs(x + MID);
    if (y > 0 && y < 56 && a < 14 && z < 3) return 0xb3aaa0;
    const face = Math.sqrt(Math.max(0, R * R - a * a));
    if (y > face - 3 && y < face + 3.5 && z >= 3) {
      const arch = length(a, Math.max(0, z - 20));
      if (arch < 8.5) return y >= face + 1 ? null : a < VOXEL ? 0x2f3f66 : 0x3f5488;
      if (arch < 11.5) return GOLD;
    }
    return null;
  });
  return m;
}

const CRAGS = [
  [
    [0, 0, 13, 58],
    [9, 5, 8, 34],
    [-9, 6, 7, 24],
  ],
  [
    [-4, -3, 11, 42],
    [7, 3, 10, 50],
    [0, 11, 7, 20],
  ],
] as const;

/** A spire of rock with snow on its shoulders. */
export function crag(variety: number): Model {
  const spires = CRAGS[variety] as (typeof CRAGS)[number];
  return new Model([-24, 24, -24, 24, 0, 62]).fill((x, y, z) => {
    for (const [i, [cx, cy, wide, high]] of spires.entries()) {
      if (z >= high) continue;
      const t = z / high;
      const rough = (noise(x + 50, y + 50, z, 6, 96 + variety) - 0.5) * 6;
      // Square-shouldered, and leaning a little.
      const [u, v] = [Math.abs(x + MID - cx - t * 3), Math.abs(y + MID - cy)];
      if (Math.max(u, v, (u + v) * 0.72) > wide * (1 - t ** 1.7 * 0.8) + rough * (1 - t * 0.6))
        continue;
      if (noise(x + 50, y + 50, z, 5, 98) + t * 0.5 > 0.98) return 0xe9f0f5;
      return pick([0x837a75, 0x928983, 0xa29891], hash((x + i) >> 2, y >> 2, z >> 2, 99));
    }
    return null;
  });
}

/** Mushrooms that shine by themselves, round the great tree. */
export function glowcaps(): Model {
  const caps = [
    [0, 0, 15, 7],
    [8, 4, 9, 5],
    [-7, 6, 7, 4],
  ] as const;
  return new Model([-14, 16, -12, 14, 0, 22]).fill((x, y, z) => {
    for (const [cx, cy, high, wide] of caps) {
      const d = length(x + MID - cx, y + MID - cy);
      if (z < high && d < 1.7) return 0xd9efe6 | UNLIT;
      const up = (z - high) / (wide * 0.8);
      if (up < 0 || up > 1 || d > wide * Math.sqrt(1 - up * up)) continue;
      const spot = hash(Math.floor((x + 40) / 2.5), Math.floor((y + 40) / 2.5), z >> 1, 100) > 0.84;
      return (spot ? 0xeafff6 : up > 0.5 ? 0x86e8d6 : 0x55c9c0) | UNLIT;
    }
    return null;
  });
}
