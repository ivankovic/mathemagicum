// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Turns the world's rules into sprites. */

import type { Atlas } from "./engine/atlas";
import { Batch, type Scene } from "./engine/renderer";
import { BUILDINGS, lightsOf } from "./world/buildings";
import { DETAIL, LEVEL, UNITS, project } from "./world/iso";
import { FIRES, FRONT, type Piece, type Room, TINTED, isFixture, middleOf } from "./world/room";
import {
  cliffSprite,
  cliffsAt,
  foamSprite,
  layersOf,
  patchOf,
  shoreAt,
  shoreSprite,
} from "./world/terrain";
import type { Walker } from "./world/walker";
import { giveOf, lagAt } from "./world/wind";
import type { World } from "./world/world";

/**
 * What a lamp gives off, a fire, and the caps that glow in the grove. The first
 * two take some of the night's blue away, or on stone they would come out pink.
 */
const LAMPLIGHT = [0.76, 0.56, -0.12] as const;
const FIRELIGHT = [0.8, 0.44, -0.12] as const;
const CAPLIGHT = [0.04, 0.42, 0.4] as const;

/** How much open sea is drawn around the island; past it is the same blue, without waves. */
const SEA = 14;

const emptyScene = (): Scene => ({
  still: new Batch(),
  things: new Batch(),
  thingShadows: new Batch(),
  moving: new Batch(),
  movingShadows: new Batch(),
  followed: new Batch(),
  halos: new Batch(),
  lamps: [],
  beams: [],
  shining: new Batch(),
  glowing: new Batch(),
  glints: [],
  signs: new Batch(),
});

export function buildScene(world: World, atlas: Atlas): Scene {
  const scene = emptyScene();
  for (let row = -SEA; row < world.size + SEA; row++)
    for (let col = -SEA; col < world.size + SEA; col++) {
      const tile = world.tile(col, row);
      const depth = (col + row) * UNITS;
      const lay = (name: string, level: number) => {
        const at = project(col, row, level);
        scene.still.add(atlas.get(name), at.x, at.y, depth);
      };
      const layCliffs = () => {
        for (const cliff of cliffsAt(world, col, row)) lay(cliffSprite(cliff), cliff.level);
      };
      const patch = patchOf(col, row);
      if (tile.kind === "water" || tile.kind === "bridge") {
        lay(`water.${patch}`, 1);
        const shore = shoreAt(world, col, row);
        if (shore) {
          lay(foamSprite(shore), 1);
          lay(shoreSprite(shore), 1);
        }
        layCliffs();
        if (tile.kind === "bridge") lay(tile.along ? "bridge.x" : "bridge", tile.level);
        continue;
      }

      if (world.soil.has(col + row * world.size)) lay("soil", tile.level);
      else lay(`grass.${patch}`, tile.level);
      const kinds = [world.corner(col, row), world.corner(col + 1, row)];
      kinds.push(world.corner(col, row + 1), world.corner(col + 1, row + 1));
      // Open ground differs from tile to tile; setts all follow on from each other.
      for (const { kind, mask } of layersOf(kinds.map((k) => k.charAt(0)).join("")))
        lay(
          `ground.${kind}.${mask}${mask === 15 && kind !== "paved" ? `.${patch}` : ""}`,
          tile.level,
        );
      if (tile.kind === "stairs") lay(`stairs.${tile.towards === "-x" ? 0 : 1}`, tile.level);

      layCliffs();
    }
  layThings(scene, world, atlas);
  return scene;
}

/** Everything standing on the ground. Done again whenever `world.version` moves. */
export function layThings(scene: Scene, world: World, atlas: Atlas): void {
  for (const batch of [scene.things, scene.thingShadows, scene.halos, scene.shining]) batch.clear();
  scene.lamps = [];
  const stand = (sprite: string, x: number, y: number, level: number, shadow = true) => {
    const at = project(x, y, level);
    const depth = Math.round((x + y) * UNITS);
    const batch = sprite === "glowcaps" ? scene.shining : scene.things;
    const sway = { give: giveOf(sprite), lag: lagAt(at.x, at.y) };
    batch.add(atlas.get(sprite), at.x, at.y, depth, undefined, sway);
    if (!shadow) return;
    const cast = atlas.get(`${sprite}.shadow`);
    scene.thingShadows.add(cast, at.x, at.y, depth, undefined, { ...sway, flat: true });
  };
  for (const prop of world.props) {
    stand(prop.sprite, prop.x, prop.y, prop.level, !/^(flowers|tuft|ship)/.test(prop.sprite));
    const at = { x: prop.x * UNITS, y: prop.y * UNITS };
    const ground = (prop.level * UNITS) / 2;
    if (prop.sprite === "glowcaps")
      scene.lamps.push({ ...at, z: ground + 16, reach: 44, color: CAPLIGHT, wild: true });
    if (prop.sprite !== "lamp") continue;
    scene.lamps.push({ ...at, z: ground + 37, reach: 104, color: LAMPLIGHT });
    const flame = place(prop.x, prop.y, prop.level + 36 / (UNITS / 2));
    scene.halos.add(atlas.get("halo"), flame.x, flame.y, flame.depth + 12);
  }
  for (const building of BUILDINGS) {
    const tile = world.tile(Math.floor(building.x), Math.floor(building.y));
    const level = tile.kind === "land" ? tile.level : 0;
    // Light falls out of the windows by the ground; those higher up only shine.
    for (const { x, y, z } of lightsOf(building)) {
      if (z > 30) continue;
      // A little way out from the glass, or it would only light the wall it is in.
      const out = 9;
      const [dx, dy] = building.turn ? [out, 0] : [0, out];
      scene.lamps.push({
        ...{ x: x * UNITS + dx, y: y * UNITS + dy, z: (level * UNITS) / 2 + z },
        ...{ reach: 52, color: LAMPLIGHT },
      });
    }
  }
  for (const { col, row, crop, stage } of world.allPlants()) {
    const tile = world.tile(col, row);
    const level = tile.kind === "land" ? tile.level : 0;
    if (!world.soil.has(col + row * world.size)) {
      const at = project(col, row, level);
      scene.things.add(atlas.get("soil"), at.x, at.y, (col + row) * UNITS);
    }
    stand(`crop.${crop}.${stage}`, col + 0.5, row + 0.5, level, stage > 0);
  }
}

