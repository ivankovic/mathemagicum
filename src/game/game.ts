// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** What happens: taps become errands and spells, and spells change the island. */

import type { Atlas } from "../engine/atlas";
import type { Scene } from "../engine/renderer";
import { words } from "../lang";
import { addPerson, pieceSprite, place } from "../scene";
import { coinQuestion, cropPrice, priceOf } from "../shop/money";
import { LONGEST, arrayQuestion } from "../spells/array";
import { brickProblem, brickQuestion } from "../spells/bricks";
import { clockQuestion } from "../spells/clock";
import { Ladder, type Skill } from "../spells/ladder";
import { lineProblem, lineQuestion } from "../spells/line";
import { portalQuestion, toMark } from "../spells/portal";
import type { Question } from "../spells/question";
import { shareProblem, shareQuestion } from "../spells/share";
import { CROPS, type Crop, KNOWN_FROM_THE_START, SPELLS, type Spell } from "../spells/spellbook";
import type { Tool } from "../ui/hud";
import { openOptions } from "../ui/options";
import type { Page, Panels } from "../ui/panel";
import { lookAtStars } from "../ui/telescope";
import { ANIMALS, type Animal, pacesOf, shadowOf, swims, waterOf } from "../world/animals";
import {
  BUILDINGS,
  type Building,
  CLOCK,
  COTTAGE,
  SHOP,
  buildingSprite,
  doorOf,
  isAtDoor,
  isHome,
} from "../world/buildings";
import { isCharm } from "../world/charms";
import { isNight } from "../world/daylight";
import { residentOf } from "../world/folk";
import { buildRoom } from "../world/interiors";
import { DETAIL, type Point, project } from "../world/iso";
import { BED, PEOPLE, PLACES, type Person } from "../world/places";
import { Portal, besideHer } from "../world/portal";
import { BRAMBLES } from "../world/regions";
import {
  FIRES,
  FRONT,
  PIECES,
  type Piece,
  type PieceKind,
  type PieceName,
  type Room,
  SEATS,
  TO_UNPACK,
  isFixture,
  isPiece,
  middleOf,
} from "../world/room";
import { Walker } from "../world/walker";
import { type Prop, RIPE, type World } from "../world/world";
import { Glade, SLEEPER } from "./glade";
import type { Item } from "./inventory";
import {
  GOAL,
  type Quest,
  gardening,
  questOf,
  spellLesson,
  spiritLesson,
  welcome,
} from "./lessons";
import type { Bud } from "./tree";

/** How near is near enough to talk, or to reach down and pick. In tiles. */
const REACH = 1.7;
/** Half a day passes in twelve minutes. */
const HOURS_PER_SECOND = 1 / 60;
/** How far round the mage the squares a spell would work on are marked. */
const MARKED = 8;
const BRAMBLE_COUNT = BRAMBLES.length;

/** Where the cottage's door is, on the island. */
const DOOR = doorOf(COTTAGE);
/** How high somebody's feet are when they are in something, in levels. It hides their legs. */
const SEATED: Partial<Record<PieceKind, number>> = { chair: 0.1, bed: 0.05, bath: -0.1 };
const HOP = 0.45;
/** How far off, in tiles, animals and townsfolk go about their day. The screen is less. */
const NEARBY = 34;

const SAMPLES = ["3 + 4", "27 + 45", "347 + 265"] as const;

interface Neighbour extends Person {
  walker: Walker;
  met: boolean;
  /** Whether what they hoped she would do with their spell is still to be done. */
  quest?: "open" | "done";
  /** Seconds until they stroll somewhere else. */
  rest: number;
}

interface Creature extends Animal {
  walker: Walker;
  /** Seconds until it does something else. */
  rest: number;
  eating: boolean;
  /** When it was last made a fuss of. */
  petted: number;
}

interface Task {
  at: Point;
  run(): void;
}

interface Effect {
  sprite: string;
  /** Where it began, in world pixels. */
  x: number;
  y: number;
  /** Pixels a second. */
  vx: number;
  vy: number;
  age: number;
  life: number;
}

const isCrop = (tool: Tool | null): tool is Crop =>
  (CROPS as readonly string[]).includes(tool ?? "");
const TREE = "great-tree";
const spriteOf = ({ id }: Person): string => (id === TREE ? id : `${id}.1.idle`);
const tileOf = (p: Point): Point => ({ x: Math.floor(p.x), y: Math.floor(p.y) });
const middle = (p: Point): Point => ({ x: p.x + 0.5, y: p.y + 0.5 });

export class Game {
  readonly mage: Walker;
  readonly people: Neighbour[];
  readonly animals: Creature[];
  readonly learned = new Set<Spell>(KNOWN_FROM_THE_START);
  readonly basket = new Map<Item, number>(TO_UNPACK.map((name) => [name, 1]));
  /** Coins. */
  purse = 0;
  private readonly rooms = new Map(BUILDINGS.map((b) => [b, buildRoom(b)] as const));
  /** The building she is in, or was in last. */
  building: Building = COTTAGE;
  indoors = false;
  readonly reached = new Set<string>(["village"]);
  /** The constellations she has joined up at the telescope. */
  readonly joined = new Set<string>();
  ladder = new Ladder(0);
  hour = 9;
  tool: Tool | null = null;
  /** Called when the buttons need drawing again. */
  onChange: () => void = () => {};
  /** The way to somewhere else, while it is open. */
  portal: Portal | null = null;
  /** Whether less movement has been asked for. */
  calm = false;
  /** Called when the mage is suddenly somewhere else. */
  onTravel: () => Promise<void> = async () => {};

  /** For the multiplying spell: what is multiplied, and the first corner once it is down. */
  private multiplied: Tool | null = null;
  private corner: Point | null = null;
  private outline: { squares: Point[]; live: Set<string> } | null = null;
  private tasks: Task[] = [];
  private effects: Effect[] = [];
  /** What she has got into, and is staying in. */
  private seat: { piece: Piece; since: number } | null = null;
  /** When she last jumped for joy. */
  private hopped = Number.NEGATIVE_INFINITY;
  private beenIn = false;
  private built = false;
  private hoursToTurn = 0;
  /** Whether it was night when she began to turn them, until she has. */
  private turnedFrom: boolean | null = null;
  private busy = false;
  private fading = false;
  private arrived: () => void = () => {};
  readonly glade: Glade;
  private clock = 0;

