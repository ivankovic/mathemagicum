// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUILDINGS, isHome } from "../../src/world/buildings";
import { RESIDENTS } from "../../src/world/folk";
import { VARIETIES, buildIsland } from "../../src/world/island";
import { PEOPLE } from "../../src/world/places";
import { drawAll, packAtlas } from "./build";
import { Figure, renderFigure } from "./figure";
import { coat } from "./models/coat";
import { overlay } from "./models/ground";
import { LOOKS } from "./models/people";
import { DEPTH_ZERO, Model, VOXEL, render, renderShadow } from "./voxel";

const ASSETS = join(import.meta.dir, "../../public/assets");

describe("the voxel renderer", () => {
  test("a tile is a 128 x 64 diamond with no holes", () => {
    const sprite = render(
      new Model([0, 32, 0, 32, 0, VOXEL]).fill(() => 0xffffff),
      { light: "flat" },
    );
    expect([sprite.width, sprite.height, sprite.ox]).toEqual([128, 64, -64]);
    for (let y = 0; y < 64; y++) {
      const row = Array.from({ length: 128 }, (_, x) => sprite.rgba[(x + 128 * y) * 4 + 3]);
      expect(row.join(",").replace(/^(0,)+|(,0)+$/g, "")).not.toContain("0,");
    }
  });

  test("nearer voxels hide farther ones, and say how near they are", () => {
    const model = new Model([0, 9, 0, 9, 0, 9], 1);
    model.set(0, 0, 0, 0xff0000);
    model.set(4, 4, 4, 0x00ff00);
    const sprite = render(model, { light: "flat" });
    expect([sprite.width, sprite.height]).toEqual([2, 1]);
    expect([...sprite.rgba.subarray(0, 4)]).toEqual([0, 255, 0, 255]);
    expect(sprite.depth[0]).toBe(4 + DEPTH_ZERO);
  });

  test("shadows fall to the right", () => {
    const post = new Model([-2, 2, -2, 2, 0, 40]).fill(() => 0);
    const shadow = renderShadow(post);
    expect(shadow.ox + shadow.width).toBeGreaterThan(-shadow.ox * 3);
  });

  test("ragged ground meets its neighbour along the edge they share", () => {
    // Covered along y on both tiles' common edge at x = 32 | 0: corners 1,3 and 0,2.
    const [west, east] = [overlay("dirt", 0b1000), overlay("dirt", 0b0100)];
    let differ = 0;
    for (let y = 0; y < 32; y += VOXEL)
      if (west.solid(32 - VOXEL, y, 0) !== east.solid(0, y, 0)) differ++;
    expect(differ).toBeLessThanOrEqual(6);
  });
});

describe("the figure renderer", () => {
  const ball = () => new Figure().egg({ blend: 1, paint: 0xffffff }, [0, 0, 4], [4, 4, 4]);

  test("agrees with the voxels about where a thing is, and how near", () => {
    const smooth = renderFigure(ball(), 0);
    const blocks = render(
      new Model([-4, 4, -4, 4, 0, 8]).fill((x, y, z) =>
        Math.hypot(x + VOXEL / 2, y + VOXEL / 2, z + VOXEL / 2 - 4) < 4 ? 0xffffff : null,
      ),
    );
    for (const side of ["ox", "oy", "width", "height"] as const)
      expect(Math.abs(smooth[side] - blocks[side])).toBeLessThanOrEqual(2);
    const middle = (s: typeof smooth) => s.depth[-s.ox + s.width * (-8 - s.oy)] ?? 0;
    expect(Math.abs(middle(smooth) - middle(blocks))).toBeLessThanOrEqual(1);
  });

  test("what is in front turns with the figure", () => {
    // A red nose, forward: seen when it faces us, and not from behind.
    const nosed = ball().egg({ blend: 2, paint: 0xff0000 }, [4, 0, 4], [1, 1, 1]);
    const red = (angle: number) => {
      const { rgba } = renderFigure(nosed, angle);
      return rgba.filter((v, i) => i % 4 === 0 && v > (rgba[i + 1] ?? 0) * 2 + 20).length;
    };
    expect(red(Math.PI / 4)).toBeGreaterThan(5);
    expect(red((Math.PI * 5) / 4)).toBe(0);
  });
});

test("everything on the island has a picture, and every variety is out there somewhere", () => {
  const atlas = JSON.parse(readFileSync(join(ASSETS, "atlas.json"), "utf8")).sprites;
  const used = new Set(buildIsland().props.map((p) => p.sprite));
  for (const sprite of used) expect(atlas).toHaveProperty([sprite]);
  for (const [kind, count] of Object.entries(VARIETIES))
    for (let i = 0; i < count; i++) expect(used).toContain(`${kind}.${i}`);
});

test("no two homes look alike, least of all next door to each other", () => {
  const homes = BUILDINGS.filter((b) => isHome(b.name));
  const coats = homes.map((b) => coat(b.name, b.number ?? -1));
  expect(new Set(coats.map((c) => JSON.stringify(c))).size).toBe(homes.length);
  for (const [i, a] of homes.entries())
    for (const [j, b] of homes.entries()) {
      if (j <= i || Math.hypot(a.x - b.x, a.y - b.y) > 6) continue;
      const pair = `${a.name} at ${a.x},${a.y} and ${b.name} at ${b.x},${b.y}`;
      expect([pair, coats[i]?.roof]).not.toEqual([pair, coats[j]?.roof]);
      expect([pair, coats[i]?.plaster]).not.toEqual([pair, coats[j]?.plaster]);
      expect([pair, coats[i]?.door]).not.toEqual([pair, coats[j]?.door]);
    }
});

test("no two people share a face", () => {
  // Hats and clothes left out: it is the head that has to be somebody's own.
  const heads = Object.values(LOOKS).map(({ skin, eyes, hair, style, face, beard, moustache }) =>
    JSON.stringify({ skin, eyes, hair, style, face, beard, moustache }),
  );
  expect(new Set(heads).size).toBe(heads.length);
  // And everybody in the world has one.
  for (const { id } of [...PEOPLE, ...RESIDENTS])
    if (id !== "great-tree") expect(LOOKS).toHaveProperty([id]);
});

test("the committed atlas is what the models draw", async () => {
  const atlas = packAtlas(await drawAll());
  for (const [name, file] of atlas.files)
    expect([name, readFileSync(join(ASSETS, name)).equals(Buffer.from(file))]).toEqual([
      name,
      true,
    ]);
}, 120_000);
