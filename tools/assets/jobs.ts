// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Every asset in the game, by name, with how each is drawn. */

import { ANIMAL_KINDS, swims } from "../../src/world/animals";
import { BUILDINGS, buildingSprite } from "../../src/world/buildings";
import { type CharmName, WAYS } from "../../src/world/charms";
import { VARIETIES, buildIsland } from "../../src/world/island";
import { LONG, PIECES, RUGS, STYLES, TINTED, TINTS } from "../../src/world/room";
import { COATS } from "../../src/world/spirits";
import {
  PATCH,
  cliffSprite,
  cliffsAt,
  foamSprite,
  shoreAt,
  shoreSprite,
} from "../../src/world/terrain";
import type { World } from "../../src/world/world";
import { renderFigure } from "./figure";
import { type AnimalPose, animal, sizeOf } from "./models/animals";
import { RAY_FRAMES, charms, ray } from "./models/charms";
import { home } from "./models/coat";
import * as ground from "./models/ground";
import { cottage, shop, warehouse } from "./models/houses";
import {
  boards,
  chest,
  clock,
  corner,
  counter,
  flags,
  furniture,
  globe,
  mat,
  rug,
  telescope,
  wall,
  works,
} from "./models/indoors";
import * as landmarks from "./models/landmarks";
import { FACINGS, LOOKS, type Pose, WALK_FRAMES, person } from "./models/people";
import * as plants from "./models/plants";
import * as signs from "./models/signs";
import { type SpiritPose, spirit } from "./models/spirit";
import * as village from "./models/village";
import {
  MID,
  Model,
  type RenderOptions,
  type Sprite,
  VOXEL,
  render,
  renderShadow,
  shrunk,
  turned,
} from "./voxel";

/** A sprite still to be drawn: each stands alone, so they can be shared out among threads. */
export interface Job {
  /** Usually one, but a thing and its shadow are drawn from one model. */
  names: string[];
  /** The frames of each. */
  draw: () => Sprite[][];
}

/** Every kind of building there is. */
const BUILT: Record<string, (number: number, name: string) => Model> = {
  cottage,
  house: (number, name) => home(name, number),
  town: (number, name) => home(name, number),
  tower: village.tower,
  warehouse,
  shop,
  clocktower: landmarks.clockTower,
  lighthouse: landmarks.lighthouse,
  observatory: landmarks.observatory,
};

type Add = (name: string, model: () => Model, options?: RenderOptions) => void;
type Film = (name: string, count: number, model: (frame: number) => Model) => void;