  constructor(
    readonly island: World,
    private readonly atlas: Atlas,
    private readonly panels: Panels,
    private readonly map: string,
    private readonly rng: () => number = Math.random,
  ) {
    this.mage = new Walker(island, island.spawn);
    this.people = PEOPLE.map((person) => ({
      ...person,
      walker: new Walker(this.insideOf(person) ?? island, person, 1.3),
      met: false,
      rest: 2 + rng() * 5,
    }));
    const game = this;
    this.glade = new Glade({
      ...{ island, atlas, panels, rng, basket: this.basket, mage: this.mage },
      get gateway() {
        return game.gateway;
      },
      get ladder() {
        return game.ladder;
      },
      carry: (crop, by) => this.carry(crop, by),
      sum: () => this.cast("plus", this.sum("plus")),
      changed: () => this.onChange(),
      show: (...what) => this.show(...what),
      sparkle: (at) => this.sparkle(at),
      refuse: (at) => this.refuse(at),
      lanterns: (at) => this.lanterns(at),
    });
    // Somebody is at home in every house.
    for (const [{ name, number }, room] of this.rooms) {
      if (!isHome(name)) continue;
      const spot = room.nearestOpen({ x: room.spawn.x + 1, y: room.spawn.y - 1 });
      const walker = new Walker(room, spot, 1.3);
      this.people.push({
        ...{ id: residentOf(number ?? 0).id, name: "", silent: true, wander: 0, met: false },
        ...{ x: walker.x, y: walker.y, walker, rest: 2 + rng() * 5 },
      });
    }
    const water = waterOf(island);
    this.animals = ANIMALS.map((animal) => {
      const { kind, speed } = animal;
      const walker = new Walker(swims(kind) ? water : island, animal, speed, pacesOf(kind));
      walker.facing = Math.floor(rng() * 8);
      return {
        ...animal,
        walker,
        rest: rng() * 6,
        eating: false,
        petted: Number.NEGATIVE_INFINITY,
      };
    });
  }

  /** The room somebody is always to be found in, if they are not out on the island. */
  private insideOf({ inside }: Person): Room | undefined {
    return [...this.rooms].find(([{ name }]) => name === inside)?.[1];
  }

  /** What she has found out about spirits and light. */
  get known(): ReadonlySet<Bud> {
    return this.glade.known;
  }

  get room(): Room {
    return this.rooms.get(this.building) as Room;
  }

  /** Both sides of the portal: what is about on either can be seen while there is one. */
  private get gateway(): Point[] {
    return this.portal ? [this.portal.here, this.portal.there] : [];
  }

  /** Whoever is where she is: indoors, only those at home. */
  private get around(): Neighbour[] {
    return this.people.filter((p) => p.walker.world === this.world);
  }

  /** Wherever she is. */
  get world(): World {
    return this.indoors ? this.room : this.island;
  }

  // ------------------------------------------------------------ the day

  async start(): Promise<void> {
    await this.chooseSums(false);
    const bruno = this.people.find((p) => p.id === "bruno");
    if (!bruno) return;
    bruno.walker.sendTo({ x: this.mage.x - 1, y: this.mage.y + 1 });
    bruno.rest = 40;
  }

  /** The sample sum for how hard they are now. */
  get sample(): string {
    return SAMPLES[this.ladder.band] ?? "";
  }

  /** False if it was closed without an answer. */
  async chooseSums(closable = true): Promise<boolean> {
    const band = await this.panels.choose(
      words().game.whichSum,
      closable
        ? this.panels.img("rune.plus")
        : `${this.panels.img("mage.1.idle", 3)}<h1>Mathemagicum</h1>`,
      SAMPLES.map((sample, i) => ({ id: String(i), html: sample, label: sample })),
      closable,
    );
    if (band !== null && !(closable && Number(band) === this.ladder.band))
      this.ladder = new Ladder(Number(band));
    this.onChange();
    return band !== null;
  }

  update(seconds: number, steer: Point): void {
    this.clock += seconds;
    if (steer.x || steer.y) {
      this.tasks = [];
      this.seat = null;
    }
    // Once it is open there is no wandering off.
    this.mage.update(seconds, this.portal ? { x: 0, y: 0 } : steer);
    this.goWith(seconds);
    this.doTasks();
    this.useDoor(steer);
    this.rest(seconds);
    for (const { id, x, y } of this.indoors ? [] : PLACES)
      if (Math.hypot(this.mage.x - x, this.mage.y - y) < 4) this.reached.add(id);
    for (const person of this.people) this.stroll(person, seconds);
    for (const animal of this.indoors ? [] : this.animals) this.roam(animal, seconds);

    if (!this.panels.open) this.glade.update(seconds, !isNight(this.hour), !this.indoors);

    const turned = Math.min(this.hoursToTurn, seconds * 3.5);
    this.hoursToTurn -= turned;
    this.hour = (this.hour + turned + (this.panels.open ? 0 : seconds * HOURS_PER_SECOND)) % 24;
    if (this.turnedFrom !== null && !this.hoursToTurn) {
      if (isNight(this.hour) !== this.turnedFrom) this.fulfil("clock");
      this.turnedFrom = null;
    }

    for (const effect of this.effects) effect.age += seconds;
    this.effects = this.effects.filter((e) => e.age < e.life);
  }

  /** Through the portal, if one is open. */
  private goWith(seconds: number): void {
    const { portal } = this;
    const now = portal?.update(seconds, this.mage);
    if (!portal || !now) return;
    if (now === "reached" && !this.calm) {
      portal.pass(this.mage);
      this.sparkle(portal.there);
      return;
    }
    if (now === "done") {
      this.portal = null;
      this.arrived();
    } else if (!this.fading) {
      // Without the whole screen rushing outwards, for whoever would rather it did not.
      this.fading = true;
      void this.onTravel().then(() => {
        this.fading = false;
        this.portal = null;
        this.mage.appear(portal.there);
        this.arrived();
      });
    }
  }

  private stroll(person: Neighbour, seconds: number): void {
    const { walker } = person;
    if (person.silent && !this.isNear(walker)) return;
    walker.update(seconds, { x: 0, y: 0 });
    if (walker.travelling || !(person.wander || person.silent)) return;
    if (
      walker.world === this.world &&
      Math.hypot(walker.x - this.mage.x, walker.y - this.mage.y) < 2.6
    ) {
      walker.turnTo(this.mage);
      return;
    }
    person.rest -= seconds;
    if (person.rest > 0) return;
    person.rest = 3 + this.rng() * 6;
    if (person.wander) this.wander(person);
    // At home there is no going anywhere, only looking about.
    else walker.facing = Math.floor(this.rng() * 4 + 7) % 8;
  }

  /** Whether somebody could be seen, or nearly. Nobody else is worth moving. */
  private isNear(walker: Walker): boolean {
    const here = this.indoors ? walker.world === this.room : walker.world !== this.room;
    const seen = [this.mage, ...this.gateway];
    return here && seen.some((at) => Math.hypot(walker.x - at.x, walker.y - at.y) < NEARBY);
  }

