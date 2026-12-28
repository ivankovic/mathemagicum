// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Spirits and light in a child's hands: waking them, teaching them, and putting things down. */

import type { Atlas } from "../engine/atlas";
import type { Scene } from "../engine/renderer";
import { aboutOf, words } from "../lang";
import { addPerson, place } from "../scene";
import type { Ladder } from "../spells/ladder";
import type { Crop } from "../spells/spellbook";
import { type Picture, faceOf, traceQuestion } from "../spells/trace";
import type { Panels } from "../ui/panel";
import { editProgram } from "../ui/program";
import { type Charm, type CharmName, Charms, WAYS, glows } from "../world/charms";
import { DETAIL, type Point, UNITS, project } from "../world/iso";
import {
  CARDS,
  CARD_NAMES,
  type Card,
  type CardName,
  DROPS,
  type Deed,
  type Spirit,
  Spirits,
} from "../world/spirits";
import type { World } from "../world/world";
import { BUDS, type Bud, TREE, costsOf, isOpen, isThing } from "./tree";

/** What the glade needs of the game round it. */
export interface Garden {
  readonly island: World;
  readonly atlas: Atlas;
  readonly panels: Panels;
  readonly basket: ReadonlyMap<string, number>;
  readonly ladder: Ladder;
  readonly mage: Point;
  /** Both sides of the portal, while there is one. */
  readonly gateway: readonly Point[];
  readonly rng: () => number;
  carry(crop: Crop, by: number): void;
  /** Ask an addition. */
  sum(): Promise<boolean>;
  changed(): void;
  show(sprite: string, at: Point, level: number, vy: number, life?: number): void;
  sparkle(at: Point): void;
  refuse(at: Point): void;
  /** Lanterns let go into the sky. */
  lanterns(at: Point): void;
}

/** How far off, in tiles, they are drawn. The screen is less. */
const SEEN = 26;
/** The most spirits there can be: more, and nobody could tell what any of them was doing. */
const MOST = 8;
/** Where the first one sleeps, by the sundial, with something growing wild beside it. */
export const SLEEPER: Point = { x: 15, y: 33 };
const WILD = [
  [12, 34],
  [13, 34],
  [14, 34],
  [12, 35],
  [13, 35],
  [14, 35],
] as const;
const MOONLIGHT = [0.3, 0.42, 0.6] as const;
const SUNLIGHT = [0.76, 0.6, -0.05] as const;

const middle = ({ x, y }: Point): Point => ({ x: x + 0.5, y: y + 0.5 });

export class Glade {
  readonly known = new Set<Bud>();
  readonly charms: Charms;
  readonly spirits: Spirits;
  private readonly first: Spirit;
  /** The way each sort was last put down: the next is likely to go the same way. */
  private readonly turns = new Map<CharmName, number>();

  constructor(private readonly garden: Garden) {
    const { island } = garden;
    this.charms = new Charms(island);
    this.spirits = new Spirits(island, this.charms);
    const stone = this.charms.place("spirit", SLEEPER.x, SLEEPER.y);
    if (!stone) throw new Error("something is standing where the first spirit sleeps");
    this.first = this.spirits.settle(stone, true);
    for (const [x, y] of WILD) if (island.canPlant(x, y)) island.plant(x, y, "carrot", 2);
  }

  // ------------------------------------------------------------ finding out

  get cards(): CardName[] {
    return CARD_NAMES.filter((name) =>
      this.known.has(name === "pick" || name === "home" ? "spirit" : name),
    );
  }

  knowAll(): void {
    this.first.asleep = false;
    for (const bud of BUDS) this.known.add(bud);
    this.garden.changed();
  }