/** Everything in the game, always in the same order. */
export function jobs(): Job[] {
  const list: Job[] = [];
  const island = buildIsland();
  const ramparts = new Set(
    island.props.map((p) => p.sprite).filter((sprite) => sprite.startsWith("rampart")),
  );
  const add: Add = (name, model, options) =>
    void list.push({ names: [name], draw: () => [[render(model(), options)]] });
  const film: Film = (name, count, model) =>
    void list.push({
      names: [name],
      draw: () => [Array.from({ length: count }, (_, i) => render(model(i), { light: "flat" }))],
    });
  /** Anything that stands on the ground, with the shadow it throws. */
  const prop = (
    name: string,
    model: () => Model,
    light: "soft" | "hard" = "soft",
    outline = true,
  ) => {
    list.push({
      names: [name, `${name}.shadow`],
      draw: () => {
        const made = model();
        return [[render(made, { light, outline })], [renderShadow(made)]];
      },
    });
  };

  for (let y = 0; y < PATCH; y++)
    for (let x = 0; x < PATCH; x++) {
      add(`grass.${x}.${y}`, () => ground.grass(x, y), { light: "flat" });
      film(`water.${x}.${y}`, ground.WATER_FRAMES, (f) => ground.water(x, y, f));
    }
  for (let mask = 1; mask < 16; mask++)
    for (const kind of ["dirt", "sand", "paved", "rock", "frost"] as const)
      if (mask < 15 || kind === "paved")
        add(`ground.${kind}.${mask}`, () => ground.overlay(kind, mask), { light: "flat" });
  for (const kind of ["dirt", "sand", "rock", "frost"] as const)
    for (let y = 0; y < PATCH; y++)
      for (let x = 0; x < PATCH; x++)
        add(`ground.${kind}.15.${x}.${y}`, () => ground.open(kind, x, y), { light: "flat" });
  add("soil", () => ground.soil(), { light: "hard" });
  for (const side of [0, 1] as const) {
    add(`stairs.${side}`, () => ground.stairs(side), { light: "hard" });
  }
  drawEdges(island, add, film);
  add("bridge", () => ground.bridge(), { light: "hard" });
  add("bridge.x", () => ground.bridge("x"), { light: "hard" });

  for (const [kind, count] of Object.entries(VARIETIES))
    for (let i = 0; i < count; i++) {
      const name = `${kind}.${i}`;
      if (kind === "flowers") add(name, () => plants.flowers(i), { light: "hard" });
      else if (kind === "tuft") add(name, () => plants.tuft(i), { light: "flat" });
      else if (kind === "rock") prop(name, () => village.rock(i));
      else if (kind === "crag") prop(name, () => landmarks.crag(i));
      else prop(name, () => plants[kind as "oak"](i));
    }
  prop("bramble", () => plants.bramble());
  prop("great-tree", () => plants.greatTree());
  for (const stage of [0, 1, 2] as const) {
    prop(`crop.carrot.${stage}`, () => plants.carrots(stage), "hard", false);
    prop(`crop.cabbage.${stage}`, () => plants.cabbages(stage), "soft", stage === 2);
    prop(`crop.pumpkin.${stage}`, () => plants.pumpkins(stage), "soft", stage === 2);
  }

  // Only the ways round that they stand.
  const standing = new Map(BUILDINGS.map((b) => [buildingSprite(b), b]));
  for (const [sprite, { name, turn, number = 0 }] of standing) {
    const [kind = ""] = name.split(".");
    const model = BUILT[kind];
    if (!model) throw new Error(`nobody knows how to build a ${name}`);
    // What is round is lit softly, or its curve would come out in stripes.
    const light = /tower$|lighthouse|observatory/.test(name) ? "soft" : "hard";
    prop(sprite, () => turned(model(number, name), turn), light);
  }
  film("clock.hands", landmarks.CLOCK_FRAMES, landmarks.clockHands);
  for (const piece of ramparts) {
    const mask = Number(piece.split(".")[1]);
    prop(piece, () => landmarks.rampart(mask), "hard", false);
  }
  prop("bastion", () => landmarks.bastion());
  for (const turn of [0, 1])
    prop(`arch.${turn}`, () => turned(landmarks.arch(), turn), "hard", false);
  prop("gatetower", () => landmarks.gateTower(), "hard");
  prop("fountain", () => landmarks.fountain());
  // Afloat, with no ground to throw a shadow on.
  add("ship", () => landmarks.ship(), { light: "soft", outline: true });
  prop("barrel", () => landmarks.barrel());
  prop("nets", () => landmarks.nets(), "hard");
  prop("glowcaps", () => landmarks.glowcaps());
  prop("well", () => village.well());
  prop("lamp", () => village.lamp(), "hard");
  prop("signpost", () => village.signpost(), "hard");
  prop("fence.post", () => village.fencePost(), "hard");
  for (let side = 0; side < 4; side++)
    prop(`fence.rail.${side}`, () => village.fenceRail(side), "hard");
  prop("easel", () => village.easel(), "hard");
  prop("sundial", () => village.sundial(), "hard");
  prop("boat", () => village.boat());
  prop("crate", () => village.crate(), "hard");

  for (const x of [0, 1])
    for (const y of [0, 1]) {
      add(`boards.${x}.${y}`, () => boards(x, y), { light: "hard" });
      add(`boards.dark.${x}.${y}`, () => boards(x, y, true), { light: "hard" });
    }
  for (let kind = 0; kind < RUGS; kind++) add(`rug.${kind}`, () => rug(kind), { light: "hard" });
  prop("chest", () => chest(), "hard");
  prop("clock", () => clock(), "hard");
  prop("counter", () => counter(false), "hard");
  prop("till", () => counter(true), "hard");
  add("mat", () => mat(), { light: "hard" });
  for (const x of [0, 1])
    for (const y of [0, 1]) add(`flags.${x}.${y}`, () => flags(x, y), { light: "hard" });
  const built = { light: "hard", ambient: 0.5 } as const;
  for (const style of STYLES) {
    const of = style === "home" ? "wall" : `wall.${style}`;
    for (const side of [0, 1] as const) {
      add(`${of}.${side}`, () => wall(side, false, false, style), built);
      add(`${of}.${side}.window`, () => wall(side, false, true, style), built);
      add(`${of}.${side}.low`, () => wall(side, true, false, style), built);
    }
    add(`${of}.corner`, () => corner(false, style), built);
    add(`${of}.corner.low`, () => corner(true, style), built);
  }
  prop("globe", () => globe());
  prop("works", () => works(), "hard");
  prop("telescope", () => telescope());
  for (const name of PIECES) {
    const model = furniture[name];
    const round = name === "lamp" || name === "bath" || name === "plant";
    for (let turn = 0; turn < 4; turn++)
      for (let tint = 0; tint < (TINTED.includes(name) ? TINTS : 1); tint++)
        prop(
          `${name}.${turn}${tint ? `.${tint}` : ""}`,
          () => turned(model(tint), turn),
          round ? "soft" : "hard",
        );
    const small = LONG.includes(name) ? 3 : 2;
    add(`icon.${name}`, () => shrunk(model(), small), {
      light: "hard",
      outline: true,
      ambient: 0.5,
    });
  }

  // What works by light: each way round that it can be put, dark and glowing.
  for (const [name, model] of Object.entries(charms)) {
    const soft = name !== "crystal" && name !== "prism";
    for (let turn = 0; turn < WAYS[name as CharmName]; turn++) {
      const made = (lit: boolean) =>
        name === "mirror" ? model(lit, turn) : turned(model(lit, 0), turn);
      prop(`charm.${name}.${turn}`, () => made(false), soft ? "soft" : "hard");
      if (name !== "mirror")
        add(`charm.${name}.${turn}.on`, () => made(true), {
          light: soft ? "soft" : "hard",
          outline: true,
        });
    }
    const face = name === "mirror" ? () => model(true, 1) : () => turned(model(true, 0), 1);
    add(`icon.${name}`, () => shrunk(face(), 2), { light: "hard", outline: true, ambient: 0.5 });
  }
  for (let turn = 0; turn < 4; turn++)
    list.push({
      names: [`ray.${turn}`],
      draw: () => [
        Array.from({ length: RAY_FRAMES }, (_, frame) =>
          render(turned(ray(frame), turn), { light: "flat", outline: false }),
        ),
      ],
    });

  /** The ways round that are drawn; the game shows the other three as these in a mirror. */
  const RIGHTWARD = [0, 1, 5, 6, 7];
  for (const [name, look] of Object.entries(LOOKS)) {
    const mirrored = /^(folk|home)/.test(name);
    const poses: Record<string, Pose> = { idle: "idle" };
    // Nobody else sits down, and those at home stay where they are.
    if (name === "mage") poses.sit = "sit";
    if (!name.startsWith("home"))
      for (let step = 0; step < WALK_FRAMES; step++) poses[`walk.${step}`] = { step };
    for (const facing of mirrored ? RIGHTWARD : [0, 1, 2, 3, 4, 5, 6, 7])
      for (const [pose, as] of Object.entries(poses))
        list.push({
          names: [`${name}.${facing}.${pose}`],
          draw: () => [
            [renderFigure(person(look, as), (facing / FACINGS) * Math.PI * 2, { mirrored })],
          ],
        });
  }

  // Animals take four steps where people take eight: theirs are too small to tell.
  for (const kind of ANIMAL_KINDS) {
    const how = { mirrored: true, afloat: swims(kind), scale: sizeOf(kind) };
    const poses: Record<string, AnimalPose> = { idle: "idle", eat: "eat" };
    for (let i = 0; i < 4; i++) poses[`walk.${i}`] = { step: i * 2 };
    for (const facing of RIGHTWARD)
      for (const [pose, as] of Object.entries(poses))
        list.push({
          names: [`${kind}.${facing}.${pose}`],
          draw: () => [[renderFigure(animal(kind, as), (facing / FACINGS) * Math.PI * 2, how)]],
        });
  }

  for (const coat of COATS) {
    const poses: Record<string, SpiritPose> = { idle: "idle", sit: "sit" };
    for (let i = 0; i < 4; i++) poses[`walk.${i}`] = { step: i * 2 };
    for (const facing of RIGHTWARD)
      for (const [pose, as] of Object.entries(poses))
        list.push({
          names: [`spirit.${coat}.${facing}.${pose}`],
          draw: () => [
            [
              renderFigure(spirit(coat, as), (facing / FACINGS) * Math.PI * 2, {
                mirrored: true,
                scale: 1.4,
              }),
            ],
          ],
        });
  }

  const sign = (name: string, draw: () => Sprite) =>
    void list.push({ names: [name], draw: () => [[draw()]] });
  for (const [name, draw] of Object.entries(signs.runes)) sign(`rune.${name}`, draw);
  for (const [name, draw] of Object.entries(signs.crops)) sign(`icon.${name}`, draw);
  for (const name of [
    "cross",
    "spark",
    "heart",
    "sun",
    "moon",
    "hand",
    "basket",
    "bubble",
    "halo",
    "turn",
    "coin",
  ] as const)
    sign(name, signs[name]);
  for (const [name, draw] of Object.entries(signs.cards)) sign(`card.${name}`, draw);
  for (let kind = 0; kind < 3; kind++) sign(`lantern.${kind}`, () => signs.lantern(kind));
  const flat = { light: "flat" } as const;
  add("square", () => signs.square(0xffe9a0), flat);
  add("square.dim", () => signs.square(0x9aa58c), flat);
  film("gate", 4, (f) => signs.pool(20 - f * 2, 12 - f * 3, 0xb9a2ff));

  const disc = (radius: number, inner: number) =>
    new Model([-16, 16, -16, 16, 0, VOXEL]).fill((x, y) => {
      const d = Math.hypot(x + MID, y + MID);
      return d < radius && d >= inner ? 0xfff3b0 : null;
    });
  add("person.shadow", () => disc(8, 0), { light: "flat" });
  add("shadow.small", () => disc(5, 0), { light: "flat" });
  add("shadow.big", () => disc(11, 0), { light: "flat" });
  film("marker", 6, (f) => disc(14 - f * 1.4, 11 - f * 1.4));
  return list;
}