  /** Set off for somewhere about their own spot. */
  private wander({ x, y, wander, walker }: Point & { wander: number; walker: Walker }): void {
    const [angle, far] = [this.rng() * Math.PI * 2, wander * (0.4 + 0.6 * this.rng())];
    const goal = { x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far };
    // Looking for a way to where nobody can stand takes far longer than finding one.
    if (walker.world.isOpen(Math.floor(goal.x), Math.floor(goal.y))) walker.sendTo(goal, 200);
  }

  /** What an animal does with its day: a few steps, something to eat, a look about. */
  private roam(animal: Creature, seconds: number): void {
    const { walker } = animal;
    if (!this.isNear(walker)) return;
    walker.update(seconds, { x: 0, y: 0 });
    if (walker.travelling) return;
    animal.rest -= seconds;
    if (animal.rest > 0) return;
    animal.rest = 1.5 + this.rng() * 4;
    animal.eating = !animal.eating && this.rng() < 0.6;
    if (!animal.eating) this.wander(animal);
  }

  // ---------------------------------------------------------- walking to do things

  /** Walk within reach of something and do it, after whatever is already being done. */
  private queue(at: Point, run: () => void): void {
    this.tasks.push({ at, run });
    if (this.tasks.length === 1) this.mage.sendTo(at);
  }

  private doTasks(): void {
    const task = this.tasks[0];
    if (!task || this.panels.open) return;
    const away = Math.hypot(task.at.x - this.mage.x, task.at.y - this.mage.y);
    if (away > REACH && this.mage.travelling) return;
    this.tasks.shift();
    this.mage.stop();
    if (away > 0.2) this.mage.turnTo(task.at);
    if (away <= REACH + 0.6) task.run();
    else this.refuse(task.at);
    const next = this.tasks[0];
    if (next) this.mage.sendTo(next.at);
  }

  // ---------------------------------------------------------------- taps

  /**
   * A tap on the world, in world pixels. The answer is where the mage set off
   * for, if walking there was what it meant.
   */
  tap(x: number, y: number): Point | null {
    if (this.panels.open || this.busy) return null;
    // Getting up is all that this tap was for.
    if (this.seat) {
      this.seat = null;
      return null;
    }
    const ground = this.world.pick(x, y);
    if (this.tool) {
      void this.useTool(this.tool, x, y, ground);
      return null;
    }
    if (this.indoors) {
      const host = this.personAt(x, y);
      if (host) return this.visit(host);
      const piece = this.pieceAt(x, y);
      if (!piece) return this.walkTo(x, y);
      this.tasks = [];
      this.queue(middleOf(piece), () => void this.handle(piece));
      return null;
    }
    const person = this.personAt(x, y);
    if (person) return this.visit(person);
    const crop = this.targetAt(x, y, ground, (c, r) => this.world.plantAt(c, r)?.stage === RIPE);
    if (crop) {
      this.queue(middle(crop), () => this.pick(crop));
      return null;
    }
    const charm = this.glade.touched(x, y);
    if (charm) {
      this.tasks = [];
      if (this.glade.sleeping(charm)) this.queue(middle(charm), () => void this.wakeSpirit());
      else void this.glade.handle(charm);
      return null;
    }
    // After the crops: a hen on the pumpkins must not keep them from being picked.
    const animal = this.animalAt(x, y);
    if (animal) return this.pet(animal);
    const touched = this.propAt(x, y);
    const building = BUILDINGS.find(
      (b) => buildingSprite(b) === touched?.sprite && b.x === touched.x && b.y === touched.y,
    );
    if (building) {
      this.tasks = [];
      this.queue(doorOf(building), () => void this.goThrough(building));
      return null;
    }
    return this.walkTo(x, y);
  }

  /** A finger being dragged: only ever a walk. */
  walkTo(x: number, y: number): Point | null {
    if (this.panels.open || this.busy || this.tool) return null;
    const ground = this.world.pick(x, y);
    if (!ground) return null;
    this.tasks = [];
    this.seat = null;
    return this.mage.sendTo(ground);
  }

  /** Walk up to somebody and talk to them. */
  private visit(person: Neighbour): null {
    this.tasks = [];
    person.walker.stop();
    person.rest = 12;
    // A shopkeeper is talked to over the counter.
    const { x, y } = person.walker;
    const at = person.inside ? { x, y: y + 2 } : person.walker;
    this.queue(at, () => {
      this.mage.turnTo(person.walker);
      void this.talk(person);
    });
    return null;
  }

  /** Walk up to an animal and make a fuss of it, from the bank if it is swimming. */
  private pet(animal: Creature): null {
    const { walker } = animal;
    this.tasks = [];
    walker.stop();
    [animal.rest, animal.eating] = [12, false];
    const [dx, dy] = [this.mage.x - walker.x, this.mage.y - walker.y];
    const far = Math.max(1, Math.hypot(dx, dy));
    const beside = { x: walker.x + dx / far, y: walker.y + dy / far };
    this.queue(this.island.canStep(beside, beside) ? beside : walker, () => {
      animal.rest = 2.5;
      this.mage.turnTo(walker);
      // Out in the middle of the water it can only be waved to.
      if (Math.hypot(this.mage.x - walker.x, this.mage.y - walker.y) > 5) return;
      walker.turnTo(this.mage);
      animal.petted = this.clock;
      this.show("heart", walker, 1.6, -14, 1.4);
    });
    return null;
  }

  private animalAt(x: number, y: number): Creature | null {
    let best: Creature | null = null;
    for (const animal of this.animals) {
      const { walker } = animal;
      const at = project(walker.x, walker.y, walker.z);
      const sprite = this.atlas.get(`${animal.kind}.${walker.facing}.idle`);
      const [px, py] = [x - at.x - sprite.ox, y - at.y - sprite.oy];
      const spare = 4 * DETAIL;
      if (px < -spare || py < -spare || px > sprite.width + spare || py > sprite.height + spare)
        continue;
      if (!best || walker.x + walker.y > best.walker.x + best.walker.y) best = animal;
    }
    return best;
  }

  /** What was touched, out of everything that stands about: the nearest of it. */
  private propAt(x: number, y: number): Prop | null {
    let nearest: Prop | null = null;
    for (const prop of this.island.props) {
      const sprite = this.atlas.get(prop.sprite);
      const at = project(prop.x, prop.y, prop.level);
      if (!this.atlas.covers(sprite, x - at.x - sprite.ox, y - at.y - sprite.oy)) continue;
      if (!nearest || prop.x + prop.y > nearest.x + nearest.y) nearest = prop;
    }
    return nearest;
  }