  /** The tree, and one after another whatever is chosen from it, until it is closed. */
  async openTree(): Promise<void> {
    const { panels, basket } = this.garden;
    for (;;) {
      const bud = (await panels.tree(
        BUDS.map((id) => ({
          ...{
            id,
            x: TREE[id].x,
            y: TREE[id].y,
            after: TREE[id].after,
            icon: iconOf(id),
            ...{ name: words().about[id].name, about: aboutOf(id) },
            badge: id === "flip" ? "hand" : undefined,
          },
          state: this.known.has(id) ? "known" : isOpen(id, this.known) ? "open" : "shut",
          costs: costsOf(id).map(([good, count]) => ({ good, count, held: basket.get(good) ?? 0 })),
        })),
      )) as Bud | null;
      if (!bud) return;
      // One that is known already can be followed through again, for nothing.
      if (!(await this.follow(bud)) || this.known.has(bud)) continue;
      for (const [crop, count] of costsOf(bud)) this.garden.carry(crop, -count);
      this.known.add(bud);
      this.garden.changed();
      this.garden.show(iconOf(bud), this.garden.mage, 2.6, -16, 2.2);
      this.garden.sparkle(this.garden.mage);
    }
  }

  private async follow(bud: Bud): Promise<boolean> {
    const { panels, ladder, rng } = this.garden;
    const question = traceQuestion(bud, ladder.rung("trace"), rng, this.picture);
    const answer = await panels.ask(question, iconOf(bud));
    if (answer) ladder.record("trace", answer.clean);
    return answer !== null;
  }

  private readonly picture: Picture = (name, x, y, size) => {
    const { atlas } = this.garden;
    const { width, height } = atlas.get(name);
    const scale = size / Math.max(width, height);
    const [w, h] = [width * scale, height * scale];
    return `<image href="${atlas.url(name)}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>`;
  };

  // ------------------------------------------------------------ putting things down

  works(name: CharmName, x: number, y: number): boolean {
    const { mage, island } = this.garden;
    if (Math.floor(mage.x) === x && Math.floor(mage.y) === y) return false;
    return island.isFree(x, y) && (name !== "spirit" || this.spirits.all.length < MOST);
  }

  /** Touch a tile with something in hand: put it there, or turn the one that is. */
  put(name: CharmName, at: Point): void {
    const there = this.charms.at(at.x, at.y);
    if (there?.name === name && WAYS[name] > 1) this.charms.turn(there);
    else {
      const made = this.works(name, at.x, at.y)
        ? this.charms.place(name, at.x, at.y, this.turns.get(name) ?? (WAYS[name] > 2 ? 1 : 0))
        : null;
      if (!made) {
        this.garden.refuse(middle(at));
        return;
      }
      if (name === "spirit") this.spirits.settle(made);
      this.garden.sparkle(middle(at));
    }
    this.turns.set(name, this.charms.at(at.x, at.y)?.turn ?? 0);
  }

  // ------------------------------------------------------------ touching them

  /** What was touched, in world pixels: the nearest spirit, stone or flower. */
  touched(x: number, y: number): Charm | null {
    const { atlas } = this.garden;
    let best: { charm: Charm; near: number } | null = null;
    const consider = (charm: Charm, near: number, hit: boolean) => {
      if (hit && (!best || near > best.near)) best = { charm, near };
    };
    for (const charm of this.charms.all) {
      const at = this.spot(charm);
      const sprite = atlas.get(spriteOf(charm, false));
      consider(
        charm,
        charm.x + charm.y + 1,
        atlas.covers(sprite, x - at.x - sprite.ox, y - at.y - sprite.oy),
      );
    }
    for (const { home, walker } of this.spirits.all) {
      const at = project(walker.x, walker.y, walker.z);
      // Small, and on the move: a little to spare all round.
      const near =
        Math.abs(x - at.x) < 14 * DETAIL && y < at.y + 5 * DETAIL && y > at.y - 28 * DETAIL;
      consider(home, walker.x + walker.y + 0.5, near);
    }
    return (best as { charm: Charm } | null)?.charm ?? null;
  }

  /** Whether that one is still asleep, and has to be walked up to. */
  sleeping(charm: Charm): boolean {
    return this.spirits.of(charm)?.asleep ?? false;
  }

