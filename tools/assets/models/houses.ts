// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Everything with four walls and a door: how one is built, and the kinds there are. */

import { grain, hash, length, noise } from "../noise";
import { type Color, MID, Model, SHINES, VOXEL } from "../voxel";

export const TIMBER = 0x7a5236;
const WOOD: readonly Color[] = [0x9c7146, 0xa87c4f, 0xb28859];
export const wood = (x: number, y: number, z: number, seed = 41): Color =>
  WOOD[
    Math.min(
      2,
      Math.floor(hash(x >> 2, y >> 2, z >> 3, seed) * 2.4 + grain(x, y, z >> 3, seed) * 0.8),
    )
  ] ?? 0;

/** What is a matter of taste: every home has its own. `coat.ts` hands them out. */
export interface Coat {
  /** Plaster, if nothing else is said. */
  walls?: "brick" | "stone" | "boards";
  /** Slanting timbers in the gables. */
  braced?: boolean;
  /** Slates, if nothing else is said. */
  tiles?: "scales" | "ribs" | "straw";
  /** A door with a flat top and a pane in it, and a little roof of its own. */
  square?: boolean;
  hood?: boolean;
  /** Round the windows, and how they are made. */
  frame?: Color;
  panes?: "arched" | "lattice" | "round";
  shutters?: Color;
  /** What grows in the window boxes; none at all if this is empty. */
  blooms?: readonly Color[];
  /** Climbing the front from its left or its right corner, with roses or without. */
  climber?: { side: -1 | 1; rose: Color | null };
  /** A window in the roof, this far along. */
  dormer?: number;
  stoneChimney?: boolean;
}

const darker = (color: Color): Color =>
  [16, 8, 0].reduce((sum, by) => sum | (Math.floor(((color >> by) & 255) * 0.84) << by), 0);

export interface House extends Coat {
  /** Half its front and half its depth, and how high the walls go. */
  half: readonly [number, number];
  wall: number;
  plaster: readonly [Color, Color];
  /** Timber walls, for goods and not for people. */
  planks?: boolean;
  /** The frame, if it is not of timber. */
  beam?: Color;
  /** How far the roof goes past each gable. */
  verge?: number;
  roof: readonly [Color, Color, Color];
  /** Along the ridge, between the shingles, and down the edges. */
  ridge: Color;
  gap: Color;
  edge: Color;
  chimney: readonly [number, number];
  door: readonly [Color, Color];
  /** Windows on the front, as how far from the door and how high; those below have flower boxes. */
  windows: readonly (readonly [number, number])[];
}

const COTTAGE: House = {
  half: [36, 34],
  wall: 40,
  plaster: [0xf1e4c6, 0xe6d6b4],
  roof: [0xc25a47, 0xce6750, 0xd87459],
  ridge: 0xa8483a,
  gap: 0xa34a3c,
  edge: 0x8a5a3a,
  chimney: [-20, -2],
  door: [0x51898f, 0x3f6f77],
  windows: [
    [-22, 23],
    [22, 23],
  ],
};

