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
import type { World } from "./world/world";

/** How much open sea is drawn around the island; past it is the same blue, without waves. */
const SEA = 14;

const emptyScene = (): Scene => ({
  still: new Batch(),
  things: new Batch(),
  thingShadows: new Batch(),
  moving: new Batch(),
  movingShadows: new Batch(),
  followed: new Batch(),
  lamps: new Batch(),
  shining: new Batch(),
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
  for (const batch of [scene.things, scene.thingShadows, scene.lamps, scene.shining]) batch.clear();
  const stand = (sprite: string, x: number, y: number, level: number, shadow = true) => {
    const at = project(x, y, level);
    const depth = Math.round((x + y) * UNITS);
    const batch = sprite === "glowcaps" ? scene.shining : scene.things;
    batch.add(atlas.get(sprite), at.x, at.y, depth);
    if (shadow) scene.thingShadows.add(atlas.get(`${sprite}.shadow`), at.x, at.y, depth);
  };
  const glow = (x: number, y: number, z: number, ground: boolean) => {
    const at = project(x, y, z);
    const depth = Math.round((x + y) * UNITS);
    const lay = (sprite: string, nearer: number) =>
      scene.lamps.add(atlas.get(sprite), Math.round(at.x), Math.round(at.y), depth + nearer);
    if (ground) for (const i of [0, 1, 2]) lay(`glow.${i}`, 6);
    else for (const nearer of [12, 13]) lay("halo", nearer);
  };
  for (const prop of world.props) {
    stand(prop.sprite, prop.x, prop.y, prop.level, !/^(flowers|tuft|ship)/.test(prop.sprite));
    if (prop.sprite !== "lamp") continue;
    glow(prop.x, prop.y, prop.level, true);
    glow(prop.x, prop.y, prop.level + 36 / (UNITS / 2), false);
  }
  for (const building of BUILDINGS) {
    const tile = world.tile(Math.floor(building.x), Math.floor(building.y));
    const level = tile.kind === "land" ? tile.level : 0;
    for (const { x, y, z } of lightsOf(building)) glow(x, y, level + z / (UNITS / 2), false);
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

export function buildRoomScene(room: Room, atlas: Atlas): Scene {
  const scene = emptyScene();
  layRoom(scene, room, atlas);
  return scene;
}

/** The floor, the walls round it and everything in it, laid again whenever any of it changes. */
export function layRoom(scene: Scene, room: Room, atlas: Atlas): void {
  for (const batch of [scene.still, scene.things, scene.thingShadows, scene.lamps]) batch.clear();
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
    for (const { side, low } of walls)
      lay(`${of}.${side}${low ? ".low" : (x + y) % 2 ? "" : ".window"}`, x, y);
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
    const flame = place(fx, fy, (out ? 11 : 32) / (UNITS / 2));
    for (const nearer of [12, 13])
      scene.lamps.add(atlas.get("halo"), flame.x, flame.y, flame.depth + nearer);
    const pool = place(fx, fy, 0);
    for (const nearer of [6, 7])
      scene.lamps.add(atlas.get("glow.0"), pool.x, pool.y, pool.depth + nearer);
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
