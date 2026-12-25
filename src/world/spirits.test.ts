// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { beforeEach, describe, expect, test } from "bun:test";
import { BUDS, type Bud, TREE, canPay, costsOf, isOpen } from "../game/tree";
import { type Charm, type CharmName, Charms, glows } from "./charms";
import { type Card, Spirits } from "./spirits";
import { RIPE, World } from "./world";

const [Y, X, BACK] = [0, 1, 3];
let world: World;
let charms: Charms;
let spirits: Spirits;

beforeEach(() => {
  world = new World(24);
  for (let i = 0; i < 576; i++) world.tiles[i] = { kind: "land", level: 1 };
  charms = new Charms(world);
  spirits = new Spirits(world, charms);
});

const put = (name: CharmName, x: number, y: number, turn = 0): Charm => {
  const made = charms.place(name, x, y, turn);
  if (!made) throw new Error(`no room for a ${name} at ${x},${y}`);
  return made;
};
const settle = () => {
  for (let i = 0; i < 12; i++) charms.step();
};
const isLit = (charm: Charm) => {
  settle();
  return charm.lit.size > 0;
};

describe("light", () => {
  test("a bloom shines the way it faces, while there is a sun", () => {
    put("bloom", 2, 2, X);
    const [there, beside] = [put("skylily", 8, 2), put("skylily", 2, 8)];
    expect([isLit(there), isLit(beside)]).toEqual([true, false]);
    charms.day = false;
    expect(isLit(there)).toBe(false);
  });

  test("it is stopped by what stands in the way, by a cliff, and by distance", () => {
    put("bloom", 2, 2, X);
    const there = put("skylily", 8, 2);
    world.addObstacle({ x: 5.5, y: 2.5, radius: 0.3 });
    expect(isLit(there)).toBe(false);
    put("bloom", 2, 4, X);
    const high = put("skylily", 8, 4);
    world.setTile(6, 4, { kind: "land", level: 2 });
    expect(isLit(high)).toBe(false);
    put("bloom", 2, 6, X);
    expect(isLit(put("skylily", 20, 6))).toBe(false);
  });

  test("it goes over crops", () => {
    put("bloom", 2, 2, X);
    world.plant(4, 2, "pumpkin", RIPE);
    expect(isLit(put("skylily", 6, 2))).toBe(true);
  });

  test("a mirror turns it one way or, leaning the other way, the other", () => {
    put("bloom", 2, 10, X);
    const mirror = put("mirror", 6, 10, 0);
    const [down, up] = [put("skylily", 6, 14), put("skylily", 6, 6)];
    expect([isLit(down), isLit(up)]).toEqual([true, false]);
    charms.turn(mirror);
    expect([isLit(down), isLit(up)]).toEqual([false, true]);
  });

  test("light between mirrors does not go round for ever", () => {
    put("bloom", 3, 2, X);
    for (const [x, y, lean] of [
      [6, 2, 0],
      [6, 6, 1],
      [2, 6, 0],
      [2, 2, 1],
    ] as const)
      put("mirror", x, y, lean);
    settle();
    expect(charms.rays.length).toBeLessThan(300);
  });

  test("a prism is or, and sends it every other way", () => {
    const stones = [put("touch", 2, 5, X), put("touch", 5, 2, Y)];
    put("prism", 5, 5);
    const outs = [put("skylily", 9, 5), put("skylily", 5, 9)];
    const table = [0, 1, 2, 3].map((n) => {
      for (const [i, stone] of stones.entries()) stone.on = Boolean(n & (1 << i));
      return outs.map(isLit);
    });
    expect(table).toEqual([
      [false, false],
      [true, true],
      [true, true],
      [true, true],
    ]);
  });

  test("a crystal is and", () => {
    const stones = [put("touch", 2, 5, X), put("touch", 5, 2, Y)];
    put("crystal", 5, 5, X);
    const out = put("skylily", 9, 5);
    const table = [0, 1, 2, 3].map((n) => {
      for (const [i, stone] of stones.entries()) stone.on = Boolean(n & (1 << i));
      return isLit(out);
    });
    expect(table).toEqual([false, false, false, true]);
  });

  test("a moonbud is not", () => {
    const stone = put("touch", 2, 5, X);
    const bud = put("moonbud", 5, 5, X);
    const out = put("skylily", 9, 5);
    expect(isLit(out)).toBe(true);
    stone.on = true;
    expect(isLit(out)).toBe(false);
    expect(glows(bud, true)).toBe(false);
  });

  test("a moonbud that shines on itself blinks", () => {
    const bud = put("moonbud", 5, 5, X);
    put("mirror", 8, 5, 0);
    put("mirror", 8, 8, 1);
    put("mirror", 5, 8, 0);
    const seen = Array.from({ length: 8 }, () => {
      charms.step();
      return bud.lit.size;
    });
    expect(seen).toEqual([1, 0, 1, 0, 1, 0, 1, 0]);
  });

  test("two moonbuds facing each other remember which was touched last", () => {
    // Each keeps the other dark, and a touchstone beside each can put it out.
    const [a, b] = [put("moonbud", 5, 10, X), put("moonbud", 10, 10, BACK)];
    const [setA, setB] = [put("touch", 5, 5, Y), put("touch", 10, 5, Y)];
    const press = (stone: Charm) => {
      stone.on = true;
      settle();
      stone.on = false;
      settle();
      return [glows(a, true), glows(b, true)];
    };
    expect(press(setA)).toEqual([false, true]);
    expect(press(setB)).toEqual([true, false]);
    expect(press(setA)).toEqual([false, true]);
  });

  test("a skylily opens when light comes, and now and then while it stays", () => {
    put("bloom", 2, 2, X);
    put("skylily", 5, 2);
    for (let i = 0; i < 30; i++) charms.step();
    expect(charms.opened.length).toBe(2);
  });
});