/** The neighbours' houses, no two of a size. `src/world/buildings.ts` says where they stand. */
export const HOUSES: readonly House[] = [
  {
    half: [36, 34],
    wall: 68,
    plaster: [0xe9e6dc, 0xdad6ca],
    roof: [0x5b7894, 0x6685a1, 0x7292ad],
    ridge: 0x48627c,
    gap: 0x4c6680,
    edge: 0x6b5140,
    chimney: [20, -4],
    door: [0xb4543f, 0x923f30],
    windows: [
      [-22, 23],
      [22, 23],
      [-22, 51],
      [0, 51],
      [22, 51],
    ],
  },
  {
    half: [52, 34],
    wall: 39,
    plaster: [0xf3dfae, 0xe8d09a],
    tiles: "straw",
    roof: [0xc79f52, 0xd4ae60, 0xe0bd70],
    ridge: 0xa8823f,
    gap: 0xb08a45,
    edge: 0xb08a45,
    chimney: [30, -4],
    door: [0x6f8f4f, 0x58743d],
    windows: [
      [-37, 23],
      [-20, 23],
      [22, 23],
      [39, 23],
    ],
  },
  {
    half: [29, 29],
    wall: 40,
    plaster: [0xf0c9b8, 0xe4b8a5],
    roof: [0x4f8a6a, 0x5a9875, 0x67a681],
    ridge: 0x3e7056,
    gap: 0x427559,
    edge: 0x7a5236,
    chimney: [-14, -2],
    door: [0xe0b04a, 0xbd8f36],
    windows: [[18, 23]],
  },
  {
    half: [33, 32],
    wall: 66,
    plaster: [0xcfe0dc, 0xbdd1cd],
    roof: [0x8a5f86, 0x986c93, 0xa67aa0],
    ridge: 0x704a6d,
    gap: 0x754f72,
    edge: 0x7a5236,
    chimney: [-18, -2],
    door: [0x5b6fa8, 0x47598a],
    windows: [
      [-20, 23],
      [20, 23],
      [-20, 51],
      [20, 51],
    ],
  },
];

/** The city's. They stand close, so their roofs stop at their walls. */
const town = (
  wall: number,
  plaster: House["plaster"],
  roof: House["roof"],
  [ridge, gap]: readonly [Color, Color],
  door: House["door"],
): House => ({
  half: [31, 30],
  wall,
  plaster,
  verge: 1,
  beam: 0xd8d0c0,
  roof,
  ridge,
  gap,
  edge: 0xd8d0c0,
  chimney: [16, -3],
  door,
  windows: [23, 51, 79]
    .filter((up) => up + 12 < wall)
    .flatMap((up) => (up === 23 ? [-19, 19] : [-19, 0, 19]).map((x) => [x, up] as const)),
});

export const TOWN: readonly House[] = [
  town(
    94,
    [0xc08069, 0xb3745e],
    [0x5b7894, 0x6685a1, 0x7292ad],
    [0x48627c, 0x4c6680],
    [0x3f6f77, 0x335b62],
  ),
  town(
    94,
    [0xeee3cb, 0xe2d5ba],
    [0xa8503f, 0xb45c49, 0xc06a55],
    [0x8c4032, 0x904536],
    [0x5f7f4a, 0x4c683b],
  ),
  town(
    68,
    [0xb9c4cc, 0xabb7c0],
    [0x6d5a78, 0x796685, 0x857292],
    [0x574763, 0x5c4b68],
    [0xb4543f, 0x923f30],
  ),
  town(
    68,
    [0xe3c48c, 0xd6b67c],
    [0x4f7f78, 0x5b8b84, 0x679790],
    [0x3f6963, 0x43706a],
    [0x5b6fa8, 0x47598a],
  ),
];

const WAREHOUSE: House = {
  half: [58, 34],
  wall: 48,
  plaster: [0xa9764a, 0x9c6b42],
  planks: true,
  roof: [0x6f7a80, 0x7b868c, 0x889399],
  ridge: 0x586268,
  gap: 0x5f6a70,
  edge: 0x5f4a38,
  chimney: [-36, -4],
  door: [0x4c7a86, 0x3c636d],
  windows: [
    [-40, 23],
    [40, 23],
  ],
};

const TARRED: Partial<House> = {
  plaster: [0x6c6a72, 0x605e67],
  roof: [0xa8644a, 0xb47055, 0xc07c60],
  ridge: 0x86492f,
  gap: 0x8f5238,
  door: [0xd9a441, 0xb98630],
};

