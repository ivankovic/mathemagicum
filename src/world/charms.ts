// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Things that work by light, one tile each, and the light that goes between them.
 *
 * Together they are logic that can be seen: a beam is yes and no beam is no. A moonbud
 * is not, a crystal is and, a prism is or, and a ring of them remembers. Light crosses
 * the island at once, but each of them takes a moment to make up its mind, which is
 * what lets a loop blink instead of being a contradiction.
 */

import type { Point } from "./iso";
import { FRONT } from "./room";
import type { World } from "./world";

export const CHARMS = [
  "spirit",
  "bloom",
  "mirror",
  "touch",
  "moonbud",
  "prism",
  "crystal",
  "skylily",
] as const;
export type CharmName = (typeof CHARMS)[number];
export const isCharm = (name: string | null): name is CharmName =>
  (CHARMS as readonly string[]).includes(name ?? "");

/** How many ways round each can be put. */
export const WAYS: Record<CharmName, number> = {
  ...{ spirit: 1, bloom: 4, mirror: 2, touch: 4, moonbud: 4, prism: 1, crystal: 4, skylily: 1 },
};

/** How far a beam goes, in tiles, before it is too faint. */
export const REACH = 14;
/** Seconds each takes to answer a change in the light. */
export const BLINK = 0.25;

export interface Charm extends Point {
  name: CharmName;
  /** Which way it shines, as `FRONT` has it; for a mirror, which way it leans. */
  turn: number;
  /** A touchstone's own light. */
  on: boolean;
  /** The ways light is coming in, as the turns it is travelling. */
  lit: ReadonlySet<number>;
  /** Until it can go off again. */
  wait: number;
}

/** Half a tile of beam, from its middle towards one side. */
export interface Ray extends Point {
  turn: number;
}

const back = (turn: number) => (turn + 2) % 4;
/** Where light goes from a mirror that leans one way or the other. */
const BOUNCE = [
  [1, 0, 3, 2],
  [3, 2, 1, 0],
] as const;

/** Whether a charm has what it takes to glow. */
export function glows({ name, on, lit }: Pick<Charm, "name" | "on" | "lit">, day: boolean) {
  if (name === "bloom") return day;
  if (name === "touch") return on;
  if (name === "moonbud") return !lit.size;
  return lit.size >= (name === "crystal" ? 2 : 1);
}

/** The ways a charm sends light. */
function shines(charm: Charm, day: boolean): number[] {
  if (charm.name === "spirit" || charm.name === "skylily" || charm.name === "mirror") return [];
  if (!glows(charm, day)) return [];
  if (charm.name !== "prism") return [charm.turn];
  // Every way but back where any of it came from.
  return [0, 1, 2, 3].filter((turn) => !charm.lit.has(back(turn)));
}

export class Charms {
  private readonly placed = new Map<number, Charm>();
  /** Where there is light now, for whoever draws it. */
  rays: Ray[] = [];
  /** Skylilies that have opened since this was last emptied. */
  opened: Charm[] = [];
  /** Whether the blooms have the sun. */
  day = true;
  private behind = 0;

  constructor(private readonly world: World) {}

  get all(): Iterable<Charm> {
    return this.placed.values();
  }

  at(x: number, y: number): Charm | undefined {
    return this.placed.get(x + y * this.world.size);
  }

  place(name: CharmName, x: number, y: number, turn = 0): Charm | null {
    if (!this.world.isFree(x, y)) return null;
    const charm: Charm = { name, x, y, turn, on: false, lit: new Set(), wait: 0 };
    this.placed.set(x + y * this.world.size, charm);
    this.world.occupy(x, y);
    return charm;
  }

  remove(charm: Charm): void {
    this.placed.delete(charm.x + charm.y * this.world.size);
    this.world.vacate(charm.x, charm.y);
  }

  turn(charm: Charm): void {
    charm.turn = (charm.turn + 1) % WAYS[charm.name];
  }

  update(seconds: number): void {
    this.behind = Math.min(1, this.behind + seconds);
    for (; this.behind >= BLINK; this.behind -= BLINK) this.step();
  }

  /** All at once: each answers the light as it was a moment ago. */
  step(): void {
    const arriving = new Map<Charm, Set<number>>();
    const rays = new Map<number, Ray>();
    for (const charm of this.placed.values())
      for (const turn of shines(charm, this.day)) this.cast(charm, turn, arriving, rays);
    this.rays = [...rays.values()];
    for (const charm of this.placed.values()) {
      charm.lit = arriving.get(charm) ?? new Set();
      charm.wait = Math.max(0, charm.wait - BLINK);
      if (charm.name !== "skylily" || !charm.lit.size || charm.wait) continue;
      charm.wait = 4;
      this.opened.push(charm);
    }
  }

  private cast(
    from: Point,
    towards: number,
    arriving: Map<Charm, Set<number>>,
    rays: Map<number, Ray>,
  ): void {
    const { world } = this;
    const level = world.heightAt(from.x + 0.5, from.y + 0.5);
    const mark = (x: number, y: number, turn: number) =>
      rays.set((x + y * world.size) * 4 + turn, { x, y, turn });
    let [{ x, y }, turn, far] = [from, towards, 0];
    mark(x, y, turn);
    // Between mirrors it could go round for ever.
    for (let total = 0; total < REACH * 4; total++) {
      const { x: dx, y: dy } = FRONT[turn] as Point;
      [x, y] = [x + dx, y + dy];
      const charm = this.at(x, y);
      if (!charm && (++far > REACH || world.obstacleAt(x, y))) return;
      if (world.heightAt(x + 0.5, y + 0.5) !== level) return;
      mark(x, y, back(turn));
      if (charm && charm.name !== "mirror") {
        arriving.set(charm, (arriving.get(charm) ?? new Set()).add(turn));
        return;
      }
      if (charm) [turn, far] = [BOUNCE[charm.turn % 2]?.[turn] ?? turn, 0];
      mark(x, y, turn);
    }
  }
}