const PICK: Card = { do: "pick", what: null };
const HOME: Card = { do: "home" };
const SOW: Card = { do: "sow" };
const GROW: Card = { do: "grow" };

describe("spirits", () => {
  const teach = (program: Card[], drops = 0) => {
    const spirit = spirits.settle(put("spirit", 10, 10));
    spirits.teach(spirit, program);
    spirit.drops = drops;
    return spirit;
  };
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 20; i++) {
      charms.update(0.05);
      spirits.update(0.05);
    }
  };
  const row = (...stages: number[]) => {
    for (const [i, stage] of stages.entries())
      world.plant(8 + i, 12, i % 2 ? "cabbage" : "carrot", stage);
  };
  const plants = () => [...world.allPlants()];

  test("picks what is ripe and brings it home", () => {
    const spirit = teach([PICK, HOME]);
    row(2, 2, 1, 2);
    run(40);
    expect(Object.fromEntries(spirit.bowl)).toEqual({ carrot: 1, cabbage: 2 });
    expect(plants()).toHaveLength(1);
  });

  test("does as it is told, even if that is not enough", () => {
    const spirit = teach([PICK]);
    row(2, 2, 2);
    run(30);
    // Nobody said where to put it down.
    expect(spirit.holds).not.toBeNull();
    expect(plants()).toHaveLength(2);
  });

  test("picks only what its card shows", () => {
    const spirit = teach([{ do: "pick", what: "cabbage" }, HOME]);
    row(2, 2, 2, 2);
    run(40);
    expect(Object.fromEntries(spirit.bowl)).toEqual({ cabbage: 2 });
  });

  test("if: one thing home, and anything else back in the ground", () => {
    const spirit = teach([PICK, { do: "if", what: "carrot" }, HOME, SOW]);
    row(2, 2, 2);
    run(40);
    expect(Object.fromEntries(spirit.bowl)).toEqual({ carrot: 2 });
    expect(plants().map((p) => [p.crop, p.stage])).toEqual([
      ["cabbage", 0],
      ["cabbage", 0],
    ]);
  });

  test("repeat does the next card that many times", () => {
    const spirit = teach([{ do: "repeat", times: 3 }, GROW, { do: "wait" }], 9);
    row(0, 0, 0, 0);
    run(30);
    expect(spirit.drops).toBe(6);
  });

  test("grows only for as long as it has light to do it with", () => {
    const spirit = teach([GROW], 3);
    row(0, 0, 0);
    run(40);
    expect(spirit.drops).toBe(0);
    expect(plants().reduce((n, p) => n + p.stage, 0)).toBe(3);
  });

  test("waits for light on its stone", () => {
    const spirit = teach([{ do: "wait" }, PICK, HOME]);
    row(2);
    const stone = put("touch", 5, 10, X);
    run(10);
    expect(spirit.bowl.size).toBe(0);
    stone.on = true;
    run(10);
    expect(spirit.bowl.get("carrot")).toBe(1);
  });

  test("one spirit can tell another, by a touchstone", () => {
    teach([PICK, HOME, { do: "flip" }]);
    const far = spirits.settle(put("spirit", 18, 14));
    spirits.teach(far, [{ do: "wait" }, PICK, HOME]);
    const stone = put("touch", 12, 14, X);
    world.plant(9, 9, "carrot", RIPE);
    world.plant(19, 16, "pumpkin", RIPE);
    run(4);
    expect(far.bowl.size).toBe(0);
    // It touches it on and off for as long as it is told to, so only that it began.
    for (let i = 0; i < 200 && !stone.on; i++) run(0.1);
    run(20);
    expect(far.bowl.get("pumpkin")).toBe(1);
  });

  test("a garden that is looked after keeps growing", () => {
    const spirit = teach([PICK, SOW, { do: "repeat", times: 4 }, GROW]);
    world.plant(11, 12, "carrot", RIPE);
    for (let i = 0; i < 100; i++) {
      spirit.drops = 10;
      run(2);
    }
    expect(plants().length).toBeGreaterThan(6);
  });

  test("a spirit that goes gives back what it had", () => {
    const spirit = teach([PICK, HOME]);
    row(2);
    run(20);
    expect(Object.fromEntries(spirits.leave(spirit))).toEqual({ carrot: 1 });
    expect(charms.at(10, 10)).toBeUndefined();
    expect(world.isFree(10, 10)).toBe(true);
  });

  test("one with no cards, or asleep, does nothing and minds nothing", () => {
    teach([]);
    const sleeper = spirits.settle(put("spirit", 4, 4), true);
    sleeper.program = [PICK];
    row(2);
    run(10);
    expect(plants()).toHaveLength(1);
  });
});

describe("the tree", () => {
  test("everything on it can be come to", () => {
    const known = new Set<Bud>(["spirit"]);
    for (let next: Bud | undefined = "sow"; next; ) {
      next = BUDS.find((bud) => isOpen(bud, known));
      if (next) known.add(next);
    }
    expect(known.size).toBe(BUDS.length);
    expect(BUDS.filter((bud) => isOpen(bud, new Set()))).toEqual([]);
  });

  test("only the first is for nothing, and a price is met or it is not", () => {
    expect(BUDS.filter((bud) => !costsOf(bud).length)).toEqual(["spirit"]);
    expect(canPay("if", new Map([["carrot", 9]]))).toBe(false);
    expect(canPay("if", new Map(Object.entries(TREE.if.costs)))).toBe(true);
  });
});