/** Vera's. */
const SHOP: House = {
  half: [36, 34],
  wall: 50,
  plaster: [0xf3dcc4, 0xe8cdb0],
  roof: [0x8c4a78, 0x9a5686, 0xa86494],
  ridge: 0x703a60,
  gap: 0x763f65,
  edge: 0x7a5236,
  chimney: [-20, -2],
  door: [0xd8574c, 0xb9463c],
  windows: [
    [-22, 23],
    [22, 23],
  ],
};

/** A house with an awning along its front, and a great gold coin over the door. */
export function shop(): Model {
  const m = dwelling(SHOP);
  const [HX, HY] = SHOP.half;
  return m.fill((x, y, z) => {
    const out = y - HY;
    const across = x + MID;
    if (out >= 0 && Math.abs(across) < HX) {
      const top = 43 - out * 0.7;
      const stripe = Math.floor((x + 64) / 8) % 2 ? 0xf6efe0 : 0xd8574c;
      if (Math.abs(z - top) < 1.2) return stripe;
      const drop = 5 - Math.abs(((x + 64) % 8) + MID - 4) * 0.6;
      if (out >= 7.5 && z < top && z > top - drop) return stripe;
    }
    // The sign stands up from the edge of the roof.
    if (y >= HY + 3 && y < HY + 6) {
      const d = length(across, z + MID - SHOP.wall - 12);
      if (d < 11 && y < HY + 5) return d > 8.8 ? 0xb9822e : 0xf2c545;
      if (d < 6 && d > 4.4) return 0xb9822e;
      if (d < 11) return null;
    }
    return null;
  });
}

/** The second along the quay is tarred, under a rusty roof. */
export const warehouse = (which: number): Model =>
  dwelling(which ? { ...WAREHOUSE, ...TARRED } : WAREHOUSE);
export const cottage = (): Model => dwelling(COTTAGE);

/**
 * Centred on its origin, door on the lit side (+y). The ridge runs along x, so
 * the roof turns its whole slope to the viewer.
 */
