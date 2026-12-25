// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Garden spirits, who do what their cards say, one after another and then again from
 * the beginning. A row of cards is a program, and the spirit is a computer with feet:
 * it does what it was told and not what was meant, and can be watched doing it.
 */

import { CROPS, type Crop } from "../spells/spellbook";
import type { Charm, Charms } from "./charms";
import type { Point } from "./iso";
import { Walker } from "./walker";
import { RIPE, type World } from "./world";

export type Card =
  /** Something ripe, into its arms. No kind is any kind. */
  | { do: "pick"; what: Crop | null }
  /** What it holds into the bowl at its stone. */
  | { do: "home" }
  /** What it holds into the ground, where it makes two. */
  | { do: "sow" }
  /** One stage of growing, for one drop of light. */
  | { do: "grow" }
  /** The next card, so many times. */
  | { do: "repeat"; times: number }
  /** The next card only if this is so; if it is not, that one is passed over. */
  | { do: "if"; what: Crop | "light" }
  /** Until there is light on its stone. */
  | { do: "wait" }
  /** Touch the nearest touchstone: on if it was off, off if it was on. */
  | { do: "flip" };
export type CardName = Card["do"];

/** The cards, and every way that each can be set. */
export const CARDS: Record<CardName, readonly Card[]> = {
  pick: [null, ...CROPS].map((what) => ({ do: "pick", what })),
  home: [{ do: "home" }],
  sow: [{ do: "sow" }],
  grow: [{ do: "grow" }],
  repeat: [2, 3, 4, 5].map((times) => ({ do: "repeat", times })),
  if: [...CROPS, "light" as const].map((what) => ({ do: "if", what })),
  wait: [{ do: "wait" }],
  flip: [{ do: "flip" }],
};
export const CARD_NAMES = Object.keys(CARDS) as CardName[];

/** The most cards a spirit can keep in mind. */
export const LONGEST = 6;
/** How far from its stone it goes, in tiles each way. */
export const ROAM = 5;
/** Drops of light that one sum gives it. */
export const DROPS = 10;
/** One crop is sown as this many, or a garden could never grow. */
export const SEEDS = 2;
export const COATS = ["moss", "rose", "sky"] as const;

/** Seconds given to a card there was nothing to do for: long enough to see it passed over. */
const PASSED = 0.35;
const DONE = 0.3;
const STEP = 0.05;

export interface Spirit {
  home: Charm;
  coat: (typeof COATS)[number];
  walker: Walker;
  asleep: boolean;
  program: Card[];
  /** The card it is at. */
  at: number;
  /** How many more times that one is to be done. */
  again: number;
  /** Where it is going to do it, and for how long it has been. */
  going: { to: Point; since: number } | null;
  /** Seconds until it goes on. */
  rest: number;
  holds: Crop | null;
  drops: number;
  bowl: Map<Crop, number>;
}

export interface Deed extends Point {
  kind: "picked" | "home" | "sown" | "grown" | "flipped";
  by: Spirit;
  what?: Crop;
}

const middle = ({ x, y }: Point): Point => ({ x: x + 0.5, y: y + 0.5 });

export class Spirits {
  readonly all: Spirit[] = [];
  /** What they have done since this was last emptied. */
  deeds: Deed[] = [];
  private behind = 0;

  constructor(
    private readonly world: World,
    private readonly charms: Charms,
  ) {}

  /** Somebody to live at a stone. */
  settle(home: Charm, asleep = false): Spirit {
    // In front of the stone, if there is room, where it can be seen.
    const beside = [...this.around(home, 1)].reverse().find(({ x, y }) => this.world.isOpen(x, y));
    const spirit: Spirit = {
      ...{ home, asleep, coat: COATS[this.all.length % COATS.length] ?? "moss" },
      walker: new Walker(this.world, middle(beside ?? home), 1.7, 9),
      ...{ program: [], at: 0, again: 0, going: null, rest: 0, holds: null, drops: 0 },
      bowl: new Map(),
    };
    this.all.push(spirit);
    return spirit;
  }

  of(home: Charm): Spirit | undefined {
    return this.all.find((spirit) => spirit.home === home);
  }

  /** Gone, and its stone with it. The answer is all that it had. */
  leave(spirit: Spirit): Map<Crop, number> {
    this.all.splice(this.all.indexOf(spirit), 1);
    this.charms.remove(spirit.home);
    const had = new Map(spirit.bowl);
    if (spirit.holds) had.set(spirit.holds, (had.get(spirit.holds) ?? 0) + 1);
    return had;
  }

  /** Give it other cards. It begins again at the first. */
  teach(spirit: Spirit, program: Card[]): void {
    Object.assign(spirit, { program, at: 0, again: 0, going: null, rest: 0 });
    spirit.walker.stop();
  }

  /** The tiles about a spot, nearest first and always in the same order. */
  private *around({ x, y }: Point, far: number): Generator<Point> {
    for (let ring = 0; ring <= far; ring++)
      for (let row = y - ring; row <= y + ring; row++)
        for (let col = x - ring; col <= x + ring; col++)
          if (Math.max(Math.abs(col - x), Math.abs(row - y)) === ring) yield { x: col, y: row };
  }