  private pieceAt(x: number, y: number): Piece | null {
    let best: { piece: Piece; near: number } | null = null;
    for (const piece of this.room.pieces) {
      const middle = middleOf(piece);
      const sprite = this.atlas.get(pieceSprite(piece));
      const at = project(middle.x, middle.y, 0);
      if (!this.atlas.covers(sprite, x - at.x - sprite.ox, y - at.y - sprite.oy)) continue;
      const near = middle.x + middle.y;
      if (!best || near > best.near) best = { piece, near };
    }
    return best?.piece ?? null;
  }

  private personAt(x: number, y: number): Neighbour | null {
    let best: Neighbour | null = null;
    for (const person of this.around) {
      if (person.silent) continue;
      const { walker } = person;
      const at = project(walker.x, walker.y, walker.z);
      const sprite = this.atlas.get(spriteOf(person));
      const [px, py] = [x - at.x - sprite.ox, y - at.y - sprite.oy];
      // A little to spare round a person, who may be walking as the finger comes down.
      const spare = 5 * DETAIL;
      const hit = person.wander
        ? px > -spare && py > -spare && px < sprite.width + spare && py < sprite.height + spare
        : this.atlas.covers(sprite, px, py);
      if (hit && (!best || walker.x + walker.y > best.walker.x + best.walker.y)) best = person;
    }
    return best;
  }

  /**
   * The tile meant by a tap, out of those a tool works on: the nearest thing
   * whose picture was touched, or else the ground under the finger.
   */
  private targetAt(
    x: number,
    y: number,
    ground: Point | null,
    works: (col: number, row: number) => boolean,
  ): Point | null {
    let best: Point | null = null;
    const touch = (sprite: string, wx: number, wy: number, level: number) => {
      const s = this.atlas.get(sprite);
      const at = project(wx, wy, level);
      if (!this.atlas.covers(s, x - at.x - s.ox, y - at.y - s.oy)) return;
      if (!works(Math.floor(wx), Math.floor(wy))) return;
      if (!best || wx + wy > best.x + best.y) best = { x: wx, y: wy };
    };
    for (const prop of this.world.props)
      if (prop.clearable) touch(prop.sprite, prop.x, prop.y, prop.level);
    for (const { col, row, crop, stage } of this.world.allPlants())
      touch(
        `crop.${crop}.${stage}`,
        col + 0.5,
        row + 0.5,
        this.world.heightAt(col + 0.5, row + 0.5) ?? 1,
      );
    if (best) return tileOf(best);
    return ground && works(Math.floor(ground.x), Math.floor(ground.y)) ? tileOf(ground) : null;
  }

  // ---------------------------------------------------------------- tools

  /** Whether a tool has anything to do on a tile. */
  works(tool: Tool, col: number, row: number): boolean {
    if (this.indoors) {
      if (!this.room.own) return false;
      const standing = tileOf(this.mage);
      if (tool === "plus") return this.room.canBuild(col, row);
      if (tool === "minus") return this.room.canRemove(col, row, standing);
      return isPiece(tool) && this.room.placing(tool, col, row, standing) !== null;
    }
    const plant = this.world.plantAt(col, row);
    if (isCharm(tool)) return this.glade.works(tool, col, row);
    if (isCrop(tool)) return this.world.canPlant(col, row);
    if (tool === "plus") return plant !== undefined && plant.stage < RIPE;
    if (tool === "minus")
      return plant !== undefined || this.world.clearableAt(col, row) !== undefined;
    return tool === "share" && plant?.stage === RIPE;
  }

  private drop(): void {
    this.tool = null;
    this.multiplied = null;
    this.corner = null;
    this.outline = null;
    this.onChange();
  }

  /** A button pressed: take the tool up, or put it down again. */
  async take(tool: Tool): Promise<void> {
    if (this.panels.open || this.busy) return;
    const same = this.tool === tool;
    this.drop();
    if (same) return;
    this.tasks = [];
    this.seat = null;
    this.mage.stop();
    if (isCharm(tool)) {
      if (!this.known.has(tool)) return;
      if (this.indoors) return this.refuse(this.mage);
      this.tool = tool;
      return this.onChange();
    }
    if (!isCrop(tool) && !isPiece(tool) && !this.learned.has(tool)) return this.whereToLearn(tool);
    // Furniture is for indoors. Seeds are not, and nor is a map of the island.
    if (this.indoors ? isCrop(tool) || tool === "portal" || tool === "share" : isPiece(tool))
      return this.refuse(this.mage);
    // It is somebody else's house: the time may be changed in it, and nothing besides.
    if (this.indoors && !this.room.own && tool !== "clock") return this.refuse(this.mage);
    if (tool === "portal") return this.travel();
    if (tool === "clock") return this.turnTheClock();
    if (tool === "times") {
      const what = await this.panels.choose(
        words().game.whatToMultiply,
        this.panels.img("rune.times"),
        (["plus", "minus", ...(this.indoors ? [] : CROPS)] as const).map((id) => ({
          id,
          label: isCrop(id) ? words().game.plant(id) : words().spells[id],
          html: this.panels.img(`${isCrop(id) ? "icon" : "rune"}.${id}`, 3),
        })),
      );
      if (!what) return;
      this.multiplied = what as Tool;
    }
    this.tool = tool;
    this.onChange();
  }

  private async useTool(tool: Tool, x: number, y: number, ground: Point | null): Promise<void> {
    if (tool === "times") return this.multiply(x, y, ground);
    if (isCharm(tool)) {
      if (ground) this.glade.put(tool, tileOf(ground));
      return;
    }
    const at = this.targetAt(x, y, ground, (c, r) => this.works(tool, c, r));
    if (!at) {
      if (ground) this.refuse(middle(tileOf(ground)));
      return;
    }
    // Seeds stay in the hand, because nobody plants one.
    if (isCrop(tool)) {
      this.queue(middle(at), () => {
        if (this.world.canPlant(at.x, at.y)) this.apply(tool, at);
      });
      return;
    }
    if (isPiece(tool)) {
      this.apply(tool, at);
      this.drop();
      return;
    }
    if (tool === "share") return this.shareOut(at);
    if (await this.castOnce(tool)) {
      this.apply(tool, at);
      this.drop();
    }
  }

  /** Ask what one casting of a spell asks. A house is built with bricks. */
  private castOnce(tool: Tool): Promise<boolean> {
    if (this.indoors && tool === "plus")
      return this.cast(
        tool,
        brickQuestion(brickProblem(this.ladder.rung("bricks"), this.rng)),
        "bricks",
      );
    return this.cast(tool, this.sum(tool));
  }

  private sum(tool: Tool): Question {
    const spell = tool === "minus" ? "minus" : "plus";
    return lineQuestion(lineProblem(spell === "minus" ? -1 : 1, this.ladder.rung(spell), this.rng));
  }