/**
 * Shores and cliffs: only the pieces the island is made of. There are thousands
 * of possible ones, and it has a few hundred.
 */
function drawEdges(world: World, add: Add, film: Film): void {
  const done = new Set<string>();
  const once = (name: string, draw: () => void) => {
    if (done.has(name)) return;
    done.add(name);
    draw();
  };
  const lit = { light: "soft", tiled: true } as const;
  for (let row = -1; row <= world.size; row++)
    for (let col = -1; col <= world.size; col++) {
      const at = (patch: string) => patch.split(".").map(Number) as [number, number];
      const shore = shoreAt(world, col, row);
      if (shore) {
        const { mask, kinds, patch } = shore;
        once(shoreSprite(shore), () =>
          add(shoreSprite(shore), () => ground.shore(mask, kinds, ...at(patch)), lit),
        );
        once(foamSprite(shore), () =>
          film(foamSprite(shore), ground.FOAM_FRAMES, (f) => ground.foam(mask, ...at(patch), f)),
        );
      }
      for (const cliff of cliffsAt(world, col, row))
        once(cliffSprite(cliff), () =>
          add(
            cliffSprite(cliff),
            () => ground.cliff(cliff.mask, cliff.kinds, ...at(cliff.patch)),
            lit,
          ),
        );
    }
}
