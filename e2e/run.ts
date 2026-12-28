// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Plays the built game in a real browser: `bun run build && bun run e2e`.
 * Screenshots go to `e2e/shots/`, which is not committed.
 */

import { availableParallelism } from "node:os";
import { join } from "node:path";
import { type Browser, type Page, chromium } from "playwright";
import { preview } from "vite";
import type { Atlas } from "../src/engine/atlas";
import type { Game } from "../src/game/game";
import type { Panels } from "../src/ui/panel";
import type { Point } from "../src/world/iso";
import type { Walker } from "../src/world/walker";
import type { World } from "../src/world/world";

declare global {
  interface Window {
    __mathemagicum: {
      world: World;
      mage: Walker;
      game: Game;
      panels: Panels;
      atlas: Atlas;
      toScreen(x: number, y: number): Point;
      settled(): boolean;
    };
  }
}

const SHOTS = join(import.meta.dir, "shots");
const where = (page: Page) =>
  page.evaluate(() => {
    const { x, y, z } = window.__mathemagicum.mage;
    return { x, y, z };
  });

/** Until the spot is mid-screen: a tap is aimed through the camera, so it must have stopped. */
async function cameraArrives(page: Page, spot: readonly [number, number]): Promise<void> {
  await page.waitForFunction(([x, y]) => {
    const { game, settled, toScreen } = window.__mathemagicum;
    const at = toScreen(x, y);
    // Indoors the camera looks a little above her.
    const off = game.indoors ? 0 : at.y - innerHeight / 2;
    return settled() && Math.hypot(at.x - innerWidth / 2, off) < 3;
  }, spot);
}

/** Touch a spot on the ground. */
async function touch(page: Page, x: number, y: number): Promise<void> {
  const at = await page.evaluate(([x, y]) => window.__mathemagicum.toScreen(x, y), [x, y] as const);
  const view = page.viewportSize();
  if (!view || at.x < 0 || at.y < 0 || at.x >= view.width || at.y >= view.height)
    throw new Error(`${x},${y} is off the screen, so nobody could tap it`);
  await page.mouse.click(at.x, at.y);
}

/** Touch a spot and wait to have walked there. */
async function tap(page: Page, x: number, y: number): Promise<void> {
  await touch(page, x, y);
  await page.waitForFunction(() => window.__mathemagicum.mage.travelling);
  await page.waitForFunction(() => !window.__mathemagicum.mage.travelling);
}

const tool = (page: Page, name: string) => page.click(`[data-tool="${name}"]`);

/** Work through every box of the question on the parchment, on its own keypad. */
async function answer(page: Page, shot?: string): Promise<void> {
  await page.waitForFunction(() => window.__mathemagicum.panels.asking);
  // One question can follow straight on from another, so it is this one that must be gone.
  const asked = await page.evaluateHandle(() => window.__mathemagicum.panels.asking);
  const answers = await page.evaluate(() => window.__mathemagicum.panels.asking?.answers ?? []);
  if (shot) await page.screenshot({ path: join(SHOTS, `${shot}.png`) });
  for (const value of answers) {
    for (const digit of String(value)) await page.click(`[data-key="${digit}"]`);
    await page.click('[data-key="Enter"]');
  }
  await page.waitForFunction((asked) => window.__mathemagicum.panels.asking !== asked, asked);
}

/** Tap the front of the cottage, and wait to be standing inside. */
async function goIn(page: Page): Promise<void> {
  const step = await page.evaluate(() => window.__mathemagicum.toScreen(24.5, 27.6));
  await page.mouse.click(step.x, step.y - 30);
  await page.waitForFunction(() => window.__mathemagicum.game.indoors);
  const { x, y } = await where(page);
  await cameraArrives(page, [x, y]);
  // For the light to come back up.
  await page.waitForTimeout(700);
}

/** Wait to be standing in a building, with the light back up. */
async function inside(page: Page, name: string): Promise<void> {
  await page.waitForFunction(() => window.__mathemagicum.game.indoors);
  const into = await page.evaluate(() => window.__mathemagicum.game.building.name);
  if (!into.startsWith(name)) throw new Error(`in the ${into}, not the ${name}`);
  await page.waitForTimeout(700);
}

/** Out by the mat. */
async function leave(page: Page): Promise<void> {
  await touch(page, 9.5, 11.4);
  await page.waitForFunction(() => !window.__mathemagicum.game.indoors);
}