  /** The nearest tile to the spirit, of those about its stone, that will do. */
  private nearest({ home, walker }: Spirit, will: (x: number, y: number) => boolean) {
    let best: Point | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const at of this.around(home, ROAM)) {
      const far = Math.hypot(at.x + 0.5 - walker.x, at.y + 0.5 - walker.y);
      if (far < least && will(at.x, at.y)) [best, least] = [at, far];
    }
    return best;
  }

  /** In steps of one size, or a slow tablet would have slower spirits. */
  update(seconds: number): void {
    this.behind = Math.min(1, this.behind + seconds);
    for (; this.behind >= STEP; this.behind -= STEP)
      for (const spirit of this.all) this.step(spirit);
  }

  private step(spirit: Spirit): void {
    const { walker, program, going } = spirit;
    if (spirit.asleep) return;
    walker.update(STEP, { x: 0, y: 0 });
    spirit.rest = Math.max(0, spirit.rest - STEP);
    const card = program[spirit.at];
    if (spirit.rest || !card) return;
    if (!going) {
      this.begin(spirit, card);
      return;
    }
    going.since += STEP;
    if (walker.travelling && going.since < 12) return;
    walker.stop();
    spirit.going = null;
    const far = Math.hypot(going.to.x + 0.5 - walker.x, going.to.y + 0.5 - walker.y);
    const done = far < 1.6 && this.finish(spirit, card, going.to);
    this.next(spirit, done ? DONE : PASSED);
  }

  private next(spirit: Spirit, rest: number, by = 1): void {
    spirit.rest = rest;
    if (spirit.again > 1 && by === 1) {
      spirit.again--;
      return;
    }
    spirit.again = 0;
    spirit.at = (spirit.at + by) % Math.max(1, spirit.program.length);
  }

  /** Set off to do what a card says, or see at once that there is nothing to do. */
  private begin(spirit: Spirit, card: Card): void {
    const { world } = this;
    const { holds, home, walker } = spirit;
    let to: Point | null = null;
    switch (card.do) {
      case "repeat":
        this.next(spirit, PASSED);
        // It is the next card's now.
        spirit.again = card.times;
        return;
      case "if": {
        const so = card.what === "light" ? home.lit.size > 0 : holds === card.what;
        spirit.again = 0;
        this.next(spirit, PASSED, so ? 1 : 2);
        return;
      }
      case "wait":
        if (home.lit.size) this.next(spirit, DONE);
        return;
      case "pick":
        if (!holds)
          to = this.nearest(spirit, (x, y) => {
            const plant = world.plantAt(x, y);
            return plant?.stage === RIPE && (card.what ?? plant.crop) === plant.crop;
          });
        break;
      case "sow":
        if (holds) to = this.nearest(spirit, (x, y) => world.canPlant(x, y));
        break;
      case "grow":
        if (spirit.drops)
          to = this.nearest(spirit, (x, y) => (world.plantAt(x, y)?.stage ?? RIPE) < RIPE);
        break;
      case "home":
        if (holds) to = home;
        break;
      case "flip":
        to = this.nearest(spirit, (x, y) => this.charms.at(x, y)?.name === "touch");
        break;
    }
    if (!to) {
      this.next(spirit, PASSED);
      return;
    }
    walker.sendTo(middle(to), 400);
    spirit.going = { to: { x: to.x, y: to.y }, since: 0 };
  }

  /** It has come to where it was going. Somebody else may have been there first. */
  private finish(spirit: Spirit, card: Card, to: Point): boolean {
    const { world } = this;
    const { holds } = spirit;
    const tell = (kind: Deed["kind"], what?: Crop) => {
      this.deeds.push({ kind, x: to.x, y: to.y, by: spirit, ...(what && { what }) });
      return true;
    };
    spirit.walker.turnTo(middle(to));
    const plant = world.plantAt(to.x, to.y);
    switch (card.do) {
      case "pick":
        if (holds || plant?.stage !== RIPE || (card.what ?? plant.crop) !== plant.crop)
          return false;
        world.uproot(to.x, to.y);
        spirit.holds = plant.crop;
        return tell("picked", plant.crop);
      case "home":
        if (!holds) return false;
        spirit.bowl.set(holds, (spirit.bowl.get(holds) ?? 0) + 1);
        spirit.holds = null;
        return tell("home", holds);
      case "sow": {
        if (!holds || !world.canPlant(to.x, to.y)) return false;
        let seeds = SEEDS;
        for (const { x, y } of this.around(to, 2)) {
          if (!seeds) break;
          if (!world.canPlant(x, y)) continue;
          world.plant(x, y, holds);
          seeds--;
        }
        spirit.holds = null;
        return tell("sown", holds);
      }
      case "grow":
        if (!spirit.drops || !plant || !world.grow(to.x, to.y)) return false;
        spirit.drops--;
        return tell("grown", plant.crop);
      case "flip": {
        const stone = this.charms.at(to.x, to.y);
        if (stone?.name !== "touch") return false;
        stone.on = !stone.on;
        return tell("flipped");
      }
      default:
        return false;
    }
  }
}