  /** Ask a spell's question. Walking away from it changes nothing at all. */
  private async cast(
    spell: Tool,
    question: Question,
    skill: Skill = spell as Spell,
  ): Promise<boolean> {
    const result = await this.panels.ask(question, `rune.${spell}`);
    if (result) this.ladder.record(skill, result.clean);
    return result !== null;
  }

  /** What one planting, growing or taking away does to one tile. */
  private apply(tool: Tool, at: Point): void {
    if (isPiece(tool)) {
      const spot = this.room.placing(tool, at.x, at.y, tileOf(this.mage));
      if (!spot) {
        this.refuse(middle(at));
        return;
      }
      this.room.put(spot);
      this.carry(tool, -1);
      this.sparkle(middleOf(spot));
      return;
    }
    if (this.indoors) {
      if (tool === "plus") this.room.build(at.x, at.y);
      else this.room.remove(at.x, at.y);
      this.built = true;
    } else if (isCrop(tool)) this.world.plant(at.x, at.y, tool);
    else if (tool === "plus") this.world.grow(at.x, at.y);
    else this.world.clear(at.x, at.y);
    const spot = middle(at);
    // Adding goes down into the ground, taking away comes up out of it.
    if (tool === "plus") this.show("rune.plus", spot, 2.4, 42);
    else if (tool === "minus") this.show("rune.minus", spot, 0.6, -42);
    this.sparkle(spot);
  }

  private async shareOut(at: Point): Promise<void> {
    const patch = this.world.patch(at.x, at.y);
    const crop = this.world.plantAt(at.x, at.y)?.crop;
    // One of something cannot be shared.
    if (!crop || patch.length < 2) return this.refuse(middle(at));
    const problem = shareProblem(patch.length, this.ladder.rung("share"), this.rng);
    if (!(await this.cast("share", shareQuestion(problem)))) return;
    for (const tile of patch.slice(0, problem.total)) this.pick(tile);
    this.drop();
    if (BED.some((b) => b.x === at.x && b.y === at.y)) this.fulfil("share");
  }

  private async multiply(x: number, y: number, ground: Point | null): Promise<void> {
    const what = this.multiplied;
    if (!what) return;
    const at =
      this.targetAt(x, y, ground, (c, r) => this.works(what, c, r)) ?? (ground && tileOf(ground));
    if (!at) return;
    const from = this.corner;
    if (!from || (from.x === at.x && from.y === at.y)) {
      this.corner = at;
      return;
    }
    const [cols, rows] = [Math.abs(at.x - from.x) + 1, Math.abs(at.y - from.y) + 1];
    if (cols > LONGEST || rows > LONGEST) return this.refuse(middle(at));
    const squares = Array.from({ length: rows * cols }, (_, i) => ({
      x: Math.min(from.x, at.x) + (i % cols),
      y: Math.min(from.y, at.y) + Math.floor(i / cols),
    }));
    // Indoors each square can be waiting for the one before it.
    const live = this.indoors
      ? this.room.inOrder(squares, what === "minus" ? "minus" : "plus", tileOf(this.mage))
      : squares.filter((s) => this.works(what, s.x, s.y));
    this.corner = null;
    // Said before any sum is asked: a right answer has to be worth something.
    if (!live.length) return this.refuse(middle(at));
    this.outline = { squares, live: new Set(live.map((s) => `${s.x},${s.y}`)) };
    this.busy = true;
    // Long enough to see what was drawn.
    await new Promise((resolve) => setTimeout(resolve, 600));
    // Once by hand, and then as many times as there are squares.
    const cast =
      (isCrop(what) || (await this.castOnce(what))) &&
      (await this.cast("times", arrayQuestion(rows, cols, this.ladder.rung("times"))));
    this.busy = false;
    this.outline = null;
    if (!cast) return;
    for (const square of live) this.apply(what, square);
    this.drop();
  }

  /** Where she is on the map: indoors, where the building is. */
  private whereabouts() {
    const at = this.indoors ? doorOf(this.building) : this.mage;
    return toMark(at.x, at.y);
  }

  private async travel(
    header = this.panels.img("rune.portal"),
    say = words().game.whereTo,
  ): Promise<void> {
    const here = this.whereabouts();
    const places = PLACES.map((p) => ({ ...p, mark: toMark(p.x, p.y) })).filter(
      ({ mark }) => mark.x !== here.x || mark.y !== here.y,
    );
    const id = await this.panels.map(
      header,
      places.every((p) => this.reached.has(p.id)) ? say : `${say} ${words().game.walkFirst}`,
      this.map,
      here,
      places.map((p) => ({
        id: p.id,
        name: words().places[p.id],
        mark: p.mark,
        open: this.reached.has(p.id),
      })),
    );
    const to = places.find((p) => p.id === id);
    if (!to) return;
    // Seen from the mountain, by somebody who has not been taught to go there.
    if (!this.learned.has("portal")) return this.whereToLearn("portal");
    const question = portalQuestion(here, to.mark, this.ladder.rung("portal"), this.map);
    if (!(await this.cast("portal", question))) return;
    this.busy = true;
    const at = this.world.nearestOpen(to);
    const there = { ...at, z: this.world.heightAt(at.x, at.y) ?? 0 };
    const portal = new Portal(besideHer(this.world, this.mage), there);
    this.portal = portal;
    this.mage.turnTo(portal.here);
    this.sparkle(portal.here);
    await new Promise<void>((resolve) => {
      this.arrived = resolve;
    });
    this.busy = false;
    if (id === GOAL) this.fulfil("portal");
  }

  private async turnTheClock(): Promise<void> {
    const now = this.hour;
    const hours = await this.panels.chooseHour(now, isNight);
    if (!hours) return;
    if (await this.cast("clock", clockQuestion(now, hours, this.ladder.rung("clock")))) {
      this.hoursToTurn = hours;
      this.turnedFrom = isNight(this.hour);
      this.show("rune.clock", this.mage, 3, -14);
    }
  }

  // ------------------------------------------------------------- the house

  carry(item: Item, by: number): void {
    this.basket.set(item, (this.basket.get(item) ?? 0) + by);
    this.onChange();
  }

  /** Out by standing on the mat; in by walking up against the door. */
  private useDoor(steer: Point): void {
    if (this.busy || this.panels.open || this.mage.travelling) return;
    if (this.indoors) {
      const at = tileOf(this.mage);
      if (at.x === this.room.mat.x && at.y === this.room.mat.y) void this.goThrough(null);
      return;
    }
    if (!steer.x && !steer.y) return;
    const building = BUILDINGS.find(
      (b) => (b.turn ? steer.x : steer.y) < -0.3 && isAtDoor(b, this.mage),
    );
    if (building) void this.goThrough(building);
  }