function same(what: string, got: unknown, wanted: unknown): void {
  if (JSON.stringify(got) !== JSON.stringify(wanted))
    throw new Error(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`);
}

function near(what: string, at: Point, x: number, y: number): void {
  if (Math.hypot(at.x - x, at.y - y) > 0.2)
    throw new Error(`${what}: at ${at.x.toFixed(2)},${at.y.toFixed(2)}, not ${x},${y}`);
}

interface Scenario {
  /** Each begins beside what it is about, so that they are short and can run together. */
  from: readonly [number, number];
  phone?: boolean;
  /** Which sample sum is picked at the start: 0, 1 or 2. */
  band?: number;
  /** Begin with every spell taught. */
  learned?: boolean;
  /** What is done at the dresser, before the game. */
  dress?(page: Page): Promise<void>;
  play(page: Page): Promise<void>;
}

const scenarios: Record<string, Scenario> = {
  "up the stairs": {
    from: [18.5, 24.5],
    async play(page) {
      await tap(page, 18.5, 20.5);
      const at = await where(page);
      near("top of the stairs", at, 18.5, 20.5);
      if (at.z !== 2) throw new Error(`the top of the stairs is at level ${at.z}`);
    },
  },
  "up to the tower, where Anton gives the portal spell": {
    from: [44.5, 38.5],
    async play(page) {
      const at = await page.evaluate(() => {
        const anton = window.__mathemagicum.game.people.find((p) => p.id === "anton");
        return [anton?.walker.x ?? 0, anton?.walker.y ?? 0] as const;
      });
      await touch(page, ...at);
      await page.waitForSelector(".sheet");
      // He strolls, and may be met on the top stair.
      if ((await where(page)).z < 1.5) throw new Error("he was met without the climb");
      const knows = await page.evaluate(() => window.__mathemagicum.game.learned.has("portal"));
      same("the portal spell", knows, true);
      await page.click(".close");
      // And something to do with it at once.
      const quest = () =>
        page.evaluate(() => window.__mathemagicum.game.people.find((p) => p.id === "anton")?.quest);
      await page.waitForFunction(() => document.querySelectorAll(".sheet footer i").length === 1);
      await page.screenshot({ path: join(SHOTS, "quest-anton.png") });
      await page.click(".next");
      same("what he hopes for", await quest(), "open");
      // And in at his door.
      const wall = await page.evaluate(() => window.__mathemagicum.toScreen(43.9, 34.1));
      await page.mouse.click(wall.x, wall.y - 40);
      await inside(page, "tower");
      await leave(page);
      // The hilltop is on her map, though she has never walked there.
      await tool(page, "portal");
      await page.click('.pick[data-id="hilltop"]');
      await answer(page, "spell-portal");
      await page.waitForSelector(".note");
      same("what he hoped for", await quest(), "done");
    },
  },
  "somebody else entirely, in every pose": {
    from: [24.5, 30.5],
    async dress(page) {
      await page.click('[data-key="skin"][data-i="5"]');
      await page.click('[data-tab="1"]');
      await page.click('[data-key="style"][data-i="4"]');
      await page.click('[data-tab="2"]');
      await page.click('[data-key="hat"][data-i="1"]');
      await page.click('[data-tab="3"]');
      await page.click('[data-key="color"][data-i="3"]');
      await page.click('[data-key="wears"][data-i="1"]');
      await page.waitForFunction(() => document.querySelectorAll(".looks img").length === 3);
      await page.screenshot({ path: join(SHOTS, "dresser.png") });
    },
    async play(page) {
      // Fifty pictures, drawn on a processor that five other browsers are using too.
      const all = () => window.__mathemagicum.atlas.extras.length === 50;
      await page.waitForFunction(all, undefined, { timeout: 40_000 });
      await tap(page, 26.5, 31.5);
      // Five ways round are drawn, and the other three are found in the mirror.
      const ways = await page.evaluate(() => {
        const { atlas } = window.__mathemagicum;
        const below = atlas.color[0]?.height;
        return [0, 1, 2, 3, 4, 5, 6, 7].filter((f) => atlas.get(`mage.${f}.sit`).v === below)
          .length;
      });
      same("ways round in the new clothes", ways, 8);
    },
  },
  "a fuss made of the cat": {
    from: [24.5, 30.5],
    async play(page) {
      const at = await page.evaluate(() => {
        const { game, toScreen } = window.__mathemagicum;
        const cat = game.animals.find((a) => a.kind === "cat.ginger");
        if (!cat) throw new Error("there is no cat");
        cat.walker.stop();
        cat.rest = 60;
        const spot = toScreen(cat.walker.x, cat.walker.y);
        return { x: spot.x, y: spot.y - 12 };
      });
      await page.mouse.click(at.x, at.y);
      await page.waitForFunction(() => {
        const { game, mage } = window.__mathemagicum;
        const cat = game.animals.find((a) => a.kind === "cat.ginger");
        return (
          cat && cat.petted > 0 && Math.hypot(cat.walker.x - mage.x, cat.walker.y - mage.y) < 2
        );
      });
    },
  },
  "up to a neighbour's door": {
    from: [47.5, 41.5],
    async play(page) {
      const wall = await page.evaluate(() => window.__mathemagicum.toScreen(49.5, 39.1));
      await page.mouse.click(wall.x, wall.y - 50);
      await inside(page, "house.");
      // It is not hers to build on.
      await tool(page, "plus");
      const held = await page.evaluate(() => window.__mathemagicum.game.tool);
      same("a spell in somebody else's house", held, null);
      await leave(page);
      near("on the doorstep", await where(page), 49.5, 39.9);
    },
  },
  "in at a door that faces the other way, by the keys, and out of it again": {
    from: [31.5, 37.5],
    async play(page) {
      const door = await page.evaluate(() => {
        const { game } = window.__mathemagicum;
        return [game.mage.x, game.mage.y];
      });
      same("beside the house", door, [31.5, 37.5]);
      await page.keyboard.down("ArrowUp");
      await page.keyboard.down("ArrowLeft");
      await page.waitForFunction(() => window.__mathemagicum.game.indoors);
      await page.keyboard.up("ArrowUp");
      await page.keyboard.up("ArrowLeft");
      await inside(page, "house.2");
      await leave(page);
      const at = await where(page);
      if (at.x < 30 || Math.abs(at.y - 37) > 1) throw new Error(`came out at ${at.x},${at.y}`);
    },
  },
  "into the observatory, and a bear among the stars": {
    from: [103.5, 32.5],
    learned: true,
    band: 1,
    async play(page) {
      const wall = await page.evaluate(() => window.__mathemagicum.toScreen(102.5, 27.5));
      await page.mouse.click(wall.x, wall.y - 50);
      await inside(page, "observatory");
      await page.screenshot({ path: join(SHOTS, "observatory.png") });
      // No stars at nine in the morning, only a hint of what would bring them out.
      await touch(page, 9.5, 8.5);
      await page.waitForFunction(() => {
        const signs: { sprite: string }[] = Reflect.get(window.__mathemagicum.game, "effects");
        return signs.some(({ sprite }) => sprite === "rune.clock");
      });
      await page.waitForTimeout(300);
      same("telescopes by day", await page.locator(".telescope").count(), 0);
      await page.screenshot({ path: join(SHOTS, "telescope-by-day.png") });
      await page.evaluate(() => Object.assign(window.__mathemagicum.game, { hour: 22 }));
      await touch(page, 9.5, 8.5);
      // It is looking at the Great Bear. A drag that starts and ends on it is not a touch.
      const lens = await page.locator(".telescope canvas").boundingBox();
      if (!lens) throw new Error("no telescope");
      const [x, y] = [lens.x + lens.width / 2, lens.y + lens.height / 2];
      const joined = () => page.evaluate(() => [...window.__mathemagicum.game.joined].join());
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 10, y + 30, { steps: 3 });
      await page.mouse.move(x, y, { steps: 3 });
      await page.mouse.up();
      same("found by dragging", await joined(), "");
      await page.mouse.click(x, y - 0.03 * lens.height);
      same("found by touching", await joined(), "Great Bear");
      await page.waitForTimeout(3500);
      await page.screenshot({ path: join(SHOTS, "telescope.png") });
      await page.click(".close");
      same("sheets left open", await page.locator(".sheet").count(), 0);
      same("still inside", await page.evaluate(() => window.__mathemagicum.game.indoors), true);
    },
  },
  "over the second bridge to the stones": {
    from: [52.5, 23.5],
    async play(page) {
      await page.evaluate(() => window.__mathemagicum.mage.sendTo({ x: 57.5, y: 12.5 }));
      await page.waitForFunction(() => !window.__mathemagicum.mage.travelling);
      const at = await where(page);
      near("among the stones", at, 57.5, 12.5);
      same("up on the hill", at.z, 2);
    },
  },
  "through the gate into the city, to Emil under the clock": {
    from: [104.5, 75.5],
    async play(page) {
      await page.evaluate(() => window.__mathemagicum.mage.sendTo({ x: 104.5, y: 87.5 }));
      await page.waitForFunction(() => !window.__mathemagicum.mage.travelling);
      near("inside the wall", await where(page), 104.5, 87.5);
      await cameraArrives(page, [104.5, 87.5]);
      const emil = await page.evaluate(() => {
        const at = window.__mathemagicum.game.people.find((p) => p.id === "emil")?.walker;
        return [at?.x ?? 0, at?.y ?? 0] as const;
      });
      await touch(page, ...emil);
      await page.waitForSelector(".sheet");
      await page.click(".close");
      await page.waitForFunction(() => document.querySelectorAll(".sheet footer i").length === 1);
      await page.screenshot({ path: join(SHOTS, "quest-emil.png") });
      await page.click(".next");
      // It is nine in the morning, and he would like to see the night.
      await tool(page, "clock");
      await page.click('.pick[data-id="11"]');
      await answer(page);
      await page.waitForSelector(".note");
      const emilNow = await page.evaluate(() => {
        const { game } = window.__mathemagicum;
        return [game.people.find((p) => p.id === "emil")?.quest, game.hour >= 20];
      });
      same("his wish, and the night", emilNow, ["done", true]);
    },
  },
  "up the last stairs, where Nora shows the whole island": {
    from: [103.5, 37.5],
    band: 1,
    async play(page) {
      await tap(page, 103.5, 32.5);
      same("at the top", (await where(page)).z, 6);
      const reached = () => page.evaluate(() => window.__mathemagicum.game.reached.size);
      const before = await reached();
      const nora = await page.evaluate(() => {
        const at = window.__mathemagicum.game.people.find((p) => p.id === "nora")?.walker;
        return [at?.x ?? 0, at?.y ?? 0] as const;
      });
      await touch(page, ...nora);
      await page.waitForSelector(".sheet");
      await page.screenshot({ path: join(SHOTS, "nora.png") });
      if ((await reached()) < before + 8) throw new Error("not every place was shown");
      // Nobody has taught the spell yet, so choosing a place says who has it.
      await page.click('[data-id="port"]');
      await page.waitForSelector('.sheet [data-id="anton"]');
      await page.click(".close");
    },
  },
  "over the bridge": {
    from: [39.5, 22.5],
    async play(page) {
      await tap(page, 39.5, 17.5);
      near("far side of the bridge", await where(page), 39.5, 17.5);
    },
  },
  "into the garden by its gate": {
    from: [30.5, 32.5],
    async play(page) {
      await tap(page, 30.5, 28.5);
      near("garden", await where(page), 30.5, 28.5);
    },
  },
  "the keys go the way they point": {
    from: [24.5, 30.5],
    phone: true,
    async play(page) {
      const from = await where(page);
      await page.keyboard.down("ArrowRight");
      await page.waitForFunction((x) => window.__mathemagicum.mage.x > x + 0.3, from.x);
      await page.keyboard.up("ArrowRight");
      if (!((await where(page)).y < from.y)) throw new Error("right did not go right");
    },
  },
  "behind the cottage": {
    from: [26.5, 24.5],
    phone: true,
    async play(page) {
      // A tap there would land on the roof, which is a way in.
      await page.evaluate(() => window.__mathemagicum.mage.sendTo({ x: 24.5, y: 24.5 }));
      await page.waitForFunction(() => !window.__mathemagicum.mage.travelling);
      near("behind the cottage", await where(page), 24.5, 24.5);
    },
  },
  "plant, grow, pick": {
    from: [28.5, 32.5],
    band: 1,
    async play(page) {
      const plant = () => page.evaluate(() => window.__mathemagicum.world.plantAt(28, 33) ?? null);
      await tool(page, "pumpkin");
      await touch(page, 28.5, 33.5);
      await page.waitForFunction(() => window.__mathemagicum.world.plantAt(28, 33));
      await tool(page, "pumpkin");
      for (const stage of [1, 2]) {
        await tool(page, "plus");
        await touch(page, 28.5, 33.5);
        await answer(page, "spell-plus");
        same("growing", await plant(), { crop: "pumpkin", stage });
      }
      // Even with a hen sitting on it.
      await page.evaluate(() => {
        const hen = window.__mathemagicum.game.animals.find((a) => a.kind === "hen.brown");
        hen?.walker.appear({ x: 28.5, y: 33.5 });
      });
      await touch(page, 28.5, 33.5);
      await page.waitForFunction(() => window.__mathemagicum.game.basket.get("pumpkin") === 1);
      await page.waitForFunction(() => {
        const text = (query: string) =>
          [...document.querySelectorAll(query)].map((e) => e.textContent).join();
        return (
          text(".basket h2") === "Crops,Household Items,Machines" &&
          text(".basket [data-item]") === "0,0,1,,,"
        );
      });
      same("after picking", await plant(), null);
    },
  },
  "in at the door, build the house out, and leave by the mat": {
    from: [24.5, 30.5],
    learned: true,
    band: 1,
    async play(page) {
      const floor = () => page.evaluate(() => window.__mathemagicum.game.room.floor.size);
      await goIn(page);
      await page.screenshot({ path: join(SHOTS, "house.png") });
      const before = await floor();
      await tool(page, "plus");
      await touch(page, 12.5, 9.5);
      await answer(page, "spell-bricks");
      same("one square", (await floor()) - before, 1);
      await tool(page, "times");
      await page.click('[data-id="plus"]');
      await touch(page, 12.5, 7.5);
      await page.waitForTimeout(150);
      await touch(page, 13.5, 8.5);
      await answer(page);
      await answer(page);
      same("and two rows of two", (await floor()) - before, 5);
      await tap(page, 13.5, 8.5);
      await page.screenshot({ path: join(SHOTS, "house-bigger.png") });
      await tool(page, "minus");
      await touch(page, 12.5, 9.5);
      await answer(page);
      same("and one taken up", (await floor()) - before, 4);
      await touch(page, 9.5, 11.4);
      await page.waitForFunction(() => !window.__mathemagicum.game.indoors);
      near("on the doorstep", await where(page), 24.5, 28.9);
      await page.waitForTimeout(700);
      await page.screenshot({ path: join(SHOTS, "doorstep.png") });
      // And in again by the keys, walking up against the door.
      await page.keyboard.down("ArrowUp");
      await page.keyboard.down("ArrowRight");
      await page.waitForFunction(() => window.__mathemagicum.game.indoors);
      await page.keyboard.up("ArrowUp");
      await page.keyboard.up("ArrowRight");
      same("the house as it was left", (await floor()) - before, 4);
      await page.waitForTimeout(700);
    },
  },
  "unpack, sit, turn and take furniture": {
    from: [24.5, 30.5],
    phone: true,
    async play(page) {
      await goIn(page);
      const has = (name: string) =>
        page.evaluate(
          (name) => window.__mathemagicum.game.room.pieces.filter((p) => p.name === name)[0],
          name,
        );
      const handle = async (x: number, y: number, what: string) => {
        await touch(page, x, y);
        await page.waitForSelector(".sheet");
        if (what === "turn") await page.screenshot({ path: join(SHOTS, "furniture.png") });
        await page.click(`[data-id="${what}"]`);
      };
      await page.click('[data-item="plant"]');
      await touch(page, 7.5, 10.5);
      await page.waitForFunction(() =>
        window.__mathemagicum.game.room.pieces.some((p) => p.name === "plant"),
      );
      const plant = await has("plant");
      same("the plant", [plant?.col, plant?.row], [7, 10]);
      same("left to unpack", await page.locator("button[data-item]").count(), 2);
      await handle(11.5, 9.5, "take");
      same("the table", await has("table"), undefined);
      await handle(10.4, 9.4, "turn");
      same("the chair", (await has("chair"))?.turn, 2);
      await handle(7.6, 8.4, "use");
      await page.evaluate(() => Object.assign(window.__mathemagicum.game, { hour: 22 }));
      await page.waitForTimeout(2300);
      await page.screenshot({ path: join(SHOTS, "in-bed.png") });
      // The first tap only gets her up.
      await touch(page, 9.5, 9.5);
      same("walking", await page.evaluate(() => window.__mathemagicum.mage.travelling), false);
      await tap(page, 9.5, 9.5);
    },
  },
  "into the shop, sell to Vera, and count out the coins for a chair": {
    from: [24.5, 38.5],
    phone: true,
    band: 1,
    async play(page) {
      await page.evaluate(() => window.__mathemagicum.game.carry("carrot", 6));
      const front = await page.evaluate(() => window.__mathemagicum.toScreen(23.5, 38.5));
      await page.mouse.click(front.x - 40, front.y - 60);
      await inside(page, "shop");
      await page.screenshot({ path: join(SHOTS, "shop-inside.png") });
      await touch(page, 9.5, 7.3);
      await page.waitForSelector(".shop");
      await page.click(".close");
      // Something she has on show will do as well as she does.
      await touch(page, 6.5, 9.5);
      await page.waitForSelector(".shop");
      await page.click('[data-buy="chair"]');
      same("a chair with no money", await page.locator(".shop").count(), 1);
      await page.click('[data-sell="carrot"]');
      await page.click('[data-id="5"]');
      await answer(page, "shop-sell");
      await page.waitForSelector(".shop");
      await page.screenshot({ path: join(SHOTS, "shop.png") });
      await page.click('[data-buy="chair"]');
      await page.click('[data-coin="5"]');
      await page.click(".check");
      await page.waitForFunction(
        () => document.querySelector(".pay .sum")?.textContent === "5 < 6",
      );
      await page.screenshot({ path: join(SHOTS, "shop-pay.png") });
      await page.click('[data-coin="1"]');
      await page.click(".check");
      await page.waitForSelector(".shop");
      await page.click(".close");
      const after = await page.evaluate(() => {
        const { purse, basket } = window.__mathemagicum.game;
        return [purse, basket.get("carrot"), basket.get("chair")];
      });
      same("coins, carrots and chairs", after, [9, 1, 1]);
    },
  },
  "take away, but not by closing the parchment": {
    from: [25.5, 84.5],
    band: 2,
    async play(page) {
      const there = () => page.evaluate(() => !!window.__mathemagicum.world.clearableAt(26, 82));
      await tool(page, "minus");
      await touch(page, 26.5, 82.5);
      await page.click('[data-key="1"]');
      await page.click('[data-key="Enter"]');
      await page.screenshot({ path: join(SHOTS, "spell-minus-hint.png") });
      await page.click(".close");
      same("bramble after closing", await there(), true);
      await touch(page, 26.5, 82.5);
      await answer(page);
      same("bramble after the spell", await there(), false);
    },
  },
  "the great tree asks, and then gives": {
    from: [25.5, 83.5],
    async play(page) {
      const talk = async () => {
        await touch(page, 24.7, 80.7);
        await page.waitForSelector(".sheet");
      };
      const knows = () => page.evaluate(() => window.__mathemagicum.game.learned.has("times"));
      await talk();
      await page.screenshot({ path: join(SHOTS, "errand-tree.png") });
      await page.click(".close");
      same("before the work", await knows(), false);
      await page.evaluate(() => {
        const { world } = window.__mathemagicum;
        for (const p of world.props.filter((p) => p.sprite === "bramble"))
          world.clear(Math.floor(p.x), Math.floor(p.y));
      });
      await talk();
      same("after the work", await knows(), true);
      for (let i = 0; i < 2; i++) await page.click(".next");
      await page.screenshot({ path: join(SHOTS, "lesson-times.png") });
    },
  },
  "multiply a planting": {
    from: [49.5, 45.5],
    learned: true,
    async play(page) {
      const count = () => page.evaluate(() => [...window.__mathemagicum.world.allPlants()].length);
      const before = await count();
      await tool(page, "times");
      await page.click('[data-id="cabbage"]');
      const free = await page.evaluate(() => {
        const { world } = window.__mathemagicum;
        for (let y = 43; y < 49; y++)
          for (let x = 46; x < 53; x++) {
            const all = [0, 1, 2, 3, 4, 5].every((i) =>
              world.canPlant(x + (i % 3), y + Math.floor(i / 3)),
            );
            if (all) return [x, y] as const;
          }
        return null;
      });
      if (!free) throw new Error("nowhere to plant two rows of three");
      await touch(page, free[0] + 0.5, free[1] + 0.5);
      await page.waitForTimeout(150);
      await touch(page, free[0] + 2.5, free[1] + 1.5);
      await answer(page, "spell-times");
      same("planted", (await count()) - before, 6);
    },
  },
  "share out a ripe patch": {
    from: [26.5, 33.5],
    learned: true,
    band: 1,
    async play(page) {
      await page.evaluate(() => {
        const { world } = window.__mathemagicum;
        for (const x of [24, 25, 26, 27]) for (const y of [34, 35]) world.plant(x, y, "carrot", 2);
      });
      await tool(page, "share");
      await touch(page, 26.5, 34.5);
      await answer(page, "spell-share");
      await page.waitForFunction(() => (window.__mathemagicum.game.basket.get("carrot") ?? 0) >= 5);
    },
  },
  "measure the way to the hilltop": {
    from: [24.5, 30.5],
    learned: true,
    phone: true,
    band: 1,
    async play(page) {
      await tool(page, "portal");
      await page.screenshot({ path: join(SHOTS, "map.png") });
      await page.click('[data-id="hilltop"]');
      await answer(page, "spell-portal");
      // It opens beside her, and she is still on this side of it.
      await page.waitForFunction(() => (window.__mathemagicum.game.portal?.size ?? 0) >= 1);
      near("before the portal", await where(page), 24.5, 30.5);
      await page.screenshot({ path: join(SHOTS, "portal.png") });
      await page.waitForFunction(() => window.__mathemagicum.mage.z === 3);
      near("through the portal", await where(page), 14.5, 13.5);
      await page.waitForFunction(() => !window.__mathemagicum.game.portal);
      await page.waitForFunction(() => window.__mathemagicum.settled());
      // And on, by whoever wants less movement.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await tool(page, "portal");
      // A finger on the middle of a dot gets that one, however close the next is.
      const got = await page.evaluate(() =>
        [...document.querySelectorAll<SVGElement>(".pick")].map((pick) => {
          const { left, top, width, height } = (
            pick.querySelector("circle") as SVGElement
          ).getBoundingClientRect();
          const hit = document.elementFromPoint(left + width / 2, top + height / 2);
          return [pick.dataset.id, hit?.closest<SVGElement>(".pick")?.dataset.id];
        }),
      );
      same("dots on the map", got.length, 10);
      for (const [wanted, hit] of got) same("the dot touched", hit, wanted);
      await page.click('[data-id="orchard"]');
      await answer(page, "spell-portal");
      await page.waitForFunction(() => window.__mathemagicum.mage.x > 30);
      await page.waitForFunction(() => !window.__mathemagicum.game.portal);
      near("in the orchard", await where(page), 36.5, 14.5);
    },
  },
  "turn the clock to night": {
    from: [24.5, 30.5],
    learned: true,
    async play(page) {
      await tool(page, "clock");
      await page.click('[data-id="11"]');
      // Eleven hours on from nine is eight in the evening.
      await answer(page, "spell-clock");
      await page.waitForFunction(() => window.__mathemagicum.game.hour > 19.9);
      await page.evaluate(() => Object.assign(window.__mathemagicum.game, { hour: 22 }));
      await page.waitForTimeout(300);
    },
  },
  "an unknown rune says who has it, and Tomo has carrots to share": {
    from: [57.5, 107.5],
    phone: true,
    async play(page) {
      await tool(page, "clock");
      await page.screenshot({ path: join(SHOTS, "who-has-it.png") });
      await page.click(".close");
      const talk = async () => {
        const at = await page.evaluate(() => {
          const tomo = window.__mathemagicum.game.people.find((p) => p.id === "tomo");
          return [tomo?.walker.x ?? 0, tomo?.walker.y ?? 0] as const;
        });
        await touch(page, ...at);
        await page.waitForSelector(".sheet");
      };
      await talk();
      const tomo = () =>
        page.evaluate(() => {
          const { game } = window.__mathemagicum;
          return [
            game.learned.has("share"),
            game.people.find((p) => p.id === "tomo")?.quest,
            (game.basket.get("carrot") ?? 0) >= 4,
          ];
        });
      await page.click(".close");
      await page.waitForFunction(() => document.querySelectorAll(".sheet footer i").length === 1);
      await page.screenshot({ path: join(SHOTS, "quest-tomo.png") });
      await page.click(".next");
      same("given for nothing", await tomo(), [true, "open", false]);
      await page.screenshot({ path: join(SHOTS, "carrots-tomo.png") });
      await tool(page, "share");
      await touch(page, 56.5, 104.5);
      await answer(page);
      await page.waitForSelector(".note");
      await page.screenshot({ path: join(SHOTS, "thanks-tomo.png") });
      same("shared out", await tomo(), [true, "done", true]);
    },
  },
  "a spirit woken, set to work, and its bowl emptied": {
    from: [18.5, 34.5],
    async play(page) {
      await touch(page, 15.5, 33.5);
      await answer(page);
      await page.waitForSelector('[aria-label="Lesson"]');
      for (let i = 0; i < 4; i++) await page.click(".next");
      // It has its first two cards already.
      same("cards", await page.locator(".row button").count(), 2);
      await page.screenshot({ path: join(SHOTS, "spirit.png") });
      await page.click(".close");
      await page.waitForFunction(
        () => (window.__mathemagicum.game.glade.spirits.all[0]?.bowl.get("carrot") ?? 0) >= 2,
        undefined,
        { timeout: 40_000 },
      );
      await touch(page, 15.5, 33.5);
      await page.click('[data-ask="bowl"]');
      await page.click(".close");
      const carrots = await page.evaluate(() => window.__mathemagicum.game.basket.get("carrot"));
      if (!carrots || carrots < 2) throw new Error(`${carrots} carrots in the basket`);

      // The tree: too dear, and then not.
      await page.evaluate(() => window.__mathemagicum.game.basket.clear());
      await page.click("[data-tree]");
      await page.click('.branch[data-id="sow"]');
      same("still at the tree", await page.locator(".tree").count(), 1);
      await page.click(".close");
      await page.evaluate(() => window.__mathemagicum.game.carry("carrot", 4));
      await page.click("[data-tree]");
      await page.screenshot({ path: join(SHOTS, "tree.png") });
      await page.click('.branch[data-id="sow"]');
      await answer(page, "trace");
      await page.waitForSelector('.branch.known[data-id="sow"]');
      await page.click(".close");
      const left = await page.evaluate(() => window.__mathemagicum.game.basket.get("carrot"));
      same("carrots left", left, 0);
    },
  },
  "a touchstone, a moonbud and a skylily, and a spirit that waits for them": {
    from: [42.5, 42.5],
    async play(page) {
      await page.evaluate(() => window.__mathemagicum.game.learnTree());
      const put = async (name: string, ...at: readonly [number, number][]) => {
        await page.click(`[data-item="${name}"]`);
        for (const [x, y] of at) await touch(page, x, y);
        await page.click(`[data-item="${name}"]`);
      };
      // They face +x when they are first put down.
      await put("touch", [40.5, 41.5]);
      await put("moonbud", [42.5, 41.5]);
      await put("spirit", [45.5, 41.5]);
      const lit = () =>
        page.waitForFunction(
          () => window.__mathemagicum.game.glade.charms.at(45, 41)?.lit.size === 1,
        );
      await lit();

      // Teach it: wait, and then touch the stone, which puts its own light out.
      await touch(page, 45.5, 41.5);
      await page.click('.tray [data-card="wait"]');
      await page.click('.tray [data-card="repeat"]');
      await page.click('.ways [aria-label="Repeat 3"]');
      await page.click('.ways [data-tool="out"]');
      await page.click('.tray [data-card="flip"]');
      const program = () =>
        page.evaluate(() =>
          window.__mathemagicum.game.glade.spirits.all.at(-1)?.program.map((c) => c.do),
        );
      same("its cards", await program(), ["wait", "flip"]);
      await page.click(".close");
      await page.waitForFunction(() => {
        const { charms } = window.__mathemagicum.game.glade;
        return charms.at(40, 41)?.on && charms.at(45, 41)?.lit.size === 0;
      });
      // Touched again by hand, there is light again.
      await touch(page, 40.5, 41.5);
      await page.click('[data-id="touch"]');
      await lit();
    },
  },
  "every spell from the options, and what the game is": {
    from: [24.5, 30.5],
    async play(page) {
      const unknown = () => page.locator("nav .unknown").count();
      same("spells still to learn", await unknown(), 4);
      await page.click(".gear");
      await page.screenshot({ path: join(SHOTS, "options.png") });
      await page.click('[data-id="about"]');
      await page.waitForSelector(".options a");
      await page.screenshot({ path: join(SHOTS, "about.png") });
      await page.click(".back");
      await page.click('[data-id="debug"]');
      await page.click('[data-id="spells"]');
      await page.waitForSelector('[data-id="spells"]:disabled');
      await page.click('[data-id="places"]');
      await page.waitForSelector('[data-id="places"]:disabled');
      await page.screenshot({ path: join(SHOTS, "debug.png") });
      await page.click(".close");
      same("sheets left open", await page.locator(".sheet").count(), 0);
      same("spells still to learn", await unknown(), 0);
      // And one nobody taught can be cast.
      await tool(page, "clock");
      await page.click('.pick[data-id="3"]');
      await answer(page);
      // And to somewhere she has never been.
      await tool(page, "portal");
      await page.click('.pick[data-id="hilltop"]');
      await answer(page, "spell-portal");
      await page.waitForFunction(() => window.__mathemagicum.mage.z === 3);
    },
  },
  "harder sums, and in Croatian and German": {
    from: [24.5, 30.5],
    async play(page) {
      const title = () => page.locator(".options h1").textContent();
      const crops = () => page.locator(".basket h2").first().textContent();
      await page.click(".gear");
      await page.click('[data-id="sums"]');
      await page.click('[data-id="2"]');
      same("the sums", await page.locator('[data-id="sums"] b').textContent(), "347 + 265");
      await page.click('[data-id="hr"]');
      same("in Croatian", [await title(), await crops()], ["Postavke", "Plodovi"]);
      await page.screenshot({ path: join(SHOTS, "options-hr.png") });
      await page.click('[data-id="de"]');
      same("in German", [await title(), await crops()], ["Einstellungen", "Ernte"]);
      await page.screenshot({ path: join(SHOTS, "options-de.png") });
      await page.click(".close");
      // It is still German the next time.
      await page.reload();
      await page.waitForSelector(".dresser .doll img");
      same("after a reload", await page.locator(".tabs small").first().textContent(), "Gesicht");
    },
  },
  "Bruno comes over, on a phone on its side": {
    from: [24.5, 30.5],
    phone: true,
    async play(page) {
      // Three groups in the corner, and still clear of the options on the narrowest phone.
      await page.setViewportSize({ width: 360, height: 740 });
      await page.waitForFunction(() => {
        const [basket, gear] = [".basket", ".gear"].map((q) =>
          document.querySelector(q)?.getBoundingClientRect(),
        );
        if (!basket || !gear) return false;
        return basket.width > 0 && basket.right < gear.left;
      });
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForFunction(() => {
        const { game, mage } = window.__mathemagicum;
        const bruno = game.people.find((p) => p.id === "bruno")?.walker;
        return bruno && Math.hypot(bruno.x - mage.x, bruno.y - mage.y) < 2;
      });
      await tool(page, "plus");
      await page.evaluate(() => window.__mathemagicum.world.plant(24, 29, "cabbage", 0));
      await touch(page, 24.5, 29.5);
      await answer(page, "sideways");
    },
  },
};

const server = await preview({ preview: { port: 4180, host: "127.0.0.1" }, logLevel: "error" });
const url = server.resolvedUrls?.local[0] ?? "http://127.0.0.1:4180/";
/** `bun run e2e tomo bruno` plays only the scenarios with those words in their names. */
const words = process.argv.slice(2).map((word) => word.toLowerCase());
const waiting = Object.entries(scenarios).filter(
  ([name]) => !words.length || words.some((word) => name.toLowerCase().includes(word)),
);
const results: boolean[] = [];

const run = async (
  browser: Browser,
  [name, { from, phone, band = 0, learned, dress, play }]: [string, Scenario],
) => {
  const page = await browser.newPage(
    phone
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }
      : { viewport: { width: 1024, height: 720 } },
  );
  // Drawn without a graphics card here, so slowly; but nothing takes longer than this.
  page.setDefaultTimeout(15_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.__mathemagicum);
    if (name === "up the stairs") await page.screenshot({ path: join(SHOTS, "title.png") });
    await page.waitForSelector(".dresser .doll img");
    if (dress) await dress(page);
    await page.click(".dresser .done");
    await page.click(`[data-id="${band}"]`);
    if (learned) await page.evaluate(() => window.__mathemagicum.game.learnEverything());
    await page.evaluate(([x, y]) => {
      const { mage, world } = window.__mathemagicum;
      Object.assign(mage, { x, y, z: world.heightAt(x, y) });
    }, from);
    await cameraArrives(page, from);
    await play(page);
    await page.screenshot({ path: join(SHOTS, `${name.replaceAll(" ", "-")}.png`) });
  } catch (error) {
    problems.push(String(error));
  }
  console.log(`${problems.length ? "FAIL" : "ok  "} ${name}`);
  for (const problem of problems) console.log(`     ${problem}`);
  await page.close();
  results.push(problems.length === 0);
};
// Several at once, but no more than the machine has room for: each is drawn on the processor.
const lanes = Math.max(2, Math.min(6, Math.floor(availableParallelism() / 3)));
await Promise.all(
  Array.from({ length: lanes }, async () => {
    // A browser each: one browser draws all of its pages in a single process.
    const browser = await chromium.launch({
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    });
    for (let next = waiting.shift(); next; next = waiting.shift()) await run(browser, next);
    await browser.close();
  }),
);
await server.close();
process.exit(results.every(Boolean) ? 0 : 1);
