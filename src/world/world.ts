// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The world as rules: how high the ground is, what it is made of, what is in
 * the way. It knows nothing about sprites or the screen.
 */

import type { Crop } from "../spells/spellbook";
import { type Point, unproject } from "./iso";
import { PEAK, cliffsAt, shoreAt } from "./terrain";

export type Tile =
  | { kind: "land"; level: number }
  | { kind: "water" }
  /** Climbs from `level` at its near edge to `level + 1` towards -x or -y. */
  | { kind: "stairs"; level: number; towards: "-x" | "-y" }
  /** Planks, with rails along the way they go: y unless it says x. */
  | { kind: "bridge"; level: number; along?: "x" };

/** What lies on the ground. The first letters are its names in the art. */
export type Ground = "grass" | "dirt" | "sand" | "paved" | "rock" | "frost";

export interface Prop {
  /** The sprite's name in the atlas. */
  sprite: string;
  x: number;
  y: number;
  level: number;
  /** It grew here by itself, so the taking-away spell may take it. */
  clearable?: boolean;
  /** Flat enough to be dug under. */
  trodden?: boolean;
}

/** 0 a seedling, 1 growing, 2 ripe. */
export const RIPE = 2;

export interface Plant {
  crop: Crop;
  stage: number;
}

export interface Obstacle extends Point {
  radius: number;
}

/** Half the width of a walker, in tiles. */
export const WALKER = 0.24;
/** The biggest change of height, in levels, that is a slope rather than a cliff. */
const CLIMB = 0.45;

export class World {
  readonly tiles: Tile[];
  /** Per tile *corner*, so `(size + 1)` squared of them. */
  readonly ground: Ground[];
  readonly soil = new Set<number>();
  readonly props: Prop[] = [];
  private readonly plants = new Map<number, Plant>();
  /** Where there is something that works by light. */
  private readonly taken = new Set<number>();
  /** Which prop can be cleared from which tile, as of version `indexed`. */
  private readonly clearables = new Map<number, Prop>();
  /** The tiles with something standing on them, as of then too. */
  private readonly standing = new Set<number>();
  private indexed = -1;
  /** Goes up whenever something that stands still has changed. */
  version = 0;
  readonly spawn: Point = { x: 0, y: 0 };
  private readonly solid = new Set<number>();
  private readonly obstacles = new Map<number, Obstacle[]>();

  constructor(readonly size: number) {
    this.tiles = Array.from({ length: size * size }, () => ({ kind: "water" }));
    this.ground = Array.from({ length: (size + 1) ** 2 }, () => "grass");
  }

  tile(col: number, row: number): Tile {
    if (col < 0 || row < 0 || col >= this.size || row >= this.size) return { kind: "water" };
    return this.tiles[col + row * this.size] ?? { kind: "water" };
  }

  setTile(col: number, row: number, tile: Tile): void {
    this.tiles[col + row * this.size] = tile;
  }

  corner(col: number, row: number): Ground {
    return this.ground[col + row * (this.size + 1)] ?? "grass";
  }

  setCorner(col: number, row: number, ground: Ground): void {
    this.ground[col + row * (this.size + 1)] = ground;
  }

  /** Nothing may stand anywhere on this tile. */
  block(col: number, row: number): void {
    this.solid.add(col + row * this.size);
  }

  isBlocked(col: number, row: number): boolean {
    return this.solid.has(col + row * this.size);
  }

  obstacleAt(col: number, row: number): boolean {
    return this.obstacles.has(col + row * this.size);
  }

  /** Something round standing in a tile, which can be walked past but not through. */
  addObstacle(obstacle: Obstacle): void {
    const key = Math.floor(obstacle.x) + Math.floor(obstacle.y) * this.size;
    this.obstacles.set(key, [...(this.obstacles.get(key) ?? []), obstacle]);
  }

  /** Thousands of things stand about, and these are asked of many tiles every frame. */
  private index(): void {
    if (this.indexed === this.version) return;
    this.indexed = this.version;
    this.clearables.clear();
    this.standing.clear();
    for (const p of this.props) {
      const key = Math.floor(p.x) + Math.floor(p.y) * this.size;
      if (p.clearable) this.clearables.set(key, p);
      if (!p.trodden) this.standing.add(key);
    }
  }

  /** What grew on this tile and stands in the way, if anything does. */
  clearableAt(col: number, row: number): Prop | undefined {
    this.index();
    return this.clearables.get(col + row * this.size);
  }

  plantAt(col: number, row: number): Plant | undefined {
    return this.plants.get(col + row * this.size);
  }

  *allPlants(): Generator<Plant & { col: number; row: number }> {
    for (const [key, plant] of this.plants)
      yield { ...plant, col: key % this.size, row: Math.floor(key / this.size) };
  }

  /** Level ground with nothing on it, whatever it is made of. */
  isFree(col: number, row: number): boolean {
    if (this.tile(col, row).kind !== "land" || !this.isOpen(col, row)) return false;
    this.index();
    const key = col + row * this.size;
    return !this.plants.has(key) && !this.taken.has(key) && !this.standing.has(key);
  }

  /** Stand something on a tile that is free. */
  occupy(col: number, row: number): void {
    this.taken.add(col + row * this.size);
    this.addObstacle({ x: col + 0.5, y: row + 0.5, radius: 0.34 });
  }

  vacate(col: number, row: number): void {
    if (!this.taken.delete(col + row * this.size)) return;
    // There was nothing else on the tile, or it would not have been free.
    this.obstacles.delete(col + row * this.size);
  }