  /** In at a building's door, or for null back out of the one she is in. */
  private async goThrough(into: Building | null): Promise<void> {
    this.busy = true;
    this.mage.stop();
    this.drop();
    await this.onTravel();
    this.tasks = [];
    this.effects = [];
    this.indoors = into !== null;
    if (into) this.building = into;
    if (into === COTTAGE) this.beenIn = true;
    this.mage.world = this.world;
    const door = doorOf(this.building);
    // Out is the way the door faces; every room is seen with its door at the near side.
    const out = !into && this.building.turn ? { x: 1, y: 0 } : { x: 0, y: into ? -1 : 1 };
    this.mage.appear(into ? this.room.spawn : { x: door.x + out.x * 0.4, y: door.y + out.y * 0.4 });
    this.mage.turnTo({ x: this.mage.x + out.x, y: this.mage.y + out.y });
    this.busy = false;
  }

  /** What to do with a piece of furniture: use it, turn it, or take it away. */
  private async handle(piece: Piece): Promise<void> {
    const { name } = piece;
    // Whatever stands in the shop is there to be sold.
    const vera = this.people.find((p) => p.walker.world === this.room && p.inside);
    if (vera) return this.talk(vera);
    if (!this.room.own || isFixture(name)) return this.use(piece);
    const { img } = this.panels;
    const icon = (name: string) => img.call(this.panels, name, 3);
    const use = piece.name === "bed" ? "moon" : FIRES.includes(piece.name) ? "sun" : "hand";
    const what = await this.panels.choose(
      words().game.withPiece(name),
      icon(`icon.${piece.name}`),
      [
        { id: "use", label: words().buttons.use, html: icon(use) },
        { id: "turn", label: words().buttons.turn, html: icon("turn") },
        { id: "take", label: words().buttons.take, html: icon("basket") },
      ],
    );
    if (what === "use") this.use(piece);
    else if (what === "turn") {
      if (!this.room.turnRound(piece, tileOf(this.mage))) this.refuse(middleOf(piece));
    } else if (what === "take") {
      this.room.takeUp(piece);
      this.show(`icon.${piece.name}`, middleOf(piece), 1, -40);
      this.carry(name, 1);
    }
  }

  private use(piece: Piece): void {
    if (piece.name === "telescope") {
      this.mage.turnTo(middleOf(piece));
      if (isNight(this.hour)) {
        void lookAtStars(this.panels, this.joined);
        return;
      }
      // No stars by day. What would bring them out is the hourglass.
      this.refuse(middleOf(piece));
      this.show("rune.clock", middleOf(piece), 1.6, -14, 2);
      this.panels.note(words().game.noStars);
      return;
    }
    if (SEATS.includes(piece.name)) {
      this.seat = { piece, since: this.clock };
      return;
    }
    this.mage.turnTo(middleOf(piece));
    this.hopped = this.clock;
    if (FIRES.includes(piece.name)) this.room.light(piece);
    if (!FIRES.includes(piece.name) || piece.lit) this.sparkle(middleOf(piece));
  }

  /** While she lies in bed a moon drifts up now and then; in the bath, a bubble. */
  private rest(seconds: number): void {
    if (!this.seat || this.seat.piece.name === "chair") return;
    const { piece, since } = this.seat;
    const beat = (at: number) => Math.floor((at - since) / 1.8);
    if (beat(this.clock) !== beat(this.clock - seconds))
      this.show(piece.name === "bed" ? "moon" : "spark", this.seated(piece), 2.4, -16, 1.6);
  }

  private seated({ name, turn, ...at }: Piece): Point {
    const middle = middleOf({ name, turn, ...at });
    const front = FRONT[turn] ?? { x: 0, y: 0 };
    // Up at the pillow end of a bed, and leaning against the end of a bath.
    const back = name === "chair" ? 0 : name === "bed" ? 0.36 : 0.3;
    return { x: middle.x - front.x * back, y: middle.y - front.y * back };
  }

  private drawMage(scene: Scene): void {
    if (this.seat) {
      const { piece } = this.seat;
      const at = this.seated(piece);
      const facing = (2 - piece.turn * 2 + 8) % 8;
      const z = SEATED[piece.name] ?? 0;
      const spot = place(at.x, at.y, z);
      // No shadow, and no pale shape of the legs that the furniture hides.
      // In a bed or a bath only the top of her shows.
      const pose = piece.name === "chair" ? "sit" : "idle";
      scene.moving.add(this.atlas.get(`mage.${facing}.${pose}`), spot.x, spot.y, spot.depth);
      return;
    }
    const since = (this.clock - this.hopped) / HOP;
    const { x, y, z, facing, walking, frame } = this.mage;
    const up = since < 1 ? Math.sin(since * Math.PI) * 0.6 : 0;
    addPerson(
      scene,
      this.atlas,
      "mage",
      { x, y, z: z + up, facing, walking, frame },
      { followed: true },
    );
  }

  // ---------------------------------------------------------------- people

  private pick(at: Point): void {
    if (this.world.plantAt(at.x, at.y)?.stage !== RIPE) return;
    const crop = this.world.uproot(at.x, at.y)?.crop;
    if (!crop) return;
    this.show(`icon.${crop}`, middle(at), 1, -40);
    this.carry(crop, 1);
  }

  private header(person: Person): string {
    return `${this.panels.img(spriteOf(person), person.name ? 2 : 1)}<h2>${person.name}</h2>`;
  }

  /** How far along somebody's errand is. */
  progress(person: Person): { done: number; of: number; icon: string } | null {
    if (person.asks === "brambles") {
      const left = this.island.props.filter((p) => p.sprite === "bramble").length;
      return { done: BRAMBLE_COUNT - left, of: BRAMBLE_COUNT, icon: "bramble" };
    }
    return null;
  }

  /** Every place there is can be seen from the observatory, and then travelled to. */
  private lookOut(header: string): Promise<void> {
    this.reachEverywhere();
    return this.travel(header, words().game.wholeIsland);
  }