export function dwelling(look: House, yard: readonly [number, number] = [0, 0]): Model {
  const { wall: WALL, plaster, roof, chimney, door, windows } = look;
  const [HX, HY] = look.half;
  const beamed = look.beam ?? TIMBER;
  const floors = WALL > 90 ? 3 : WALL > 60 ? 2 : 1;
  const [EX, EAVE] = [HX + (look.verge ?? 7), HY + 9];
  const top = Math.ceil(WALL + EAVE * 0.92 + 16);
  const [WX, WY] = [Math.max(EX, yard[0]), Math.max(EAVE, yard[1])];
  const m = new Model([-WX, WX, -EAVE, WY, 0, top]);
  const roofAt = (y: number) => WALL + 2 + (EAVE - Math.abs(y + MID)) * 0.92 - 5;

  m.fill((x, y, z) => {
    if (x < -HX || x >= HX || y < -HY || y >= HY || z >= roofAt(y)) return null;
    if (z < 7) {
      const course = Math.floor(z / 3.5);
      const along = Math.floor((x + y + 200 + course * 4) / 8);
      return [0x8f8780, 0x9d958c, 0xaba297][Math.floor(hash(along, course, 0, 42) * 3)] ?? 0;
    }
    const onGable = Math.abs(x + MID) >= HX - 1;
    // Where the floor above begins, in a house that has one.
    const storey = z < WALL - 12 && floors > 1 && Math.abs(((z + 19) % 28) - 0) < 2 && z > 30;
    const beam = onGable
      ? Math.abs(Math.abs(y + MID) - HY + 1.5) < 2 ||
        Math.abs(y + MID) < 2 ||
        Math.abs(z - WALL) < 2
      : Math.abs(Math.abs(x + MID) - HX + 1.5) < 2 || z > WALL - 5 || z < 9;
    if (beam || storey) return beamed;
    // From the middle of each gable down to its corners.
    if (look.braced && onGable && z < WALL && y < 0) {
      const slant = Math.abs(y + MID) - (WALL - z) * (HY / (WALL - 7));
      if (Math.abs(slant) < 1.6) return beamed;
    }
    if (look.walls === "boards") {
      if (z % 5 < VOXEL) return darker(plaster[1]);
      return hash(Math.floor(z / 5), onGable ? 1 : 0, 0, 65) > 0.5 ? plaster[0] : plaster[1];
    }
    if (look.walls) {
      const [long, tall] = look.walls === "brick" ? [6, 3] : [9, 5];
      const course = Math.floor(z / tall);
      const along = (onGable ? y : x) + 200 + (course % 2) * (long / 2);
      if (z % tall < VOXEL || along % long < VOXEL) return darker(plaster[1]);
      const block = hash(Math.floor(along / long), course, onGable ? 1 : 0, 66);
      return block > 0.86 ? darker(plaster[0]) : block > 0.45 ? plaster[0] : plaster[1];
    }
    if (look.planks) {
      const board = Math.floor((x + y + 200) / 5);
      if ((x + y + 200) % 5 < VOXEL) return 0x75502f;
      return hash(board, 0, 0, 64) > 0.5 ? plaster[0] : plaster[1];
    }
    return noise(x + 99, y + 99, z, 6, 43) > 0.72 ? plaster[1] : plaster[0];
  });

  // Shingles: thick rows, each overhanging the one below it. Straw is one thick coat.
  m.fill((x, y, z) => {
    if (x < -EX || x >= EX) return null;
    const height = z - roofAt(y);
    const run = EAVE - Math.abs(y + MID);
    if (look.tiles === "straw") {
      const end = EX - Math.abs(x + MID);
      if (height < -1 || height >= 6 - Math.max(0, 3 - end) - Math.max(0, 3 - run)) return null;
      if (Math.abs(y + MID) < 5 || (run > 11 && run < 13)) return look.ridge;
      const straw = hash(Math.floor(x * 2), Math.floor(run / 5), y > 0 ? 1 : 0, 44);
      return roof[Math.floor(straw * 3)] ?? 0;
    }
    const row = Math.floor(run / 6);
    const rib = Math.abs(((x + 100) % 6) + MID - 3);
    const lift = look.tiles === "ribs" ? 2.4 - rib * 0.8 : (6 - (run % 6)) * 0.35;
    if (height < -1 || height >= 3 + lift) return null;
    if (x < -EX + 2 || x >= EX - 2) return look.edge;
    if (Math.abs(y + MID) < 3) return look.ridge;
    if (look.tiles === "ribs") {
      if (rib > 2.4 || run % 12 < VOXEL) return look.gap;
      return (
        roof[Math.floor(hash(Math.floor((x + 100) / 6), row >> 1, y > 0 ? 1 : 0, 44) * 3)] ?? 0
      );
    }
    const slate = Math.floor((x + 100 + (row % 2) * 4) / 8);
    if (look.tiles === "scales") {
      const across = ((x + 100 + (row % 2) * 4) % 8) + MID - 4;
      if (run % 6 < VOXEL + across * across * 0.14) return look.gap;
      return roof[Math.floor(hash(slate, row, y > 0 ? 1 : 0, 44) * 3)] ?? 0;
    }
    if ((x + 100 + (row % 2) * 4) % 8 < VOXEL) return look.gap;
    return roof[Math.floor(hash(slate, row, y > 0 ? 1 : 0, 44) * 3)] ?? 0;
  });

  // Chimney, on the far slope so it stands clear of the ridge.
  m.fill(
    (vx, vy, z) => {
      const [x, y] = [vx - chimney[0], vy - chimney[1]];
      if (x < -6 || x >= 6 || y < -6 || y >= 6 || z < WALL + 20 || z >= top - 1) return null;
      const [brick, other, joint] = look.stoneChimney
        ? [0xa8a196, 0x98918a, 0x7f7972]
        : [0xa98474, 0x9a7566, 0x7d6a62];
      if (z >= top - 6) return x > -4 && x < 3 && y > -4 && y < 3 && z > top - 5 ? -1 : 0x8a817a;
      if (x < -5 || x >= 5 || y < -5 || y >= 5) return null;
      return z % 4 < VOXEL ? joint : hash((vx + vy) >> 2, z >> 2, 0, 45) > 0.5 ? brick : other;
    },
    [chimney[0] - 6, chimney[0] + 6, chimney[1] - 6, chimney[1] + 6, WALL + 20, top],
  );

  // Door: a round-topped plank door in a timber frame, with a step.
  m.fill(
    (x, y, z) => {
      const across = Math.abs(x + MID);
      if (y >= HY && y < HY + 6 && across < 13 && z < 3) return 0xb3aaa0;
      if (y < HY - 2 || y >= HY + 1 || z < 3) return null;
      const arch = look.square ? Math.max(across, z - 24) : length(across, Math.max(0, z - 25));
      if (arch < 8.5) {
        if (y >= HY) return -1;
        if (look.square && z >= 21 && z < 30 && across < 5.5)
          return across < 0.6 || across > 4.7 || z < 22 || z >= 29 ? door[1] : 0x9fd6e0;
        if (x >= 5 && x < 6 && z >= 17 && z < 19) return 0xf2cf63;
        return (x + 20) % 4 < VOXEL ? door[1] : door[0];
      }
      return arch < 11 ? TIMBER : null;
    },
    [-13, 13, HY - 2, HY + 6, 0, 40],
  );

  // A roof over the door, on two brackets.
  if (look.hood)
    m.fill(
      (x, y, z) => {
        const [across, out] = [Math.abs(x + MID), y - HY];
        if (out < 0 || out >= 9 || across >= 14) return null;
        const over = z - 41 + out * 0.6;
        if (over >= 0 && over < 2)
          return across > 12.5 ? look.edge : (roof[((x + 64) % 3) | 0] ?? 0);
        return across > 11 && across < 12.5 && over < 0 && over > out - 8 ? TIMBER : null;
      },
      [-14, 14, HY, HY + 9, 24, 44],
    );

  if (look.dormer !== undefined) {
    const [at, face] = [look.dormer, HY - 5];
    m.fill(
      (vx, y, z) => {
        const x = Math.abs(vx - at + MID);
        if (y < 0 || y >= face + 3 || x >= 12) return null;
        const over = z - (WALL + 32 - x * 0.9);
        if (over >= 0 && over < 2.5) return x < 1.5 ? look.ridge : (roof[(y >> 2) % 3] ?? 0);
        if (over >= 0 || x >= 9 || y >= face || z < roofAt(y)) return null;
        return x > 7.5 ? beamed : plaster[0];
      },
      [look.dormer - 13, look.dormer + 13, 0, HY, WALL, WALL + 36],
    );
  }

  // Windows, and one in the gable for each floor.
  const frame = look.frame ?? 0xf8f2e2;
  /** How far past its glass a spot is: above nothing is the frame, above two the wall. */
  const beyond = (along: number, up: number) => {
    const square = Math.max(Math.abs(along) - 6, -6 - up, up - 6.5);
    if (look.panes === "round") return length(along, up) - 6.5;
    if (look.panes === "arched" && up > 0) return length(along, up) - 6.5;
    return square;
  };
  const glass = (along: number, up: number) => {
    if (beyond(along, up) > 0) return frame;
    if (look.panes === "lattice") {
      const cross = [along + up, along - up].some((v) => Math.abs(((v + 60) % 5) - 2.5) > 2.1);
      if (cross) return frame;
    } else if (Math.abs(along) < 1 || Math.abs(up) < 1) return frame;
    return (up > 1 ? 0x9fd6e0 : 0x79b9cc) | SHINES;
  };
  const fits = (along: number, up: number) =>
    look.panes === "round" || (look.panes === "arched" && up > 0)
      ? beyond(along, up) <= 2
      : Math.abs(along) < 8 && up >= -8 && up < 9;
  const pane = (along: number, up: number, proud: boolean) =>
    proud && beyond(along, up) <= 0 ? -1 : glass(along, up);
  const blooms = look.blooms ?? [0xf2c14e, 0xe7657a, 0xfbf3ea];
  const inBox = [...blooms, 0x5fa04a, 0x5fa04a];
  m.fill((x, y, z) => {
    if (y >= HY - 1 && y < HY + 5)
      for (const [cx, cz] of windows) {
        const [along, up] = [x - cx + MID, z - cz];
        if (y < HY + 1 && fits(along, up)) return pane(along, up, y >= HY);
        if (cz > 30 || look.planks || !blooms.length) continue;
        if (Math.abs(along) < 9 && y >= HY && z >= 10 && z < 18) {
          if (z < 14) return 0x8c5f3c;
          if (hash(x, y, z, 46) > 0.45) return inBox[Math.floor(hash(x, y, z, 47) * 5)] ?? 0;
        }
      }
    // Either gable may be the one that shows, once the house is turned.
    const out = Math.abs(x + MID);
    if (out >= HX - 1 && out < HX + 1)
      for (const cz of [23, 51, 79].slice(0, floors)) {
        const [along, up] = [y - HY / 2 + 1 + MID, z - cz];
        if (fits(along, up)) return pane(along, up, out >= HX);
      }
    if (look.dormer !== undefined && y >= HY - 6 && y < HY - 4) {
      const [along, up] = [x - look.dormer + MID, z - WALL - 17];
      if (Math.max(Math.abs(along), Math.abs(up)) < 5.5) {
        if (Math.max(Math.abs(along), Math.abs(up)) > 4) return frame;
        return y >= HY - 5 ? -1 : Math.abs(along) < 0.6 ? frame : 0x9fd6e0;
      }
    }
    return null;
  });

  const { shutters, climber } = look;
  if (shutters !== undefined)
    m.fill(
      (x, y, z) => {
        if (y < HY || y >= HY + 1) return null;
        for (const [cx, cz] of windows) {
          const [along, up] = [Math.abs(x - cx + MID), z - cz];
          if (along < 8 || along >= 11.5 || up < -7 || up >= 8) continue;
          // Only where it would cover neither the door nor the next window.
          const middle = cx + Math.sign(x - cx + MID) * 9.75;
          if (Math.abs(middle) < 12 && z < 38) continue;
          if (windows.some(([ox, oz]) => oz === cz && ox !== cx && Math.abs(ox - middle) < 10))
            continue;
          return z % 2.5 < VOXEL ? darker(shutters) : shutters;
        }
        return null;
      },
      [-HX, HX, HY, HY + 1, 0, WALL],
    );

  if (climber)
    m.fill((x, y, z) => {
      const out = Math.max(y - HY, Math.abs(x + MID) - HX);
      if (out < 0 || out >= 2.5 || y < HY - 9 || z >= WALL - 2) return null;
      const far =
        x * climber.side < 0 ? 99 : HX - Math.min(HX, Math.abs(x + MID)) + (HY - Math.min(HY, y));
      const edge = 5 + noise(x + 99, y + 99, z, 7, 67) * 17 - z * 0.09;
      if (far > edge || out > hash(x * 2, y * 2 + z * 2, z * 2, 68) * 3) return null;
      if (Math.abs(x + MID) < 12 && z < 37) return null;
      if (y >= HY && windows.some(([cx, cz]) => Math.abs(x - cx + MID) < 8 && Math.abs(z - cz) < 9))
        return null;
      if (climber.rose !== null && hash(x >> 1, y >> 1, z >> 1, 69) > 0.88) return climber.rose;
      return [0x4c8a45, 0x5a9b4d, 0x3f7a3e][Math.floor(hash(x, y, z, 73) * 3)] ?? 0;
    });
  return m;
}
