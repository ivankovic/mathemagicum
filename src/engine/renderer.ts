// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Draws sprites that know how far away each of their pixels is.
 *
 * Isometric games usually sort sprites back to front, and there is always a
 * pair with no right order: somebody on a cliff edge, a cottage with someone
 * at its corner. Here each pixel carries its own depth and the graphics card's
 * depth buffer settles it, so nothing is ever sorted.
 *
 * It is lit afterwards. First everything is drawn in its own colours, with a
 * note beside each pixel of where it is and which way it faces; then each pixel
 * that is left showing has the light on it worked out, once. All of that is done
 * at the size of the art, however many of the screen's pixels each of its own
 * will cover: only the finished picture is enlarged.
 */

import type { Daylight, Rgb, Sunbeam } from "../world/daylight";
import { DETAIL } from "../world/iso";
import { type Atlas, SPARE, type Sprite } from "./atlas";

const FLOATS = 11;
/** How far past its own edges the wind can take a sprite. */
const BLOWN = 6;
/** A sprite's page goes to the graphics card inside its `v`, as so many of these. */
const PAGE = 8192;

/** What the wind does to a sprite. */
export interface Sway {
  /** How far the end of it goes, in pixels. */
  give: number;
  /** How far behind the wind it is. */
  lag: number;
  /** A shadow lies along the ground, so it is from side to side that it gets further from its foot. */
  flat?: boolean;
}

interface View {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A list of sprites on their way to the graphics card. */
export class Batch {
  data = new Float32Array(FLOATS * 64);
  count = 0;

  clear(): void {
    this.count = 0;
  }