  private async talk(person: Neighbour): Promise<void> {
    person.met = true;
    const img = this.panels.img.bind(this.panels);
    const lesson = (spell: Spell) => spellLesson(spell, this.ladder, img, this.map);
    const header = this.header(person);
    if (person.id === "bruno") return this.panels.lesson(header, welcome(img));
    if (person.id === "vera") return this.trade(header);
    if (person.id === "nora") {
      return this.lookOut(header);
    }
    if (person.id === "mira") return this.panels.lesson(header, gardening(img));
    if (!person.teaches) return this.panels.lesson(header, [...lesson("plus"), ...lesson("minus")]);

    const spell = person.teaches;
    const pages = lesson(spell);
    // The great tree wants its brambles cleared first; everybody else gives theirs for the asking.
    const errand = this.progress(person);
    if (!this.learned.has(spell) && errand && errand.done < errand.of)
      return this.panels.lesson(header, [this.errand(person, spell)]);
    if (!person.asks) person.quest ??= "open";
    const quest = person.quest === "open" ? [this.setQuest(spell as Quest)] : [];
    // Somebody who has been before is reminded what there is to do, and then how.
    if (this.learned.has(spell)) return this.panels.lesson(header, [...quest, ...pages]);

    this.learned.add(spell);
    this.onChange();
    this.show(`rune.${spell}`, this.mage, 2.6, -16, 2.2);
    this.sparkle(this.mage);
    // A moment to see it before the lesson covers it up.
    this.busy = true;
    await new Promise((resolve) => setTimeout(resolve, 1300));
    this.busy = false;
    await this.panels.lesson(header, pages);
    // On a sheet of its own, so that it is seen by whoever closes the lesson early.
    if (quest.length) await this.panels.lesson(header, quest);
  }

  /** Something to do with a spell at once, and all that it takes to do it. */
  private setQuest(spell: Quest): Page {
    if (spell === "portal") this.reached.add(GOAL);
    if (spell === "share")
      for (const { x, y } of BED) {
        if (this.island.plantAt(x, y)?.stage === RIPE) continue;
        this.island.uproot(x, y);
        this.island.plant(x, y, "carrot", RIPE);
      }
    return questOf(spell, this.panels.img.bind(this.panels), this.map, isNight(this.hour));
  }

  /** She has done what somebody hoped she would, if they had asked. */
  private fulfil(spell: Quest): void {
    const person = this.people.find((p) => p.teaches === spell);
    if (person?.quest !== "open") return;
    person.quest = "done";
    this.hopped = this.clock;
    this.sparkle(this.mage);
    this.panels.note(words().quests.done(person.name));
  }

  /** Selling and buying, one thing after another, until the sheet is closed. */
  private async trade(header: string): Promise<void> {
    for (;;) {
      const { band } = this.ladder;
      const each = cropPrice(band);
      const wish = await this.panels.shop(
        header,
        this.purse,
        CROPS.map((item) => ({ item, count: this.basket.get(item) ?? 0, price: each })),
        [...PIECES]
          .map((item) => ({ item, price: priceOf(item, band) }))
          .sort((a, b) => a.price - b.price),
      );
      if (!wish) return;
      if (wish.verb === "sell") await this.sell(wish.item as Crop, each);
      else await this.buy(wish.item as PieceName, priceOf(wish.item as PieceName, band));
    }
  }

  private async sell(crop: Crop, each: number): Promise<void> {
    const held = this.basket.get(crop) ?? 0;
    const icon = this.panels.img(`icon.${crop}`, 3);
    // Never all of it without asking: she may want to keep some.
    const amounts = [...new Set([1, 2, 5, 10, Math.min(held, 40)])].filter((n) => n <= held);
    amounts.sort((a, b) => a - b);
    const count =
      amounts.length === 1
        ? 1
        : Number(
            await this.panels.choose(
              words().game.howManyToSell(crop),
              icon,
              amounts.map((n) => ({ id: String(n), html: String(n), label: String(n) })),
            ),
          );
    if (!count) return;
    const total = count * each;
    const answer = await this.panels.ask(
      coinQuestion(total, this.ladder.rung("coins")),
      `icon.${crop}`,
    );
    if (!answer) return;
    this.ladder.record("coins", answer.clean);
    this.purse += total;
    this.carry(crop, -count);
  }

  private async buy(piece: PieceName, price: number): Promise<void> {
    const icon = this.panels.img(`icon.${piece}`);
    if (!(await this.panels.pay(icon, price, this.purse))) return;
    this.purse -= price;
    this.carry(piece, 1);
  }

  /** What is wanted, how much of it there is, and what it earns. */
  private errand(person: Person, spell: Spell): Page {
    const { done, of, icon } = this.progress(person) ?? { done: 0, of: 0, icon: "" };
    const wanted = Array.from(
      { length: of },
      (_, i) => `<span class="${i < done ? "have" : "want"}">${this.panels.img(icon, 1)}</span>`,
    ).join("");
    const text = words().game.clearBrambles(spell);
    const how = this.panels.img("rune.minus");
    return {
      text,
      html: `<div class="errand">${how}<div>${wanted}</div><svg class="arrow" viewBox="0 0 24 24"><path d="M12 3v17m-7-7l7 7 7-7"/></svg>${this.panels.img(`rune.${spell}`, 3)}</div>`,
    };
  }

  /** A rune nobody has given her yet says who has it, and where they are. */
  private async whereToLearn(spell: Spell): Promise<void> {
    const person = this.people.find((p) => p.teaches === spell);
    if (person) await this.whereIs(person, spell);
  }

  private async whereIs(person: Person, spell: Spell): Promise<void> {
    const who = person.name || words().game.greatTree;
    await this.panels.map(
      `${this.panels.img(`rune.${spell}`)}${this.header(person)}`,
      words().game.canTeach(who, spell),
      this.map,
      this.whereabouts(),
      [{ id: person.id, name: who, mark: toMark(person.x, person.y), open: true }],
    );
  }

  // ---------------------------------------------------------------- being seen

  private levelAt(at: Point): number {
    return this.world.heightAt(at.x, at.y) ?? (this.indoors ? 0 : 1);
  }

  private show(sprite: string, at: Point, level: number, vy: number, life = 1): void {
    const from = project(at.x, at.y, this.levelAt(at) + level);
    this.effects.push({ sprite, x: from.x, y: from.y, vx: 0, vy: vy * DETAIL, age: 0, life });
  }