  /** A seed wants grass or dug earth, level and with nothing on it. */
  canPlant(col: number, row: number): boolean {
    if (this.tile(col, row).kind !== "land" || !this.isOpen(col, row)) return false;
    if (this.plantAt(col, row) || this.taken.has(col + row * this.size)) return false;
    const dug = this.soil.has(col + row * this.size);
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const)
      if (!dug && this.corner(col + dx, row + dy) !== "grass") return false;
    this.index();
    return !this.standing.has(col + row * this.size);
  }

  plant(col: number, row: number, crop: Crop, stage = 0): void {
    for (const p of this.props.filter((p) => Math.floor(p.x) === col && Math.floor(p.y) === row))
      this.props.splice(this.props.indexOf(p), 1);
    this.plants.set(col + row * this.size, { crop, stage });
    this.version++;
  }

  grow(col: number, row: number): boolean {
    const plant = this.plantAt(col, row);
    if (!plant || plant.stage >= RIPE) return false;
    plant.stage++;
    this.version++;
    return true;
  }

  /** Take whatever is growing here out of the ground, ripe or not. */
  uproot(col: number, row: number): Plant | undefined {
    const plant = this.plantAt(col, row);
    if (this.plants.delete(col + row * this.size)) this.version++;
    return plant;
  }

  /** Take away a crop, or a tree, a bush or a stone. */
  clear(col: number, row: number): boolean {
    if (this.uproot(col, row)) return true;
    const prop = this.clearableAt(col, row);
    if (!prop) return false;
    this.props.splice(this.props.indexOf(prop), 1);
    this.obstacles.delete(col + row * this.size);
    this.version++;
    return true;
  }

  /** The ripe crops of one kind that touch, starting from this tile, nearest first. */
  patch(col: number, row: number): Point[] {
    const crop = this.plantAt(col, row)?.crop;
    const found: Point[] = [];
    const seen = new Set<number>();
    const queue = [{ x: col, y: row }];
    for (let at = queue.shift(); at; at = queue.shift()) {
      const plant = this.plantAt(at.x, at.y);
      if (seen.has(at.x + at.y * this.size) || plant?.crop !== crop || plant?.stage !== RIPE)
        continue;
      seen.add(at.x + at.y * this.size);
      found.push(at);
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const)
        queue.push({ x: at.x + dx, y: at.y + dy });
    }
    return found;
  }

  /** The nearest tile middle to a point that somebody can stand on. */
  nearestOpen(at: Point): Point {
    let best = this.spawn;
    let least = Number.POSITIVE_INFINITY;
    for (let row = 0; row < this.size; row++)
      for (let col = 0; col < this.size; col++) {
        const distance = Math.hypot(col + 0.5 - at.x, row + 0.5 - at.y);
        if (distance < least && this.isOpen(col, row))
          [best, least] = [{ x: col + 0.5, y: row + 0.5 }, distance];
      }
    return best;
  }

  /** The height of the ground, in levels, or null where there is none to stand on. */
  heightAt(x: number, y: number): number | null {
    const [col, row] = [Math.floor(x), Math.floor(y)];
    const tile = this.tile(col, row);
    if (tile.kind === "water" || this.isBlocked(col, row)) return null;
    if (tile.kind !== "stairs") return tile.level;
    return tile.level + 1 - (tile.towards === "-x" ? x - col : y - row);
  }

  /** Whether a walker standing at `from` can stand at `to`, a short step away. */
  canStep(from: Point, to: Point): boolean {
    const before = this.heightAt(from.x, from.y);
    const here = this.heightAt(to.x, to.y);
    if (here === null) return false;
    if (before !== null && Math.abs(here - before) > CLIMB) return false;
    for (const [dx, dy] of [
      [WALKER, 0],
      [-WALKER, 0],
      [0, WALKER],
      [0, -WALKER],
    ] as const) {
      const edge = this.heightAt(to.x + dx, to.y + dy);
      if (edge === null || Math.abs(edge - here) > CLIMB) return false;
    }
    const [col, row] = [Math.floor(to.x), Math.floor(to.y)];
    for (let r = row - 1; r <= row + 1; r++)
      for (let c = col - 1; c <= col + 1; c++)
        for (const o of this.obstacles.get(c + r * this.size) ?? []) {
          const distance = Math.hypot(to.x - o.x, to.y - o.y);
          // Already too close is allowed as long as it is on the way out.
          if (distance < o.radius + WALKER && distance <= Math.hypot(from.x - o.x, from.y - o.y))
            return false;
        }
    return true;
  }

  /** Whether the middle of a tile is somewhere to stand. */
  isOpen(col: number, row: number): boolean {
    return this.heightAt(col + 0.5, row + 0.5) !== null && !this.obstacleAt(col, row);
  }

  /**
   * The ground under a point of the projected world. High ground hides what is
   * behind it, so the highest level that has a tile there is the one seen.
   */
  pick(sx: number, sy: number): Point | null {
    for (let z = PEAK; z >= 0; z -= 0.5) {
      const at = unproject(sx, sy, z);
      const tile = this.tile(Math.floor(at.x), Math.floor(at.y));
      // Land spills over its edges into the tiles below; a tap there means its rim.
      const [col, row] = [Math.floor(at.x), Math.floor(at.y)];
      if (cliffsAt(this, col, row).some((cliff) => cliff.level + 1 === z)) return at;
      if (tile.kind === "water") {
        if (z === 1 && shoreAt(this, col, row)) return at;
        continue;
      }
      const surface = tile.kind === "stairs" ? tile.level + 0.5 : tile.level;
      if (surface === z) return at;
    }
    return null;
  }
}
