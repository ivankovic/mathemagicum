// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Draws every asset in the game: `bun run assets`.
 *
 * Out come two pictures laid out identically, the colours and the shapes, and
 * the index that says where each sprite is. They are committed, so building
 * the game never needs this to have been run.
 */

import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { DETAIL } from "../../src/world/iso";
import { renderFigure } from "./figure";
import { jobs } from "./jobs";
import { LOOKS, type Look, person } from "./models/people";
import { encodePng } from "./png";
import type { Sprite } from "./voxel";

const PUBLIC = join(import.meta.dir, "../../public");
/** Neither side of a page may pass this, or some tablets could not hold it. */
const WIDTH = 4096;
/** What is comfortable for a page; past it another is begun. */
const TALL = 3072;
const MAGE = LOOKS.mage as Look;

interface Entry {
  name: string;
  frames: Sprite[];
}

/**
 * Every sprite, drawn on several threads. Which thread draws what depends on
 * how busy they are; what comes out does not.
 */
export async function drawAll(): Promise<Entry[]> {
  const list = jobs();
  const entries: Entry[][] = list.map(() => []);
  let next = 0;
  // Half the computer at most: whoever is drawing has other things open.
  const threads = Math.max(1, Math.min(8, availableParallelism() >> 1));
  await Promise.all(
    Array.from(
      { length: threads },
      () =>
        new Promise<void>((resolve, reject) => {
          const worker = new Worker(join(import.meta.dir, "worker.ts"));
          const give = () => {
            if (next < entries.length) return worker.postMessage(next++);
            worker.terminate();
            resolve();
          };
          worker.onmessage = ({ data }: MessageEvent<{ index: number; drawn: Sprite[][] }>) => {
            const names = list[data.index]?.names ?? [];
            entries[data.index] = names.map((name, i) => ({ name, frames: data.drawn[i] ?? [] }));
            give();
          };
          worker.onerror = (event) => {
            worker.terminate();
            reject(new Error(event.message));
          };
          give();
        }),
    ),
  );
  return entries.flat();
}

/** Shelves, tallest first. Frames of one film sit side by side at one size. */
function pack(entries: Entry[]) {
  const names = new Set<string>();
  for (const { name } of entries) {
    if (names.has(name)) throw new Error(`two sprites are called ${name}`);
    names.add(name);
  }
  const boxes = entries.map((entry) => {
    const left = Math.min(...entry.frames.map((f) => f.ox));
    const top = Math.min(...entry.frames.map((f) => f.oy));
    const w = Math.max(...entry.frames.map((f) => f.ox + f.width)) - left;
    const h = Math.max(...entry.frames.map((f) => f.oy + f.height)) - top;
    return { entry, left, top, w, h, x: 0, y: 0, page: 0 };
  });
  boxes.sort((a, b) => b.h - a.h || (a.entry.name < b.entry.name ? -1 : 1));
  const shelves: { tall: number; boxes: typeof boxes }[] = [];
  let x = WIDTH;
  for (const box of boxes) {
    const total = box.w * box.entry.frames.length;
    if (total > WIDTH) throw new Error(`${box.entry.name} is wider than the atlas`);
    if (x + total > WIDTH) {
      shelves.push({ tall: box.h, boxes: [] });
      x = 0;
    }
    box.x = x;
    x += total;
    shelves.at(-1)?.boxes.push(box);
  }
  // Each shelf goes on whichever page is emptiest, so that they come out about as tall.
  const all = shelves.reduce((sum, shelf) => sum + shelf.tall, 0);
  const filled = Array.from({ length: Math.ceil(all / TALL) }, () => 0);
  for (const shelf of shelves) {
    const y = Math.min(...filled);
    const page = filled.indexOf(y);
    for (const box of shelf.boxes) [box.y, box.page] = [y, page];
    filled[page] = y + shelf.tall;
  }
  const height = Math.max(...filled);
  if (height > WIDTH) throw new Error(`a page is ${height} high, and ${WIDTH} is the most`);
  return { boxes, height, pages: filled.length };
}

export function packAtlas(entries: Entry[]) {
  const { boxes, height, pages } = pack(entries);
  const sheets = Array.from({ length: pages }, () => ({
    color: new Uint8Array(WIDTH * height * 4),
    /** How near, and which way it faces; PNG has no picture of two channels, so one goes spare. */
    depth: new Uint8Array(WIDTH * height * 3),
  }));
  const lines: string[] = [];
  for (const { entry, left, top, w, h, x, y, page } of boxes) {
    const row = [x, y, w, h, left, top, entry.frames.length, page];
    lines.push(`${JSON.stringify(entry.name)}:${JSON.stringify(row)}`);
    for (const [i, frame] of entry.frames.entries())
      for (let line = 0; line < frame.height; line++) {
        const at = x + i * w + frame.ox - left + WIDTH * (y + frame.oy - top + line);
        const from = line * frame.width;
        const pixels = frame.rgba.subarray(from * 4, (from + frame.width) * 4);
        sheets[page]?.color.set(pixels, at * 4);
        const { depth } = sheets[page] ?? {};
        for (let i = 0; depth && i < frame.width; i++) {
          if (!frame.rgba[(from + i) * 4 + 3]) continue;
          depth[(at + i) * 3] = frame.depth[from + i] ?? 0;
          depth[(at + i) * 3 + 1] = frame.facing[from + i] ?? 0;
        }
      }
  }
  const files = new Map<string, Buffer | string>();
  files.set("atlas.json", `{"pages":${pages},"sprites":{\n${lines.sort().join(",\n")}\n}}\n`);
  for (const [page, { color, depth }] of sheets.entries()) {
    files.set(`atlas.${page}.png`, encodePng(WIDTH, height, 4, color));
    files.set(`atlas.${page}.depth.png`, encodePng(WIDTH, height, 3, depth));
  }
  return { size: `${boxes.length} sprites on ${pages} pages of ${WIDTH}x${height}`, files };
}

async function write(): Promise<void> {
  const atlas = packAtlas(await drawAll());
  const out = join(PUBLIC, "assets");
  mkdirSync(out, { recursive: true });
  for (const old of readdirSync(out))
    if (/^atlas[.-].*(png|json)$/.test(old) && !atlas.files.has(old)) rmSync(join(out, old));
  for (const [name, file] of atlas.files) writeFileSync(join(out, name), file);
  for (const size of [192, 512]) writeFileSync(join(PUBLIC, `icon-${size}.png`), icon(size));
  console.log(atlas.size);
}

/** The mage on a green field, at a whole multiple of its own pixels. */
function icon(size: number): Buffer {
  const sprite = renderFigure(person(MAGE, "idle"), Math.PI / 4);
  const crop = 48 * DETAIL;
  const scale = Math.floor(size / crop);
  const margin = Math.floor((size - crop * scale) / 2);
  const startX = Math.floor((sprite.width - crop) / 2);
  const startY = Math.floor((crop - sprite.height) / 2);
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const px = Math.floor((x - margin) / scale) + startX;
      const py = Math.floor((y - margin) / scale) - startY;
      const inside = px >= 0 && py >= 0 && px < sprite.width && py < sprite.height;
      const from = (px + sprite.width * py) * 4;
      const shown = inside && sprite.rgba[from + 3];
      pixels.set(
        shown ? sprite.rgba.subarray(from, from + 4) : [116, 180, 84, 255],
        (x + size * y) * 4,
      );
    }
  return encodePng(size, size, 4, pixels);
}

if (import.meta.main) await write();