  private sparkle(at: Point): void {
    const from = project(at.x, at.y, this.levelAt(at) + 0.6);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + this.clock;
      this.effects.push({
        sprite: "spark",
        x: from.x,
        y: from.y,
        vx: Math.cos(angle) * 40 * DETAIL,
        vy: (Math.sin(angle) * 26 - 12) * DETAIL,
        age: 0,
        life: 0.6,
      });
    }
  }

  /** A handful of paper lanterns, let go one after another, that drift up out of sight. */
  private lanterns(at: Point): void {
    const from = project(at.x, at.y, this.levelAt(at) + 1);
    for (let i = 0; i < 9; i++) {
      const across = (((i * 7) % 9) - 4) * 5 * DETAIL;
      const vy = -(34 + ((i * 5) % 7) * 4) * DETAIL;
      this.effects.push({
        ...{ sprite: `lantern.${i % 3}`, x: from.x, y: from.y, vx: across, vy },
        ...{ age: -i * 0.22, life: 5.5 },
      });
    }
    this.sparkle(at);
  }

  private refuse(at: Point): void {
    this.show("cross", at, 0.5, -4, 0.6);
  }

  /** Everything that moves, for this frame. */
  draw(scene: Scene): void {
    for (const batch of [scene.moving, scene.movingShadows, scene.followed, scene.signs])
      batch.clear();
    scene.glowing.clear();
    scene.glints = [];
    this.drawMage(scene);
    const float = Math.round(Math.sin(this.clock * 3) * 1.5 * DETAIL);
    const invite = (sprite: string, x: number, y: number, z: number) => {
      const at = place(x, y, z);
      scene.signs.add(this.atlas.get("bubble"), at.x, at.y + float, 0);
      scene.signs.add(this.atlas.get(sprite), at.x, at.y + float - 3 * DETAIL, 0);
    };
    // Until each has been tried once: the door can be opened, and the house can be built on.
    if (!this.indoors && !this.beenIn) invite("hand", DOOR.x, DOOR.y - 0.5, 4.6);
    if (!this.indoors && !this.people.find((p) => p.id === "vera")?.met)
      invite("coin", SHOP.x + 1.5, SHOP.y, 6.2);
    if (this.indoors && this.room.own && !this.built && !this.tool)
      invite("rune.plus", 12.5, 8.5, 1.2);
    if (!this.indoors) {
      // The city's clock tells the time that it is.
      const hands = place(CLOCK.x, CLOCK.y, 1);
      const frame = Math.floor((this.hour % 12) * 2);
      scene.moving.add(this.atlas.get("clock.hands"), hands.x, hands.y, hands.depth, frame);
    }
    if (!this.indoors) this.glade.show(scene, this.clock);
    if (!this.indoors) for (const animal of this.animals) this.drawAnimal(scene, animal);
    for (const person of this.around) {
      if (person.id !== TREE) addPerson(scene, this.atlas, person.id, person.walker);
      const thought = this.thought(person);
      if (!thought) continue;
      const at = place(person.walker.x, person.walker.y, person.walker.z);
      const y = at.y - (person.id === TREE ? 146 : 67) * DETAIL + float;
      scene.signs.add(this.atlas.get("bubble"), at.x, y, 0);
      scene.signs.add(this.atlas.get(thought), at.x, y - 3 * DETAIL, 0);
    }
    this.markSquares(scene);
    if (this.tool) {
      const at = place(this.mage.x, this.mage.y, this.mage.z);
      const icon = `${isCrop(this.tool) || isPiece(this.tool) || isCharm(this.tool) ? "icon" : "rune"}.${this.tool}`;
      scene.signs.add(this.atlas.get(icon), at.x, at.y - 60 * DETAIL + float, 0);
    }
    for (const e of this.effects) {
      if (e.age < 0) continue;
      const [x, y] = [Math.round(e.x + e.vx * e.age), Math.round(e.y + e.vy * e.age)];
      const sprite = this.atlas.get(e.sprite);
      const frame = Math.min(sprite.frames - 1, Math.floor((e.age / e.life) * sprite.frames));
      scene.signs.add(sprite, x, y, 0, frame);
    }
  }

  private drawAnimal(scene: Scene, { kind, walker, eating, petted }: Creature): void {
    const since = this.clock - petted;
    // Two little jumps, for joy.
    const up = since < 0.7 ? Math.abs(Math.sin((since / 0.35) * Math.PI)) * 5 * DETAIL : 0;
    addPerson(scene, this.atlas, kind, walker, {
      as: walker.walking ? `walk.${walker.frame >> 1}` : eating ? "eat" : "idle",
      shadow: swims(kind) ? null : shadowOf(kind),
      up: Math.round(up),
    });
  }

  /** What somebody has on their mind: a spell to give, then what they would like for it. */
  private thought(person: Neighbour): string | null {
    if (person.silent) return null;
    if (!person.met)
      return person.teaches
        ? `rune.${person.teaches}`
        : person.id === "lena"
          ? "rune.plus"
          : person.id === "mira"
            ? "icon.carrot"
            : person.id === "vera"
              ? "coin"
              : person.id === "nora"
                ? "moon"
                : "hand";
    if (!person.teaches) return null;
    if (person.quest === "open") return `rune.${person.teaches}`;
    if (this.learned.has(person.teaches)) return null;
    if (person.asks === "brambles")
      return this.progress(person)?.done === BRAMBLE_COUNT
        ? `rune.${person.teaches}`
        : "rune.minus";
    return null;
  }

  private markSquares(scene: Scene): void {
    const mark = (at: Point, dim = false) => {
      const level = this.levelAt(middle(at));
      const spot = place(at.x, at.y, level);
      scene.moving.add(
        this.atlas.get(dim ? "square.dim" : "square"),
        spot.x,
        spot.y,
        spot.depth + 3,
      );
    };
    if (this.outline) {
      for (const s of this.outline.squares) mark(s, !this.outline.live.has(`${s.x},${s.y}`));
      return;
    }
    if (this.corner) {
      mark(this.corner);
      return;
    }
    const tool = this.multiplied ?? this.tool;
    if (!tool) return;
    const { x, y } = tileOf(this.mage);
    const range = isCrop(tool) ? 3 : MARKED;
    for (let row = y - range; row <= y + range; row++)
      for (let col = x - range; col <= x + range; col++)
        if (this.works(tool, col, row)) mark({ x: col, y: row });
  }

  async openOptions(): Promise<void> {
    if (!this.panels.open && !this.busy) await openOptions(this.panels, this);
  }

  /** For playing about, from the options: nobody has to be found first. */
  learnAllSpells(): void {
    for (const spell of SPELLS) this.learned.add(spell);
    this.onChange();
  }

  /** The tree of what there is to find out, from anywhere; or where to begin. */
  async openTree(): Promise<void> {
    if (this.panels.open || this.busy) return;
    this.drop();
    if (this.known.size) return this.glade.openTree();
    await this.panels.map(
      this.panels.img("spirit.moss.1.sit"),
      words().game.asleep,
      this.map,
      this.whereabouts(),
      [
        {
          id: "spirit",
          name: words().about.spirit.name,
          mark: toMark(SLEEPER.x, SLEEPER.y),
          open: true,
        },
      ],
    );
  }

  private async wakeSpirit(): Promise<void> {
    const { panels } = this;
    const img = panels.img.bind(panels);
    await this.glade.wake(() => panels.lesson(img("spirit.moss.1.idle"), spiritLesson(img)));
  }

  /** For playing about, from the options. */
  learnTree(): void {
    this.glade.knowAll();
  }

  /** Everywhere there is, whether she has been there or not. */
  reachEverywhere(): void {
    for (const { id } of PLACES) this.reached.add(id);
  }

  /** For the browser tests: every spell, and everywhere to go with them. */
  learnEverything(): void {
    this.learnAllSpells();
    this.reachEverywhere();
    this.onChange();
  }
}