  /**
   * `x` and `y` are world pixels, `depth` the point's `x + y` in units.
   * An animated sprite plays by itself unless a `frame` is held.
   */
  add(sprite: Sprite, x: number, y: number, depth: number, frame?: number, sway?: Sway): void {
    const at = this.count * FLOATS;
    if (at + FLOATS > this.data.length) {
      const grown = new Float32Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    this.data.set(
      [
        x + sprite.ox,
        y + sprite.oy,
        depth,
        (frame === undefined ? sprite.frames : 1) * (sprite.mirrored ? -1 : 1),
        sprite.u + (frame ?? 0) * sprite.width,
        sprite.v + sprite.page * PAGE,
        sprite.width,
        sprite.height,
        sway?.give ?? 0,
        // Where its foot is: so many rows down, or for a shadow, less than none, columns across.
        sway?.flat ? Math.min(-1, sprite.ox) : Math.max(1, -sprite.oy),
        sway?.lag ?? 0,
      ],
      at,
    );
    this.count++;
  }

  /** Become the part of another batch that can be seen, in the same order. */
  takeVisible(from: Batch, view: View): void {
    if (this.data.length < from.count * FLOATS) this.data = new Float32Array(from.data.length);
    this.count = 0;
    const { data } = from;
    for (let at = 0; at < from.count * FLOATS; at += FLOATS) {
      const [x, y] = [data[at] as number, data[at + 1] as number];
      if (x - BLOWN > view.right || y - BLOWN > view.bottom) continue;
      if (
        x + BLOWN + (data[at + 6] as number) < view.left ||
        y + (data[at + 7] as number) < view.top
      )
        continue;
      const to = this.count++ * FLOATS;
      for (let i = 0; i < FLOATS; i++) this.data[to + i] = data[at + i] as number;
    }
  }
}

/** The most lamps, and windows with the sun in them, that are reckoned with at once. */
const LAMPS = 32;
const BEAMS = 12;

const SPRITE_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 place;  // x, y, depth, frames: less than none for a mirror
layout(location = 1) in vec4 source; // u, v and page, width, height
layout(location = 2) in vec3 sway;   // how far it gives, where its foot is, how far behind the wind
uniform vec2 camera;
uniform vec2 view;
uniform float tick;
uniform float time;
out vec2 texel;
flat out vec4 room;
flat out vec4 blown; // how far, where its foot is, when, and how hard: less than none for what stands still
flat out float base;
flat out int page;
flat out int turned;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  // What gives to the wind needs a little room round it to do that in.
  if (sway.x > 0.0) corner += (corner * 2.0 - 1.0) * ${BLOWN}.0 / source.zw;
  vec2 at = (place.xy + corner * source.zw - camera) / view * 2.0 - 1.0;
  gl_Position = vec4(at.x, -at.y, 0.0, 1.0);
  page = int(source.y / ${PAGE}.0);
  texel = vec2(source.x, mod(source.y, ${PAGE}.0)) + vec2(place.w < 0.0 ? 1.0 - corner.x : corner.x, corner.y) * source.zw
    + vec2(mod(tick, abs(place.w)) * source.z, 0.0);
  base = place.z;
  room = vec4(source.x, mod(source.y, ${PAGE}.0), source.zw);
  // Always a little one way, more in a gust, and never quite the same twice.
  float when = time - sway.z;
  float gust = 0.5 + 0.5 * sin(when * 0.43) * sin(when * 0.19 + 1.0);
  float wind = 0.15 + 0.35 * gust + (0.2 + 0.4 * gust) * sin(when * 1.7) + 0.12 * sin(when * 3.9);
  // At no time at all there is no wind either.
  if (time <= 0.0) wind = gust = 0.0;
  else gust = 0.4 + gust * 0.6;
  blown = vec4(sway.x * wind, sway.y, when * 2.4, sway.x > 0.0 ? gust : -1.0);
  turned = place.w < 0.0 ? 1 : 0;
}`;

const LEAFY = `
/** Whether there is some of the sprite this far off, to both sides. */
bool leafy(vec2 from, vec2 off) {
  vec4 ends = vec4(from - off, from + off);
  if (any(lessThan(ends.xy, room.xy)) || any(greaterThanEqual(ends.zw, room.xy + room.zw))) return false;
  return texelFetch(colors, ivec3(floor(ends.xy), page), 0).a > 0.5
    && texelFetch(colors, ivec3(floor(ends.zw), page), 0).a > 0.5;
}`;

const BLOW = `
  if (blown.w >= 0.0) {
    vec2 own = floor(texel - room.xy);
    bool flatly = blown.y < 0.0;
    float high = flatly ? (own.x + blown.y) / (room.z + blown.y) : 1.0 - own.y / blown.y;
    // The foot stays where it is and the stem bends, but a crown goes over all in one piece.
    from.x -= floor(blown.x * smoothstep(0.0, 0.6, high) + 0.5);
    vec2 inside = floor(from) - room.xy;
    if (any(lessThan(inside, vec2(0.0))) || any(greaterThanEqual(inside, room.zw))) discard;
    // Well within the leaves they stir, and turn their pale sides up as the gust goes through.
    // The outline is left alone: if that is all that moves, the tree looks like jelly.
    if (blown.w > 0.0 && !flatly && high > 0.3 && leafy(from, vec2(3.0, 0.0)) && leafy(from, vec2(0.0, 3.0))) {
      // Two ripples that cross, so that it goes in clumps and not in stripes.
      float wave = 0.65 * sin(inside.x * 0.21 + inside.y * 0.1 - blown.z)
        + 0.5 * sin(inside.x * 0.17 - inside.y * 0.33 - blown.z * 0.6);
      from += floor(vec2(1.6, 0.9) * blown.w * wave + 0.5);
      tone = wave > 1.1 - 0.6 * blown.w ? 1.13 : wave < -0.8 ? 0.94 : 1.0;
    }
  }`;

/**
 * With `notes`, for what is still to be lit; without, for what is finished as it is.
 * What the wind does is left out unless `windy`: the ground is most of the picture, and
 * every pixel of it would pay for that.
 */
const spriteFragment = (notes: boolean, windy: boolean) => `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray colors;
uniform sampler2DArray depths;
uniform vec4 tint; // alpha 0 keeps the sprite's own colours
uniform float person;
in vec2 texel;
flat in vec4 room;
flat in vec4 blown;
flat in float base;
flat in int page;
flat in int turned;
layout(location = 0) out vec4 color;
${notes ? "layout(location = 1) out vec4 note; // how near, in two bytes, which way it faces, and who it is" : ""}
${windy ? LEAFY : ""}
void main() {
  vec2 from = texel;
  float tone = 1.0;
${windy ? BLOW : ""}
  ivec3 at = ivec3(floor(from), page);
  vec4 own = texelFetch(colors, at, 0);
  if (own.a < 0.5) discard;
  ivec2 shape = ivec2(texelFetch(depths, at, 0).rg * 255.0 + 0.5);
  float near = base + float(shape.r) + 384.0;
  gl_FragDepth = 1.0 - near / 16384.0;
  color = tint.a > 0.0 ? tint : vec4(min(own.rgb * tone, 1.0), 1.0);
${
  notes
    ? `int facing = turned == 1 && shape.g != 255 ? (shape.g & 15) << 4 | shape.g >> 4 : shape.g;
  note = vec4(floor(near / 256.0), mod(floor(near), 256.0), facing, person) / 255.0;`
    : ""
}
}`;

/** The view is lit in squares this many world pixels wide, each with only the lamps that reach it. */
const CELL = 64;

const LIGHT_VERTEX = `#version 300 es
precision highp float;
uniform vec2 camera;
uniform vec2 view;
uniform vec4 lamps[${LAMPS}];
uniform int lampCount;
flat out uint near;
void main() {
  int across = int(ceil(view.x / ${CELL}.0));
  vec2 cell = vec2(gl_InstanceID % across, gl_InstanceID / across) * ${CELL}.0;
  vec2 at = (cell + vec2(gl_VertexID & 1, gl_VertexID >> 1) * ${CELL}.0) / view * 2.0 - 1.0;
  gl_Position = vec4(at.x, -at.y, 0.0, 1.0);
  near = 0u;
  for (int i = 0; i < lampCount; i++) {
    vec4 lamp = lamps[i];
    vec2 middle = vec2(2.0 * (lamp.x - lamp.y), lamp.x + lamp.y - 2.0 * lamp.z);
    // A ball of light looks a little wider than it is tall.
    vec2 off = max(vec2(0.0), abs(middle - camera - cell - ${CELL / 2}.0) - ${CELL / 2}.0);
    if (length(off / vec2(2.83, 2.45)) < lamp.w) near |= 1u << i;
  }
}`;

const LIGHT_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D drawn;
uniform sampler2D notes;
uniform vec2 camera;
uniform vec2 view;
uniform vec3 sky;
uniform vec3 key;
uniform vec3 towards;
uniform vec4 lamps[${LAMPS}]; // where, in units, and how far it reaches
uniform vec3 glows[${LAMPS}];
uniform float shine;
uniform float lift;
uniform vec4 beams[${BEAMS}]; // a window: which wall it is in, that wall, and where along it
uniform int beamCount;
uniform vec3 sun;
uniform vec3 sunColor;
flat in uint near;
out vec4 color;

/** All the light on a spot that faces n. In few, flat steps, as everything here is drawn. */
vec3 lightOn(vec3 at, vec3 n, float more) {
  float facing = dot(n, towards);
  vec3 light = sky + more + key * (facing > 0.62 ? 1.0 : facing > 0.28 ? 0.6 : 0.0);

  for (int i = 0; i < beamCount; i++) {
    vec4 beam = beams[i];
    int side = int(beam.x);
    // Back along the ray to the wall: did it come in by the glass, and not by the bars?
    float t = (beam.y - at[side]) / sun[side];
    if (t < 0.5 || dot(n, sun) <= 0.05) continue;
    vec2 through = abs(vec2(at[1 - side] + sun[1 - side] * t - beam.z, at.z + sun.z * t - 25.0));
    if (through.x < 7.0 && through.y < 8.0 && min(through.x, through.y) > 0.9) {
      light += sunColor;
      break;
    }
  }

  float most = 0.0;
  vec3 warm = vec3(0.0);
  for (uint left = near; left != 0u; left &= left - 1u) {
    // The lowest bit that is set.
    int i = int(log2(float(left & (~left + 1u))) + 0.5);
    vec3 to = lamps[i].xyz - at;
    float far = length(to);
    float reach = 1.0 - far / lamps[i].w;
    if (reach <= 0.0) continue;
    // What is right beside a flame is lit all round.
    float much = reach * max(clamp(dot(n, to) / far * 0.8 + 0.2, 0.0, 1.0), 1.0 - far / 14.0);
    most += much;
    warm += glows[i] * much;
  }
  if (most > 0.07)
    light += warm / most * (most > 0.42 ? 1.0 : most > 0.22 ? 0.7 : 0.36);
  return clamp(light, 0.0, 1.22);
}
void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  vec3 own = texelFetch(drawn, pixel, 0).rgb;
  ivec4 note = ivec4(texelFetch(notes, pixel, 0) * 255.0 + 0.5);
  // Where this is: across the screen is x less y, and x and y together are how near it is.
  vec2 spot = floor(camera + vec2(gl_FragCoord.x, view.y - gl_FragCoord.y));
  float sum = float(note.r * 256 + note.g) - 512.0;
  float apart = (spot.x + 0.5) * 0.5;
  vec3 where = vec3(sum + apart, sum - apart, sum - spot.y) * 0.5;
  bool shines = note.b == 255;
  vec2 level = shines ? vec2(0.0) : vec2(note.b >> 4, note.b & 15) / 7.0 - 1.0;
  vec3 n = vec3(level, sqrt(max(0.0, 1.0 - dot(level, level))));
  vec3 lit = own * lightOn(where, n, note.a > 0 ? lift : 0.0);
  // Somebody is at home: a warm light behind the glass, and a paler one where that is pale.
  if (shines) lit = mix(lit, vec3(1.0, 0.62 + 0.3 * own.g, 0.2 + 0.35 * own.g), shine);
  color = vec4(lit, 1.0);
}`;

const SCREEN_VERTEX = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The finished picture enlarged: each of its pixels sharp, but for the screen's own where two meet. */
const SCREEN_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D finished;
uniform vec2 offset;
uniform float zoom;
uniform float tall;
out vec4 color;
void main() {
  vec2 size = vec2(textureSize(finished, 0));
  vec2 at = vec2(gl_FragCoord.x, tall - gl_FragCoord.y) / zoom + offset;
  at.y = size.y - at.y;
  if (zoom > 1.0) {
    vec2 across = fract(at) - 0.5;
    float flatly = 0.5 - 0.5 / zoom;
    at = floor(at) + 0.5 + (across - clamp(across, -flatly, flatly)) * zoom;
  }
  color = vec4(texture(finished, at / size).rgb, 1.0);
}`;

/**
 * A round hole in the picture with another one behind it, and light turning round its rim. It
 * stands upright on the ground, so that whatever is nearer goes in front of it.
 */
const PORTAL_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D beyond;
uniform vec2 middle; // in pixels of the view, from its top left
uniform float radius;
uniform float foot;  // the row where it stands
uniform float base;  // how near it is there
uniform float high;
uniform float time;
out vec4 color;
void main() {
  vec2 off = vec2(gl_FragCoord.x, high - gl_FragCoord.y) - middle;
  float turn = atan(off.y, off.x);
  float far = length(off) + 1.2 * sin(turn * 7.0 + time * 4.0) + 0.8 * sin(turn * 11.0 - time * 5.0);
  if (far > radius) discard;
  // The middle of what a sprite's own depths can be is 128, on top of the 384 they all have.
  // Its lowest edge dips below where it stands, and lies on the ground there.
  float near = base + 2.0 + max(0.0, off.y + middle.y - foot) + 512.0;
  gl_FragDepth = clamp(1.0 - near / 16384.0, 0.0, 1.0);
  float inside = radius - far;
  float swirl = sin(turn * 6.0 + inside * 0.35 - time * 7.0);
  vec3 rim = swirl > 0.55 ? vec3(0.95, 0.9, 1.0) : swirl > -0.35 ? vec3(0.7, 0.52, 1.0) : vec3(0.47, 0.27, 0.86);
  if (inside < 2.5 || (inside > 15.0 && inside < 17.0)) rim = vec3(0.15, 0.1, 0.22);
  color = vec4(inside < 17.0 ? rim : texelFetch(beyond, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

/** What is written beside a pixel where nothing is drawn: far off, and facing up. */
const NOBODY = [0, 0, 0x77 / 255, 0] as const;

export const SEA = [0x42 / 255, 0xa6 / 255, 0xcf / 255] as const;
const SHADOW = [0.09, 0.07, 0.25] as const;
/** How much more light there is on whoever is about, after dark. */
const PEOPLE = 0.16;
const GHOST = [0.86, 0.8, 1, 0.5] as const;

/** Something that gives light to what is round it. Everything in units, 32 to a tile. */
export interface Lamp {
  x: number;
  y: number;
  z: number;
  reach: number;
  color: Rgb;
  /** Alight whenever it is gloomy, whether anybody has lit the lamps or not. */
  wild?: boolean;
}

/** A window the sun can look in at: which wall, where that stands, and the middle of the window along it. */
export interface Window {
  side: 0 | 1;
  wall: number;
  along: number;
}

export interface Scene {
  /** The ground, which never changes. */
  still: Batch;
  /** What stands on it, laid out again when something is planted or taken away. */
  things: Batch;
  thingShadows: Batch;
  moving: Batch;
  movingShadows: Batch;
  /** Shown as a pale shape through whatever hides it. */
  followed: Batch;
  /** What shines by itself, and is as bright in the dark. */
  shining: Batch;
  /** The same, for what moves. */
  glowing: Batch;
  /** The brightness in the air round a flame, only there after dark. */
  halos: Batch;
  lamps: Lamp[];
  /** Lamps that come and go: given again for every frame. */
  glints: Lamp[];
  beams: Window[];
  /** Runes, bubbles and marks: over everything, and as bright at night as by day. */
  signs: Batch;
}

export interface Sky {
  daylight: Daylight;
  /** What is seen where there is nothing. */
  beyond: Rgb;
  /** What comes in at the windows, in a room. */
  sunbeam?: Sunbeam;
  /** How brightly wild things shine, 0 to 1; the lamps have theirs from the hour. */
  wild: number;
}

/** Whether everything looks as it was drawn, which is how it looks at noon. */
const isPlain = ({ daylight, sunbeam, wild }: Sky): boolean =>
  !sunbeam &&
  !wild &&
  !daylight.lamps &&
  !Math.hypot(...daylight.key) &&
  daylight.sky.every((c) => c === 1);

/** Those that are lit and reach into view; if they are too many, the ones nearest its middle. */
function lampsIn(all: readonly Lamp[], view: View, lit: number, wild: number): Lamp[] {
  const seen: { lamp: Lamp; off: number }[] = [];
  for (const lamp of all) {
    if ((lamp.wild ? wild : lit) < 0.02) continue;
    const [x, y] = [2 * (lamp.x - lamp.y), lamp.x + lamp.y - 2 * lamp.z];
    const [wide, high] = [lamp.reach * 2.83, lamp.reach * 2.45];
    if (x + wide < view.left || x - wide > view.right) continue;
    if (y + high < view.top || y - high > view.bottom) continue;
    const off = Math.hypot(x - (view.left + view.right) / 2, y - (view.top + view.bottom) / 2);
    seen.push({ lamp, off });
  }
  if (seen.length > LAMPS) seen.sort((a, b) => a.off - b.off);
  return seen.slice(0, LAMPS).map(({ lamp }) => lamp);
}

const SPRITE_UNIFORMS = ["camera", "view", "tick", "time", "tint", "person"] as const;
const LIGHT_UNIFORMS = [
  ...(["camera", "view", "sky", "key", "towards", "lamps", "glows", "lampCount"] as const),
  ...(["shine", "lift", "beams", "beamCount", "sun", "sunColor"] as const),
] as const;

const SCREEN_UNIFORMS = ["offset", "zoom", "tall"] as const;
const PORTAL_UNIFORMS = ["middle", "radius", "foot", "base", "high", "time"] as const;

type Uniforms<Name extends string> = Record<Name, WebGLUniformLocation | null>;

/** Two shaders made into a program, with where its uniforms are. */
function programOf<Name extends string>(
  gl: WebGL2RenderingContext,
  [vertex, fragment]: readonly [string, string],
  names: readonly Name[],
  textures: Record<string, number>,
): { program: WebGLProgram; uniforms: Uniforms<Name> } {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("the graphics context was lost");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? "program");
  gl.useProgram(program);
  for (const [name, unit] of Object.entries(textures))
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  const uniforms = Object.fromEntries(
    names.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Uniforms<Name>;
  return { program, uniforms };
}

/** Somewhere else to be seen through a hole in the picture. */
export interface Opening {
  /** Where it stands, in world pixels, and how near that is. */
  x: number;
  y: number;
  depth: number;
  /** How much of its full size it is. */
  size: number;
  /** How much of the way it is from that to filling the whole view, 0 to 1. */
  widened: number;
  /** From a place on this side to the one seen there, in whole world pixels. */
  shift: { x: number; y: number };
  /** The light over there. */
  sky: Sky;
}

/** Of a portal at its full size, in pixels, and how much of that is above where it stands. */
const RADIUS = 88;
const RAISED = 70;

/** Part of the view: its left, its top, and its size. */
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Somewhere off the screen to draw. */
interface Canvases {
  /** The colours and the notes, before there is any light. */
  plain: WebGLFramebuffer;
  /** The same lit, and with all that is drawn after that. Both share their depths. */
  lit: WebGLFramebuffer;
  textures: WebGLTexture[];
  depth: WebGLRenderbuffer;
  width: number;
  height: number;
}

type SpriteProgram = ReturnType<typeof programOf<(typeof SPRITE_UNIFORMS)[number]>>;
/** One for what stands still, and one for what the wind may move. */
type SpritePrograms = Record<"calm" | "windy", SpriteProgram>;

export class Renderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly noted: SpritePrograms;
  private readonly finished: SpritePrograms;
  /** Whichever of those two is drawing now. */
  private sprites: SpritePrograms;
  private readonly lighting: ReturnType<typeof programOf<(typeof LIGHT_UNIFORMS)[number]>>;
  private readonly portal: ReturnType<typeof programOf<(typeof PORTAL_UNIFORMS)[number]>>;
  /** What is on the other side of it. Most of the time there is none. */
  private beyond: WebGLTexture | null = null;
  private readonly screen: ReturnType<typeof programOf<(typeof SCREEN_UNIFORMS)[number]>>;
  /** The lighting makes up its own corners, and wants nothing sent. */
  private readonly nothing: WebGLVertexArrayObject;
  private readonly arrays = new Map<Batch, { vao: WebGLVertexArrayObject; buffer: WebGLBuffer }>();
  /** How many device pixels one art pixel is: a whole number, or a half more. */
  zoom = 1;
  private canvases: Canvases | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly atlas: Atlas,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, stencil: true });
    if (!gl) throw new Error("this browser has no WebGL 2");
    this.gl = gl;

    const spriteProgram = (notes: boolean, windy: boolean) =>
      programOf(gl, [SPRITE_VERTEX, spriteFragment(notes, windy)], SPRITE_UNIFORMS, {
        colors: 0,
        depths: 1,
      });
    const both = (notes: boolean): SpritePrograms => ({
      calm: spriteProgram(notes, false),
      windy: spriteProgram(notes, true),
    });
    [this.noted, this.finished] = [both(true), both(false)];
    this.sprites = this.finished;
    this.lighting = programOf(gl, [LIGHT_VERTEX, LIGHT_FRAGMENT], LIGHT_UNIFORMS, {
      drawn: 2,
      notes: 3,
    });
    this.screen = programOf(gl, [SCREEN_VERTEX, SCREEN_FRAGMENT], SCREEN_UNIFORMS, {
      finished: 4,
    });
    this.portal = programOf(gl, [SCREEN_VERTEX, PORTAL_FRAGMENT], PORTAL_UNIFORMS, { beyond: 5 });
    this.nothing = gl.createVertexArray();

    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    // A depth and a facing are two numbers, so they take half the memory a colour does.
    for (const [unit, images, kept, given] of [
      [0, atlas.color, gl.RGBA8, gl.RGBA],
      [1, atlas.depth, gl.RG8, gl.RG],
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const kind = gl.TEXTURE_2D_ARRAY;
      gl.bindTexture(kind, gl.createTexture());
      const [width, height] = [images[0]?.width ?? 0, images[0]?.height ?? 0];
      gl.texStorage3D(kind, 1, kept, width, height + SPARE, images.length);
      for (const [page, image] of images.entries())
        gl.texSubImage3D(kind, 0, 0, 0, page, width, height, 1, given, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.enable(gl.DEPTH_TEST);
  }

  /** Match the canvas to the screen: about a dozen tiles across its shorter side. */
  resize(width: number, height: number, ratio: number): void {
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.zoom = Math.max(1, Math.round((Math.min(width, height) / 390) * ratio)) / DETAIL;
    this.makeRoom();
  }

  /** The off-screen canvases, at the size that is now wanted. */
  private makeRoom(): void {
    const { gl, canvas } = this;
    if (this.canvases) {
      const { plain, lit, textures, depth } = this.canvases;
      for (const frame of [plain, lit]) gl.deleteFramebuffer(frame);
      for (const texture of textures) gl.deleteTexture(texture);
      gl.deleteRenderbuffer(depth);
    }
    gl.deleteTexture(this.beyond);
    this.beyond = null;
    // One more than fits, for the camera may stand part of the way across a pixel.
    const size = (side: number) => Math.ceil(side / this.zoom) + 1;
    const [width, height] = [size(canvas.width), size(canvas.height)];
    const textures = [2, 3, 4].map((unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
      const filter = unit === 4 ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
      return texture;
    });
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, width, height);
    const frame = (onto: readonly (WebGLTexture | undefined)[]) => {
      const made = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, made);
      const { FRAMEBUFFER, DEPTH_STENCIL_ATTACHMENT, RENDERBUFFER } = gl;
      gl.framebufferRenderbuffer(FRAMEBUFFER, DEPTH_STENCIL_ATTACHMENT, RENDERBUFFER, depth);
      const slots = onto.map((texture, i) => {
        const slot = gl.COLOR_ATTACHMENT0 + i;
        gl.framebufferTexture2D(FRAMEBUFFER, slot, gl.TEXTURE_2D, texture ?? null, 0);
        return slot;
      });
      gl.drawBuffers(slots);
      return made;
    };
    const plain = frame(textures.slice(0, 2));
    const lit = frame(textures.slice(2));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.canvases = { plain, lit, textures, depth, width, height };
  }

  /** The world pixel at the view's top-left corner, when it is centred on a point. */
  corner(centerX: number, centerY: number): { x: number; y: number } {
    // To a pixel of the screen, or of the art if that is the smaller.
    const fine = Math.max(1, this.zoom);
    const snap = (v: number) => Math.round(v * fine) / fine;
    return {
      x: snap(centerX - this.canvas.width / this.zoom / 2),
      y: snap(centerY - this.canvas.height / this.zoom / 2),
    };
  }

  private copied: Atlas["extras"] = [];

  /** Sprites drawn since the game began, on their way to the graphics card. */
  private copyExtras(): void {
    const { gl } = this;
    const { extras } = this.atlas;
    if (extras === this.copied) return;
    this.copied = extras;
    // Rows of any length: by default each must be a multiple of four bytes.
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const { at, drawn } of extras) {
      const box = [at.u, at.v, at.page, at.width, at.height, 1] as const;
      const kind = gl.TEXTURE_2D_ARRAY;
      gl.activeTexture(gl.TEXTURE0);
      gl.texSubImage3D(kind, 0, ...box, gl.RGBA, gl.UNSIGNED_BYTE, drawn.rgba);
      gl.activeTexture(gl.TEXTURE1);
      const shape = new Uint8Array(drawn.depth.length * 2);
      for (const [i, depth] of drawn.depth.entries()) {
        shape[i * 2] = depth;
        shape[i * 2 + 1] = drawn.facing[i] ?? 0;
      }
      gl.texSubImage3D(kind, 0, ...box, gl.RG, gl.UNSIGNED_BYTE, shape);
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  /** For whoever has asked their tablet for less movement, the wind holds its breath. */
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly seen = new Map<Batch, Batch>();

  /** Send the part of a batch that is in view: most of the island never is. */
  private show(batch: Batch, view: View): Batch {
    let seen = this.seen.get(batch);
    if (!seen) {
      seen = new Batch();
      this.seen.set(batch, seen);
    }
    seen.takeVisible(batch, view);
    this.upload(seen);
    return seen;
  }

  private upload(batch: Batch): void {
    const { gl } = this;
    let array = this.arrays.get(batch);
    if (!array) {
      array = { vao: gl.createVertexArray(), buffer: gl.createBuffer() };
      this.arrays.set(batch, array);
      gl.bindVertexArray(array.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, array.buffer);
      for (const slot of [0, 1, 2]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, slot === 2 ? 3 : 4, gl.FLOAT, false, FLOATS * 4, slot * 16);
        gl.vertexAttribDivisor(slot, 1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, array.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, batch.data.subarray(0, batch.count * FLOATS), gl.DYNAMIC_DRAW);
  }

  private draw(
    batch: Batch,
    tint: readonly [number, number, number, number] = [0, 0, 0, 0],
    how: keyof SpritePrograms = "calm",
  ): void {
    const array = this.arrays.get(batch);
    if (!array || !batch.count) return;
    const { program, uniforms } = this.sprites[how];
    this.gl.useProgram(program);
    this.gl.uniform4f(uniforms.tint, ...tint);
    this.gl.bindVertexArray(array.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, batch.count);
  }

  /** Every pixel drawn so far, with the light that falls on it. */
  private light(scene: Scene, sky: Sky, camera: { x: number; y: number }, view: View): void {
    const { gl } = this;
    const { program, uniforms } = this.lighting;
    const { daylight, sunbeam } = sky;
    const [wide, high] = [view.right - view.left, view.bottom - view.top];
    gl.useProgram(program);
    gl.uniform2f(uniforms.camera, camera.x, camera.y);
    gl.uniform2f(uniforms.view, wide, high);
    gl.uniform3f(uniforms.sky, ...daylight.sky);
    gl.uniform3f(uniforms.key, ...daylight.key);
    const size = Math.hypot(...daylight.towards);
    const [x, y, z] = daylight.towards;
    gl.uniform3f(uniforms.towards, x / size, y / size, z / size);
    gl.uniform1f(uniforms.shine, daylight.lamps);
    gl.uniform1f(uniforms.lift, PEOPLE * daylight.lamps);

    const lamps = lampsIn([...scene.glints, ...scene.lamps], view, daylight.lamps, sky.wild);
    gl.uniform1i(uniforms.lampCount, lamps.length);
    if (lamps.length) {
      gl.uniform4fv(
        uniforms.lamps,
        lamps.flatMap((lamp) => [lamp.x, lamp.y, lamp.z, lamp.reach]),
      );
      const strength = (lamp: Lamp) => (lamp.wild ? sky.wild : daylight.lamps);
      gl.uniform3fv(
        uniforms.glows,
        lamps.flatMap((lamp) => lamp.color.map((c) => c * strength(lamp))),
      );
    }
    const beams = (sunbeam && scene.beams.slice(0, BEAMS)) || [];
    gl.uniform1i(uniforms.beamCount, beams.length);
    if (sunbeam && beams.length) {
      gl.uniform4fv(
        uniforms.beams,
        beams.flatMap(({ side, wall, along }) => [side, wall, along, 0]),
      );
      gl.uniform3f(uniforms.sun, ...sunbeam.towards);
      gl.uniform3f(uniforms.sunColor, ...sunbeam.color);
    }
    gl.bindVertexArray(this.nothing);
    const cells = Math.ceil(wide / CELL) * Math.ceil(high / CELL);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cells);
  }

  /** `now` is in seconds. */
  render(
    scene: Scene,
    corner: { x: number; y: number },
    now: number,
    sky: Sky,
    opening?: Opening,
  ): void {
    if (!opening) {
      this.paint(scene, corner, now, sky);
      return;
    }
    const { gl, canvases } = this;
    if (!canvases) return;
    const { width, height } = canvases;
    const [x, y] = [opening.x - Math.floor(corner.x), opening.y - Math.floor(corner.y)];
    const { size, widened, shift } = opening;
    const middle = { x, y: y - RAISED * size };
    // Far enough to reach the furthest corner, and take the rim out of sight.
    const whole =
      Math.hypot(Math.max(middle.x, width - middle.x), Math.max(middle.y, height - middle.y)) + 20;
    const radius = RADIUS * size + (whole - RADIUS * size) * widened;
    const [left, top] = [middle.x - radius, middle.y - radius].map((v) =>
      Math.max(0, Math.floor(v - 3)),
    ) as [number, number];
    const box = {
      ...{ x: left, y: top },
      width: Math.min(width, Math.ceil(middle.x + radius + 3)) - left,
      height: Math.min(height, Math.ceil(middle.y + radius + 3)) - top,
    };
    if (box.width <= 0 || box.height <= 0 || radius < 2) {
      this.paint(scene, corner, now, sky);
      return;
    }

    // First the other side, only as much of it as will be seen, and that is put by.
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(box.x, height - box.y - box.height, box.width, box.height);
    this.paint(scene, { x: corner.x + shift.x, y: corner.y + shift.y }, now, opening.sky, "aside");
    gl.disable(gl.SCISSOR_TEST);
    this.putBy(canvases, box);
    this.paint(
      scene,
      corner,
      now,
      sky,
      () => {
        const { program, uniforms } = this.portal;
        gl.useProgram(program);
        gl.uniform2f(uniforms.middle, middle.x, middle.y);
        gl.uniform1f(uniforms.radius, radius);
        gl.uniform1f(uniforms.foot, y);
        // Once she is through, nothing on this side stays in front of it.
        gl.uniform1f(uniforms.base, widened ? 16384 : opening.depth);
        gl.uniform1f(uniforms.high, height);
        gl.uniform1f(uniforms.time, this.calm.matches ? 0 : now);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(box.x, height - box.y - box.height, box.width, box.height);
        gl.bindVertexArray(this.nothing);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.SCISSOR_TEST);
      },
      widened > 0,
    );
  }

  /** Keep part of what is on the lit canvas. */
  private putBy({ lit, width, height }: Canvases, box: Box): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE5);
    if (!this.beyond) {
      this.beyond = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.beyond);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
      for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, lit);
    const up = height - box.y - box.height;
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, box.x, up, box.x, up, box.width, box.height);
  }

  /**
   * The view from one place. It is put on the screen, unless it is only wanted `"aside"`, on the
   * lit canvas. Otherwise `extra` is something more to draw in it: among the rest, or `over` it all.
   */
  private paint(
    scene: Scene,
    corner: { x: number; y: number },
    now: number,
    sky: Sky,
    extra?: "aside" | (() => void),
    over = false,
  ): void {
    const { gl, canvas, canvases, zoom } = this;
    if (!canvases) return;
    const { width, height } = canvases;
    const { daylight } = sky;
    // For most of the day the light changes nothing, and then there is no need to reckon it.
    const asDrawn = isPlain(sky);
    // Nor any to draw it anywhere but on the screen, if it is not to be enlarged.
    const atOnce = asDrawn && zoom === 1 && !extra;
    const onto = atOnce ? null : canvases.lit;
    this.copyExtras();
    const camera = { x: Math.floor(corner.x), y: Math.floor(corner.y) };
    const view = {
      left: camera.x,
      top: camera.y,
      right: camera.x + width,
      bottom: camera.y + height,
    };
    const still = this.show(scene.still, view);
    const things = this.show(scene.things, view);
    const thingShadows = this.show(scene.thingShadows, view);
    const halos = this.show(scene.halos, view);
    const shining = this.show(scene.shining, view);
    for (const batch of [
      scene.moving,
      scene.movingShadows,
      scene.followed,
      scene.glowing,
      scene.signs,
    ])
      this.upload(batch);
    // Off the screen there is a row more than fits; on it, that one goes below the bottom.
    gl.viewport(0, atOnce ? canvas.height - height : 0, width, height);
    const drawWith = (sprites: SpritePrograms) => {
      this.sprites = sprites;
      for (const { program, uniforms } of [sprites.calm, sprites.windy]) {
        gl.useProgram(program);
        gl.uniform2f(uniforms.camera, camera.x, camera.y);
        gl.uniform2f(uniforms.view, width, height);
        gl.uniform1f(uniforms.tick, Math.floor(now / 0.17));
        gl.uniform1f(uniforms.time, this.calm.matches ? 0 : now);
        gl.uniform1f(uniforms.person, 0);
      }
    };
    drawWith(asDrawn ? this.finished : this.noted);

    gl.bindFramebuffer(gl.FRAMEBUFFER, asDrawn ? onto : canvases.plain);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.clearBufferfv(gl.COLOR, 0, [...sky.beyond, 1]);
    if (!asDrawn) gl.clearBufferfv(gl.COLOR, 1, NOBODY);
    gl.clearBufferfi(gl.DEPTH_STENCIL, 0, 1, 0);
    this.draw(still);
    this.draw(things, undefined, "windy");
    gl.useProgram(this.sprites.calm.program);
    gl.uniform1f(this.sprites.calm.uniforms.person, 1);
    this.draw(scene.moving);
    this.draw(scene.followed);

    if (!asDrawn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, onto);
      gl.disable(gl.DEPTH_TEST);
      this.light(scene, sky, camera, view);
      gl.enable(gl.DEPTH_TEST);
      drawWith(this.finished);
    }

    // Nothing is lit from here on: it either shines, or is only a tint.
    this.draw(shining);
    this.draw(scene.glowing);
    if (typeof extra === "function" && !over) extra();

    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    // The stencil lets each pixel be darkened once, so crossing shadows make one shadow.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 255);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    // Only where the ground is exactly at the shadow's depth: it lies on the
    // level it was thrown on, and never hangs in the air past a cliff's edge.
    gl.depthFunc(gl.EQUAL);
    this.draw(thingShadows, [...SHADOW, daylight.shadow], "windy");
    gl.depthFunc(gl.LEQUAL);
    this.draw(scene.movingShadows, [...SHADOW, daylight.shadow]);
    gl.disable(gl.STENCIL_TEST);

    gl.depthFunc(gl.GREATER);
    this.draw(scene.followed, GHOST);

    if (daylight.lamps > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthFunc(gl.LEQUAL);
      this.draw(halos, [1, 0.72, 0.32, 0.16 * daylight.lamps]);
    }
    gl.disable(gl.BLEND);
    gl.depthFunc(gl.ALWAYS);
    this.draw(scene.signs);
    if (typeof extra === "function" && over) extra();

    if (atOnce || extra === "aside") return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(this.screen.program);
    gl.uniform2f(this.screen.uniforms.offset, corner.x - camera.x, corner.y - camera.y);
    gl.uniform1f(this.screen.uniforms.zoom, zoom);
    gl.uniform1f(this.screen.uniforms.tall, canvas.height);
    gl.bindVertexArray(this.nothing);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
  }
}