  /** Wake the first of them, which is where all of this begins. */
  async wake(lesson: () => Promise<void>): Promise<void> {
    const { first, garden } = this;
    if (!first.asleep || !(await garden.sum())) return;
    first.asleep = false;
    first.drops = DROPS;
    this.known.add("spirit");
    garden.changed();
    garden.sparkle(first.walker);
    garden.show("heart", first.walker, 1.8, -14, 1.4);
    await new Promise((resolve) => setTimeout(resolve, 900));
    await lesson();
    // The first program is there already, so that the first thing seen is that it works.
    if (!first.program.length)
      this.spirits.teach(first, [{ do: "pick", what: "carrot" }, { do: "home" }]);
    await this.edit(first);
  }

  /** Touched with nothing in hand: what there is to do with it. */
  async handle(charm: Charm): Promise<void> {
    const spirit = this.spirits.of(charm);
    if (spirit) return this.edit(spirit);
    const { garden } = this;
    const { panels } = garden;
    const icon = (name: string) => panels.img(name, 3);
    const choices = [];
    if (charm.name === "touch")
      choices.push({
        id: "touch",
        label: charm.on ? words().buttons.off : words().buttons.on,
        html: icon("hand"),
        lit: charm.on,
      });
    if (WAYS[charm.name] > 1)
      choices.push({ id: "turn", label: words().buttons.turn, html: icon("turn") });
    choices.push({ id: "take", label: words().buttons.takeAway, html: icon("rune.minus") });
    const what = await panels.choose(aboutOf(charm.name), panels.img(iconOf(charm.name)), choices);
    if (what === "touch") charm.on = !charm.on;
    else if (what === "turn") this.charms.turn(charm);
    else if (what === "take") this.charms.remove(charm);
    if (what) garden.sparkle(middle(charm));
  }

  private async edit(spirit: Spirit): Promise<void> {
    const { garden } = this;
    const { panels } = garden;
    for (;;) {
      const bowl = [...spirit.bowl].map(
        ([crop, n]) => `${panels.img(`icon.${crop}`, 1.5)}<b>${n}</b>`,
      );
      const asked = await editProgram(
        panels,
        {
          header: panels.img(`spirit.${spirit.coat}.1.idle`, 2),
          ...{ program: spirit.program, drops: spirit.drops, bowl: bowl.join("") },
          guest: spirit === this.first,
        },
        this.cards,
        (program) => this.spirits.teach(spirit, program),
      );
      if (!asked) return;
      if (asked === "light") {
        if (!(await garden.sum())) continue;
        spirit.drops += DROPS;
        garden.sparkle(spirit.walker);
      } else if (asked === "bowl") {
        this.pocket(spirit.home, spirit.bowl);
        spirit.bowl.clear();
      } else {
        this.pocket(spirit.home, this.spirits.leave(spirit));
        garden.sparkle(middle(spirit.home));
        return;
      }
    }
  }

  private pocket(from: Point, crops: ReadonlyMap<Crop, number>): void {
    let up = 0;
    for (const [crop, count] of crops) {
      this.garden.carry(crop, count);
      this.garden.show(`icon.${crop}`, middle(from), 1.2 + up++ * 0.7, -40);
    }
  }

  // ------------------------------------------------------------ going on, and being seen

  update(seconds: number, day: boolean, seen: boolean): void {
    this.charms.day = day;
    this.charms.update(seconds);
    this.spirits.update(seconds);
    const [{ deeds }, { opened }] = [this.spirits, this.charms];
    this.spirits.deeds = [];
    this.charms.opened = [];
    if (!seen) return;
    for (const deed of deeds) if (this.isNear(deed)) this.showThat(deed);
    for (const lily of opened) if (this.isNear(lily)) this.garden.lanterns(middle(lily));
  }

  private showThat({ kind, what, x, y }: Deed): void {
    const at = middle({ x, y });
    const { garden } = this;
    if (kind === "grown") garden.show("card.grow", at, 1.8, 34, 0.6);
    else if (kind === "sown") garden.show(`icon.${what}`, at, 1.2, 30, 0.4);
    else if (kind === "home") garden.show(`icon.${what}`, at, 0.9, -26, 0.6);
    else if (kind === "flipped") garden.sparkle(at);
  }

