// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

export interface Sprite {
  u: number;
  v: number;
  width: number;
  height: number;
  /** The top-left pixel, relative to the point the sprite is drawn at. */
  ox: number;
  oy: number;
  /** Animated sprites have their frames side by side. */
  frames: number;
  /** Which sheet of the atlas it is on. */
  page: number;
  /** Shown the other way round. */
  mirrored?: boolean;
}

/** A sprite with its pixels, drawn while the game is running. */
export interface Drawn {
  width: number;
  height: number;
  ox: number;
  oy: number;
  rgba: Uint8Array;
  depth: Uint8Array;
  facing: Uint8Array;
}

/** Rows left empty below every page, for sprites that are not in the atlas. */
export const SPARE = 144;

export interface Atlas {
  /** What has been put in the empty rows, for the renderer to copy: a new list at each change. */
  readonly extras: readonly { at: Sprite; drawn: Drawn }[];
  /** Show these instead of the sprites of their names, and nothing else that was so before. */
  dress(sprites: ReadonlyMap<string, Drawn>): void;
  /** One picture to a page, all of one size: a single one would be too big for some tablets. */
  color: ImageBitmap[];
  /** How near each pixel is, in red, and which way it faces, in green. */
  depth: ImageBitmap[];
  get(name: string): Sprite;
  /** Whether a sprite has anything at a pixel of its own; what a tap is tested with. */
  covers(sprite: Sprite, x: number, y: number): boolean;
  /** A sprite as a picture the page can show, at its own size. */
  url(name: string): string;
}

/** A drawn sprite as a picture the page can show. */
export function pictureOf({ width, height, rgba }: Drawn): string {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(rgba), width), 0, 0);
  return canvas.toDataURL();
}

/**
 * Half the ways somebody can face are the others in a mirror. The name of the
 * one that is this one's reflection, if it has one.
 */
function reflected(name: string): string | null {
  const [, who, facing, pose] = /^(.+)\.([067])\.(idle|eat|sit|walk\.\d)$/.exec(name) ?? [];
  return facing ? `${who}.${(10 - Number(facing)) % 8}.${pose}` : null;
}
const mirror = (sprite: Sprite): Sprite => ({
  ...sprite,
  ox: -sprite.ox - sprite.width,
  mirrored: true,
});

type Row = [number, number, number, number, number, number, number, number];

async function get(file: string): Promise<Response> {
  const response = await fetch(`${import.meta.env.BASE_URL}assets/${file}`);
  if (!response.ok) throw new Error(`could not load ${file}: ${response.status}`);
  return response;
}

async function picture(file: string): Promise<ImageBitmap> {
  // The depths are numbers, not colours: nothing may correct or blend them.
  return createImageBitmap(await (await get(file)).blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
}

/** Of all a page's pixels, only whether there is anything there. */
function solidOf(page: ImageBitmap): Uint8Array {
  const sheet = document.createElement("canvas");
  [sheet.width, sheet.height] = [page.width, page.height];
  const ink = sheet.getContext("2d", { willReadFrequently: true });
  if (!ink) throw new Error("this browser cannot draw");
  ink.drawImage(page, 0, 0);
  const pixels = ink.getImageData(0, 0, page.width, page.height).data;
  const solid = new Uint8Array(page.width * page.height);
  for (let i = 0; i < solid.length; i++) solid[i] = (pixels[i * 4 + 3] ?? 0) > 0 ? 1 : 0;
  // Let go of the copy; a sprite is taken from the bitmap when the page wants one.
  sheet.width = sheet.height = 0;
  return solid;
}

export async function loadAtlas(): Promise<Atlas> {
  const index = (await (await get("atlas.json")).json()) as {
    pages: number;
    sprites: Record<string, Row>;
  };
  const pages = Array.from({ length: index.pages }, (_, i) => i);
  const [color, depth] = await Promise.all([
    Promise.all(pages.map((i) => picture(`atlas.${i}.png`))),
    Promise.all(pages.map((i) => picture(`atlas.${i}.depth.png`))),
  ]);
  const sprites = new Map<string, Sprite>();
  for (const [name, [u, v, width, height, ox, oy, frames, page]] of Object.entries(index.sprites))
    sprites.set(name, { u, v, width, height, ox, oy, frames, page });
  // Not all of the reflections are drawn.
  for (const [name, sprite] of [...sprites]) {
    const other = reflected(name);
    if (other && !sprites.has(other)) sprites.set(other, mirror(sprite));
  }
  const solid = color.map(solidOf);
  const worn = new Map<string, Sprite>();
  let extras: Atlas["extras"] = [];

  const find = (name: string) => {
    const sprite = worn.get(name) ?? sprites.get(name);
    if (!sprite) throw new Error(`no sprite called ${name}`);
    return sprite;
  };
  const urls = new Map<string, string>();
  return {
    color,
    depth,
    get: find,
    get extras() {
      return extras;
    },
    dress(drawn) {
      for (const name of worn.keys()) urls.delete(name);
      worn.clear();
      const placed: { at: Sprite; drawn: Drawn }[] = [];
      const [width, height] = [color[0]?.width ?? 0, color[0]?.height ?? 0];
      let [x, page] = [0, 0];
      for (const [name, one] of drawn) {
        if (x + one.width > width) [x, page] = [0, page + 1];
        if (page >= color.length || one.height > SPARE) throw new Error(`no room for ${name}`);
        const { ox, oy } = one;
        const at = {
          u: x,
          v: height,
          width: one.width,
          height: one.height,
          ox,
          oy,
          frames: 1,
          page,
        };
        x += one.width;
        placed.push({ at, drawn: one });
        worn.set(name, at);
        urls.set(name, pictureOf(one));
        const other = reflected(name);
        if (other) worn.set(other, mirror(at));
      }
      for (const name of worn.keys()) if (!drawn.has(name)) urls.delete(name);
      extras = placed;
    },
    covers({ u, v, width, height, page, mirrored }, x, y) {
      if (x < 0 || y < 0 || x >= width || y >= height) return false;
      const across = color[page]?.width ?? 0;
      return (
        solid[page]?.[
          u + (mirrored ? width - 1 - Math.floor(x) : Math.floor(x)) + across * (v + Math.floor(y))
        ] === 1
      );
    },
    url(name) {
      const known = urls.get(name);
      if (known) return known;
      const { u, v, width, height, page } = find(name);
      const from = color[page];
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [width, height];
      if (from) canvas.getContext("2d")?.drawImage(from, u, v, width, height, 0, 0, width, height);
      const url = canvas.toDataURL();
      urls.set(name, url);
      return url;
    },
  };
}