/** Furniture that stands as high as a window. */
const TALL: readonly string[] = ["shelf", "clock", "stove"];

export function buildRoomScene(room: Room, atlas: Atlas): Scene {
  const scene = emptyScene();
  layRoom(scene, room, atlas);
  return scene;
}

/** The floor, the walls round it and everything in it, laid again whenever any of it changes. */
export function layRoom(scene: Scene, room: Room, atlas: Atlas): void {
  for (const batch of [scene.still, scene.things, scene.thingShadows, scene.halos]) batch.clear();
  [scene.lamps, scene.beams] = [[], []];
  const lay = (name: string, col: number, row: number) => {
    const at = project(col, row, 0);
    scene.still.add(atlas.get(name), at.x, at.y, (col + row) * UNITS);
  };
  lay("mat", room.mat.x, room.mat.y);
  for (const { x, y } of room.squares()) {
    lay(
      `${room.style === "stone" ? "flags" : room.dark ? "boards.dark" : "boards"}.${x % 2}.${y % 2}`,
      x,
      y,
    );
    const of = room.style === "home" ? "wall" : `wall.${room.style}`;
    const walls = room.wallsOf(x, y);
    for (const { side, low } of walls) {
      const window = !low && (x + y) % 2 === 0;
      lay(`${of}.${side}${low ? ".low" : window ? ".window" : ""}`, x, y);
      // No sun comes past anything tall that stands before the glass.
      if (!window || TALL.includes(room.pieceAt(x, y)?.name ?? "")) continue;
      const [wall, along] = side ? [y, x] : [x, y];
      scene.beams.push({ side, wall: wall * UNITS, along: (along + 0.5) * UNITS });
    }
    if (walls.length === 2) lay(`${of}.corner${walls.some((w) => w.low) ? ".low" : ""}`, x, y);
  }
  if (room.rug) lay(`rug.${room.rug.kind}`, room.rug.x + 1, room.rug.y + 1);
  for (const piece of room.pieces) {
    const { x, y } = middleOf(piece);
    const at = project(x, y, 0);
    const depth = Math.round((x + y) * UNITS);
    const sprite = pieceSprite(piece);
    scene.things.add(atlas.get(sprite), at.x, at.y, depth);
    scene.thingShadows.add(atlas.get(`${sprite}.shadow`), at.x, at.y, depth);
    if (!piece.lit || !FIRES.includes(piece.name)) continue;
    // The lamp glows all round; the stove at its door, when that can be seen.
    const front = FRONT[piece.turn] ?? { x: 0, y: 0 };
    const out = piece.name === "stove" ? 11 / UNITS : 0;
    if (out && piece.turn > 1) continue;
    const [fx, fy] = [x + front.x * out, y + front.y * out];
    const high = out ? 11 : 32;
    const flame = place(fx, fy, high / (UNITS / 2));
    scene.halos.add(atlas.get("halo"), flame.x, flame.y, flame.depth + 12);
    const [reach, color] = out ? [74, FIRELIGHT] : [110, LAMPLIGHT];
    scene.lamps.push({ x: fx * UNITS, y: fy * UNITS, z: high, reach, color });
  }
}

export const pieceSprite = (piece: Pick<Piece, "name" | "turn" | "tint">): string =>
  isFixture(piece.name)
    ? piece.name
    : `${piece.name}.${piece.turn}${piece.tint && TINTED.includes(piece.name) ? `.${piece.tint}` : ""}`;

/** Rounded to whole art pixels, with the depth that belongs to the pixel landed on. */
export function place(x: number, y: number, z: number) {
  const at = project(x, y, z);
  const height = Math.round(z * LEVEL);
  const [px, py] = [Math.round(at.x), Math.round(at.y)];
  return { x: px, y: py, depth: Math.floor((2 * (py + height)) / DETAIL) };
}

/** As much of a walker as it takes to draw one. */
export type Figure = Pick<Walker, "x" | "y" | "z" | "facing" | "walking" | "frame">;

export const pose = (who: Figure): string => (who.walking ? `walk.${who.frame}` : "idle");

interface Shown {
  followed?: boolean;
  /** What they are doing, if not just standing or walking. */
  as?: string;
  /** What is on the ground under them; nothing, on water. */
  shadow?: string | null;
  /** How far off the ground they have jumped, in pixels. */
  up?: number;
}

/** Somebody on their feet, a whisker nearer than their ground so they never sink into it. */
export function addPerson(
  scene: Scene,
  atlas: Atlas,
  id: string,
  who: Figure,
  { followed = false, as = pose(who), shadow = "person.shadow", up = 0 }: Shown = {},
): void {
  const at = place(who.x, who.y, who.z);
  const batch = followed ? scene.followed : scene.moving;
  batch.add(atlas.get(`${id}.${who.facing}.${as}`), at.x, at.y - up, at.depth + 5);
  if (shadow) scene.movingShadows.add(atlas.get(shadow), at.x, at.y, at.depth + 4);
}