  private isNear({ x, y }: Point): boolean {
    const { mage, gateway } = this.garden;
    return [mage, ...gateway].some((at) => Math.hypot(x - at.x, y - at.y) < SEEN);
  }

  private levelOf({ x, y }: Point): number {
    return this.garden.island.heightAt(x + 0.5, y + 0.5) ?? 1;
  }

  private spot(charm: Charm) {
    const { x, y } = middle(charm);
    return { ...project(x, y, this.levelOf(charm)), depth: Math.round((x + y) * UNITS) };
  }

  /** Everything there is to see of them, `clock` seconds in. */
  show(scene: Scene, clock: number): void {
    const { atlas } = this.garden;
    const float = Math.round(Math.sin(clock * 3) * 1.5 * DETAIL);
    for (const charm of this.charms.all) {
      if (!this.isNear(charm)) continue;
      const lit = charm.name !== "mirror" && glows(charm, this.charms.day);
      const at = this.spot(charm);
      scene.moving.add(atlas.get(spriteOf(charm, lit)), at.x, at.y, at.depth);
      scene.movingShadows.add(atlas.get(`${spriteOf(charm, false)}.shadow`), at.x, at.y, at.depth);
      if (!lit) continue;
      const { x, y } = middle(charm);
      scene.glints.push({
        ...{ x: x * UNITS, y: y * UNITS, z: (this.levelOf(charm) * UNITS) / 2 + 18, reach: 64 },
        color: charm.name === "moonbud" ? MOONLIGHT : SUNLIGHT,
      });
    }
    const frame = Math.floor(clock * 9) % 4;
    for (const ray of this.charms.rays) {
      if (!this.isNear(ray)) continue;
      const { x, y } = middle(ray);
      const at = project(x, y, this.levelOf(ray));
      scene.glowing.add(
        atlas.get(`ray.${ray.turn}`),
        at.x,
        at.y,
        Math.round((x + y) * UNITS),
        frame,
      );
    }
    for (const spirit of this.spirits.all) this.showSpirit(scene, spirit, float);
  }

  private showSpirit(scene: Scene, spirit: Spirit, float: number): void {
    const { walker, holds, program, asleep, home } = spirit;
    if (!this.isNear(walker)) return;
    const { atlas } = this.garden;
    addPerson(scene, atlas, `spirit.${spirit.coat}`, walker, {
      as: asleep ? "sit" : walker.walking ? `walk.${walker.frame >> 1}` : "idle",
      shadow: "shadow.small",
    });
    const at = place(walker.x, walker.y, walker.z);
    if (holds) scene.moving.add(atlas.get(`icon.${holds}`), at.x, at.y - 28 * DETAIL, at.depth + 9);
    const crops = [...spirit.bowl.keys()];
    for (const [i, crop] of crops.entries()) {
      const stone = this.spot(home);
      const across = (i - (crops.length - 1) / 2) * 26;
      const icon = atlas.get(`icon.${crop}`);
      scene.moving.add(icon, stone.x + across, stone.y - 11 * DETAIL, stone.depth + 6);
    }
    // What it is thinking of: the card it is at, or that it is asleep, or has none.
    const card = program[spirit.at];
    const thought = (main: string, small?: string) => {
      const y = at.y - (holds ? 60 : 51) * DETAIL + float;
      scene.signs.add(atlas.get("bubble"), at.x, y, 0);
      scene.signs.add(atlas.get(main), at.x - (small ? 12 : 0), y - 3 * DETAIL, 0);
      if (small) scene.signs.add(atlas.get(small), at.x + 14, y - 1 * DETAIL, 0);
    };
    if (asleep) thought("moon");
    else if (!card) thought("hand");
    else if (card.do === "grow" && !spirit.drops) thought("rune.plus");
    else {
      const { main, small } = faceOf(card);
      thought(card.do === "flip" ? main : (small ?? main));
    }
  }
}

export const iconOf = (bud: Bud): string =>
  isThing(bud) ? `icon.${bud}` : faceOf(CARDS[bud][0] as Card).main;
const spriteOf = ({ name, turn }: Charm, lit: boolean): string =>
  `charm.${name}.${turn}${lit ? ".on" : ""}`;
