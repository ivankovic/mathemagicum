// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { type Point, facingOf } from "./iso";
import { findPath } from "./path";
import type { World } from "./world";

/** The longest single step tried, in tiles, so a slow frame cannot jump a cliff. */
const STRIDE = 0.05;
const FRAMES_PER_TILE = 4.2;

/** As much of a place as it takes to walk about in it. */
export type Ground = Pick<World, "size" | "heightAt" | "canStep" | "isOpen">;

/** Somebody on foot: steered by hand, or following a path to where they were sent. */
export class Walker {
  x: number;
  y: number;
  z: number;
  facing = 1;
  walking = false;
  private route: Point[] = [];
  private travelled = 0;

  constructor(
    /** Where they are: outdoors, or in a room. */
    public world: Ground,
    at: Point,
    /** Tiles per second. */
    private readonly speed = 3.1,
    /** Pictures of its walk to a tile: more, for shorter legs. */
    private readonly paces = FRAMES_PER_TILE,
  ) {
    this.x = at.x;
    this.y = at.y;
    this.z = world.heightAt(at.x, at.y) ?? 0;
  }

  /** Set off for a place; the answer is where the walk will actually end, or null for nowhere. */
  sendTo(goal: Point, limit?: number): Point | null {
    this.route = findPath(this.world, this, goal, limit);
    return this.route.at(-1) ?? null;
  }

  /** Set off straight for somewhere close by, to exactly there. */
  stepTo(goal: Point): void {
    this.route = [{ x: goal.x, y: goal.y }];
  }

  stop(): void {
    this.route = [];
  }

  /** Be somewhere else at once. */
  appear(at: Point): void {
    this.stop();
    this.x = at.x;
    this.y = at.y;
    this.z = this.world.heightAt(at.x, at.y) ?? 0;
  }

  turnTo(at: Point): void {
    this.facing = facingOf(at.x - this.x, at.y - this.y);
  }

  get travelling(): boolean {
    return this.route.length > 0;
  }

  /** Which picture of the walk cycle this moment is. */
  get frame(): number {
    return Math.floor(this.travelled * this.paces) % 8;
  }

  /** `steer` is a ground direction from the keyboard; steering abandons any route. */
  update(seconds: number, steer: Point): void {
    const steering = steer.x !== 0 || steer.y !== 0;
    if (steering) this.route = [];
    const start = { x: this.x, y: this.y };
    let left = this.speed * seconds;
    while (left > 1e-6) {
      const stride = Math.min(left, STRIDE);
      left -= stride;
      if (steering ? !this.slide(steer, stride) : !this.follow(stride)) break;
    }
    const moved = Math.hypot(this.x - start.x, this.y - start.y);
    this.walking = moved > 1e-4;
    this.travelled = this.walking ? this.travelled + moved : 0;
    if (steering) this.facing = facingOf(steer.x, steer.y);
    else if (this.walking) this.facing = facingOf(this.x - start.x, this.y - start.y);
  }

  private step(dx: number, dy: number): boolean {
    const to = { x: this.x + dx, y: this.y + dy };
    if (!this.world.canStep(this, to)) return false;
    this.x = to.x;
    this.y = to.y;
    this.z = this.world.heightAt(to.x, to.y) ?? this.z;
    return true;
  }

  /** Walk that way, or along whatever is in the way of it. */
  private slide(way: Point, stride: number): boolean {
    if (this.step(way.x * stride, way.y * stride)) return true;
    for (const turn of [0.5, -0.5, 1, -1]) {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const x = (way.x * cos - way.y * sin) * stride * cos;
      const y = (way.x * sin + way.y * cos) * stride * cos;
      if (this.step(x, y)) return true;
    }
    return false;
  }

  private follow(stride: number): boolean {
    const next = this.route[0];
    if (!next) return false;
    const [dx, dy] = [next.x - this.x, next.y - this.y];
    const distance = Math.hypot(dx, dy);
    const share = Math.min(1, stride / (distance || 1));
    if (
      distance > 1e-6 &&
      !this.step(dx * share, dy * share) &&
      !this.slide({ x: dx / distance, y: dy / distance }, stride)
    ) {
      this.route = [];
      return false;
    }
    if (distance <= stride) this.route.shift();
    return true;
  }
}
