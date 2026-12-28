// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { expect, test } from "bun:test";
import { buildIsland } from "./island";
import { PLACES } from "./places";
import { Portal, besideHer } from "./portal";
import { Walker } from "./walker";

const island = buildIsland();
const spotOf = ({ x, y }: { x: number; y: number }) => {
  const at = island.nearestOpen({ x, y });
  return { ...at, z: island.heightAt(at.x, at.y) ?? 0 };
};

test("a portal opens beside her at every place there is, and she can walk into it", () => {
  for (const place of PLACES) {
    const from = spotOf(place);
    const here = besideHer(island, from);
    expect(Math.hypot(here.x - from.x, here.y - from.y)).toBeCloseTo(1.3);
    const mage = new Walker(island, from);
    mage.stepTo(here);
    for (let i = 0; i < 60 && mage.travelling; i++) mage.update(1 / 30, { x: 0, y: 0 });
    expect(mage.x).toBeCloseTo(here.x);
    expect(mage.y).toBeCloseTo(here.y);
  }
});

test("it opens, she steps in, and it widens to be all there is", () => {
  const [from, to] = PLACES.map(spotOf);
  if (!from || !to) throw new Error("nowhere to go");
  const mage = new Walker(island, from);
  const portal = new Portal(besideHer(island, from), to);
  expect(portal.size).toBeCloseTo(0);
  const happened: string[] = [];
  let seconds = 0;
  for (; seconds < 5 && !happened.includes("done"); seconds += 1 / 30) {
    mage.update(1 / 30, { x: 0, y: 0 });
    const now = portal.update(1 / 30, mage);
    if (now) happened.push(now);
    if (now === "reached") {
      expect(portal.widened).toBe(0);
      portal.pass(mage);
    }
  }
  expect(happened).toEqual(["reached", "done"]);
  expect(portal.widened).toBe(1);
  expect([mage.x, mage.y, mage.z]).toEqual([to.x, to.y, to.z]);
  expect(seconds).toBeLessThan(2.5);
});
