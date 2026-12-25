// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { BUDS } from "../game/tree";
import { CHARMS, type CharmName, Charms } from "../world/charms";
import { LONGEST, Spirits } from "../world/spirits";
import { World } from "../world/world";
import { TOP } from "./ladder";
import { boardFor, storyOf, traceQuestion } from "./trace";

const seeded = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
};
const RUNGS = Array.from({ length: TOP.trace + 1 }, (_, i) => i);

describe("following it through", () => {
  test("a spirit really does what the story says it will", () => {
    const rng = seeded(11);
    for (const told of ["spirit", "sow", "grow", "repeat", "if"] as const)
      for (const rung of [0, 2, 4]) {
        const { program, steps, boxes } = storyOf(told, rung, rng);
        const world = new World(20);
        for (let i = 0; i < 400; i++) world.tiles[i] = { kind: "land", level: 1 };
        const charms = new Charms(world);
        const spirits = new Spirits(world, charms);
        const home = charms.place("spirit", 10, 10);
        if (!home) throw new Error("no room");
        const spirit = spirits.settle(home);
        for (const [i, { crop, stage }] of steps.entries())
          world.plant(6 + (i % 9), 7 + Math.floor(i / 9), crop, stage);
        spirits.teach(spirit, program);
        spirit.drops = 1000;
        const count = { home: 0, sown: 0, grown: 0 };
        // What is sown and grown again is another story: this one is once round for each.
        const most = told === "repeat" ? steps.reduce((n, s) => n + s.worth, 0) : 1000;
        for (let i = 0; i < 9000 && count.grown < most; i++) {
          spirits.update(0.05);
          for (const { kind } of spirits.deeds) if (kind in count) count[kind as "home"]++;
          spirits.deeds = [];
        }
        const sums = boxes.map((_, i) =>
          steps.reduce((n, s) => n + (s.box === i ? s.worth : 0), 0),
        );
        const got = {
          spirit: [count.home],
          sow: [count.sown * 2],
          grow: [count.grown],
          repeat: [count.grown],
          if: [count.home, count.sown],
        }[told];
        expect([told, rung, ...got]).toEqual([told, rung, ...sums]);
        expect(program.length).toBeLessThanOrEqual(LONGEST);
      }
  });

  test("a board of light always has some flowers lit, and mostly not all", () => {
    const rng = seeded(5);
    let all = 0;
    let boards = 0;
    for (const name of CHARMS)
      for (const rung of RUNGS) {
        if (name === "spirit") continue;
        const board = boardFor(name as Exclude<CharmName, "spirit">, rung, rng);
        const flowers = board.charms.filter((c) => c.name === "skylily");
        expect([name, rung, board.matters]).toEqual([name, rung, true]);
        expect(board.lit).toBeGreaterThan(0);
        expect(board.charms.some((c) => c.name === name)).toBe(true);
        boards++;
        if (board.lit === flowers.length) all++;
      }
    expect(all / boards).toBeLessThan(0.2);
  });

  test("everything asks something with an answer, and help never says all of it", () => {
    const rng = seeded(7);
    for (const bud of BUDS)
      for (const rung of RUNGS) {
        const question = traceQuestion(bud, rung, rng, (sprite) => `[${sprite}]`);
        for (const answer of question.answers) expect(answer).toBeGreaterThanOrEqual(0);
        const drawn = question.draw({ solved: 0, typed: "", tries: 99 });
        expect(drawn).not.toMatch(/NaN|undefined/);
        if (bud === "sow")
          expect(drawn.match(/r="4"/g)?.length ?? 0).toBeLessThan(question.answers[0] ?? 0);
      }
  });
});
