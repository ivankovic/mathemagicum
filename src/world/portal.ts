// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * A round hole in the air with somewhere else on the other side of it. It opens beside her, she
 * steps in, and it widens until there is nothing to be seen but the place she has come to.
 */

import type { Point } from "./iso";
import type { Walker } from "./walker";
import type { World } from "./world";

/** How long each part of it takes, in seconds. */
const OPENING = 0.45;
/** Long enough to see where it goes. */
const LOOKING = 0.6;
const WIDENING = 0.6;
/** How far off it opens, in tiles. */
const BESIDE = 1.3;

export interface Spot extends Point {
  z: number;
}

/** Slow at both ends. */
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** A little too far, and back. */
const springy = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

export class Portal {
  private age = 0;
  /** When she went in, by its own age. */
  private entered = Number.POSITIVE_INFINITY;
  private stepping = false;

  constructor(
    /** The ground under it, on this side and on the other. */
    readonly here: Spot,
    readonly there: Spot,
  ) {}

  /** How much of its full size it is, before it widens. */
  get size(): number {
    return Math.max(0, springy(Math.min(1, this.age / OPENING)));
  }

  /** How much of the way it has widened, 0 to 1. */
  get widened(): number {
    return smooth(Math.min(1, Math.max(0, (this.age - this.entered) / WIDENING)));
  }

  /** Whether she is on the other side. */
  get passed(): boolean {
    return this.age >= this.entered;
  }

  /** The answer is what has just happened, if anything has. */
  update(seconds: number, mage: Walker): "reached" | "done" | null {
    this.age += seconds;
    if (this.passed) return this.age >= this.entered + WIDENING ? "done" : null;
    if (this.age < OPENING + LOOKING) return null;
    if (!this.stepping) {
      this.stepping = true;
      mage.stepTo(this.here);
    }
    return mage.travelling ? null : "reached";
  }

  /** Put her on the other side, where she stands just as she did on this one. */
  pass(mage: Walker): void {
    this.entered = this.age;
    mage.appear(this.there);
  }
}

/**
 * Where beside her there is room for one: to her right if possible, then her left, then wherever
 * there is, and rather not where something nearer would hide it. In a very tight spot it is where
 * she stands already.
 */
export function besideHer(world: World, mage: Spot): Spot {
  let [best, least] = [mage, Number.POSITIVE_INFINITY];
  for (let i = 0; i < 16; i++) {
    // A turn on the screen: 0 is to the right, and up is away.
    const turn = (i / 16) * Math.PI * 2;
    const [right, away] = [Math.cos(turn), Math.sin(turn)];
    const x = mage.x + ((right - away) / Math.SQRT2) * BESIDE;
    const y = mage.y + ((-right - away) / Math.SQRT2) * BESIDE;
    if (!isClear(world, mage, { x, y })) continue;
    let cost = (right < 0 ? 1.1 - Math.abs(right) : 1 - right) + (away < 0 ? 0.5 : 0);
    for (let near = 1; near <= 3; near++)
      if (!world.isOpen(Math.floor(x + near), Math.floor(y + near))) cost += 1;
    if (cost < least - 1e-9) [best, least] = [{ x, y, z: mage.z }, cost];
  }
  return { x: best.x, y: best.y, z: best.z };
}

/** Whether it is a straight walk there, all on the level. */
function isClear(world: World, from: Spot, to: Point): boolean {
  const steps = 26;
  let last: Point = from;
  for (let i = 1; i <= steps; i++) {
    const share = i / steps;
    const at = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
    if (!world.canStep(last, at) || world.heightAt(at.x, at.y) !== from.z) return false;
    last = at;
  }
  return true;
}
