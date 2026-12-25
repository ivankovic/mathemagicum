// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Draws sprites that know how far away each of their pixels is.
 *
 * Isometric games usually sort sprites back to front, and there is always a
 * pair with no right order: somebody on a cliff edge, a cottage with someone
 * at its corner. Here each pixel carries its own depth and the graphics card's
 * depth buffer settles it, so nothing is ever sorted.
 */

import { DETAIL } from "../world/iso";
import { type Atlas, SPARE, type Sprite } from "./atlas";

const FLOATS = 8;
/** A sprite's page goes to the graphics card inside its `v`, as so many of these. */
const PAGE = 8192;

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
  add(sprite: Sprite, x: number, y: number, depth: number, frame?: number): void {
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
      if (x > view.right || y > view.bottom) continue;
      if (x + (data[at + 6] as number) < view.left || y + (data[at + 7] as number) < view.top)
        continue;
      const to = this.count++ * FLOATS;
      for (let i = 0; i < FLOATS; i++) this.data[to + i] = data[at + i] as number;
    }
  }
}

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 place;  // x, y, depth, frames: less than none for a mirror
layout(location = 1) in vec4 source; // u, v and page, width, height
uniform vec2 camera;
uniform vec2 view;
uniform float tick;
out vec2 texel;
flat out float base;
flat out int page;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 at = (place.xy + corner * source.zw - camera) / view * 2.0 - 1.0;
  gl_Position = vec4(at.x, -at.y, 0.0, 1.0);
  page = int(source.y / ${PAGE}.0);
  texel = vec2(source.x, mod(source.y, ${PAGE}.0)) + vec2(place.w < 0.0 ? 1.0 - corner.x : corner.x, corner.y) * source.zw
    + vec2(mod(tick, abs(place.w)) * source.z, 0.0);
  base = place.z;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray colors;
uniform sampler2DArray depths;
uniform vec4 tint; // alpha 0 keeps the sprite's own colours
uniform vec3 light;
in vec2 texel;
flat in float base;
flat in int page;
out vec4 color;
void main() {
  ivec3 at = ivec3(floor(texel), page);
  vec4 own = texelFetch(colors, at, 0);
  if (own.a < 0.5) discard;
  float away = floor(texelFetch(depths, at, 0).r * 255.0 + 0.5) - 128.0;
  gl_FragDepth = 1.0 - (base + away + 512.0) / 16384.0;
  color = tint.a > 0.0 ? tint : vec4(own.rgb * light, 1.0);
}`;

export const SEA = [0x4a / 255, 0xa3 / 255, 0xc8 / 255] as const;
const SHADOW = [0.09, 0.07, 0.25, 0.3] as const;
const GHOST = [0.86, 0.8, 1, 0.5] as const;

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
  /** Pools of lamplight, only there after dark. */
  lamps: Batch;
  /** Runes, bubbles and marks: over everything, and as bright at night as by day. */
  signs: Batch;
}

export interface Sky {
  light: readonly [number, number, number];
  /** What is seen where there is nothing. */
  beyond: readonly [number, number, number];
  /** How brightly the lamps burn, 0 to 1. */
  lamps: number;
}

export class Renderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly uniforms: Record<
    "camera" | "view" | "tick" | "tint" | "light",
    WebGLUniformLocation | null
  >;
  private readonly arrays = new Map<Batch, { vao: WebGLVertexArrayObject; buffer: WebGLBuffer }>();
  /** How many device pixels one art pixel is: a whole number, or a half more. */
  zoom = 1;
  /**
   * Art is only ever drawn at a whole multiple of its size, or some of its
   * pixels would come out wider than others. When the zoom is not one, it is
   * drawn at the next one up, off the screen, and shrunk to fit.
   */
  private whole = 1;
  private drawn: { frame: WebGLFramebuffer; width: number; height: number } | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly atlas: Atlas,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, stencil: true });
    if (!gl) throw new Error("this browser has no WebGL 2");
    this.gl = gl;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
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
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    this.uniforms = {
      camera: uniform("camera"),
      view: uniform("view"),
      tick: uniform("tick"),
      tint: uniform("tint"),
      light: uniform("light"),
    };
    gl.uniform1i(uniform("colors"), 0);
    gl.uniform1i(uniform("depths"), 1);

    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    // A depth is one number, so it takes a quarter of the memory a colour does.
    for (const [unit, images, kept, given] of [
      [0, atlas.color, gl.RGBA8, gl.RGBA],
      [1, atlas.depth, gl.R8, gl.RED],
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
    this.whole = Math.ceil(this.zoom);
    this.makeRoom();
  }

  private readonly buffers: WebGLRenderbuffer[] = [];

  /** Somewhere off the screen to draw, if it is needed. */
  private makeRoom(): void {
    const { gl, canvas } = this;
    if (this.drawn) gl.deleteFramebuffer(this.drawn.frame);
    for (const buffer of this.buffers.splice(0)) gl.deleteRenderbuffer(buffer);
    this.drawn = null;
    if (this.whole === this.zoom) return;
    const size = (side: number) => Math.ceil((side / this.zoom) * this.whole);
    const [width, height] = [size(canvas.width), size(canvas.height)];
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    for (const [format, attachment] of [
      [gl.RGBA8, gl.COLOR_ATTACHMENT0],
      [gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT],
    ] as const) {
      const buffer = gl.createRenderbuffer();
      this.buffers.push(buffer);
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorage(gl.RENDERBUFFER, format, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.drawn = { frame, width, height };
  }

  /** The world pixel at the view's top-left corner, when it is centred on a point. */
  corner(centerX: number, centerY: number): { x: number; y: number } {
    const snap = (v: number) => Math.round(v * this.whole) / this.whole;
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
      gl.texSubImage3D(kind, 0, ...box, gl.RED, gl.UNSIGNED_BYTE, drawn.depth);
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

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
      for (const slot of [0, 1]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, FLOATS * 4, slot * 16);
        gl.vertexAttribDivisor(slot, 1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, array.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, batch.data.subarray(0, batch.count * FLOATS), gl.DYNAMIC_DRAW);
  }

  private draw(batch: Batch, tint: readonly [number, number, number, number] = [0, 0, 0, 0]): void {
    const array = this.arrays.get(batch);
    if (!array || !batch.count) return;
    this.gl.uniform4f(this.uniforms.tint, ...tint);
    this.gl.bindVertexArray(array.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, batch.count);
  }

  render(scene: Scene, camera: { x: number; y: number }, tick: number, sky: Sky): void {
    const { gl, uniforms, canvas, drawn, whole } = this;
    const { width, height } = drawn ?? canvas;
    this.copyExtras();
    const view = {
      left: camera.x,
      top: camera.y,
      right: camera.x + width / whole,
      bottom: camera.y + height / whole,
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, drawn?.frame ?? null);
    const still = this.show(scene.still, view);
    const things = this.show(scene.things, view);
    const thingShadows = this.show(scene.thingShadows, view);
    const lamps = this.show(scene.lamps, view);
    const shining = this.show(scene.shining, view);
    for (const batch of [scene.moving, scene.movingShadows, scene.followed, scene.signs])
      this.upload(batch);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uniforms.camera, camera.x, camera.y);
    gl.uniform2f(uniforms.view, width / whole, height / whole);
    gl.uniform1f(uniforms.tick, tick);

    gl.uniform3f(uniforms.light, ...sky.light);
    const [r, g, b] = sky.beyond.map((c, i) => c * (sky.light[i] ?? 1)) as [number, number, number];
    gl.clearColor(r, g, b, 1);

    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.draw(still);
    this.draw(things);
    this.draw(scene.moving);
    this.draw(scene.followed);
    gl.uniform3f(uniforms.light, 1, 1, 1);
    this.draw(shining);
    gl.uniform3f(uniforms.light, ...sky.light);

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
    this.draw(thingShadows, SHADOW);
    gl.depthFunc(gl.LEQUAL);
    this.draw(scene.movingShadows, SHADOW);
    gl.disable(gl.STENCIL_TEST);

    gl.depthFunc(gl.GREATER);
    this.draw(scene.followed, GHOST);

    if (sky.lamps > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthFunc(gl.LEQUAL);
      this.draw(lamps, [1, 0.72, 0.32, 0.2 * sky.lamps]);
    }
    gl.disable(gl.BLEND);
    gl.depthFunc(gl.ALWAYS);
    gl.uniform3f(uniforms.light, 1, 1, 1);
    this.draw(scene.signs);

    if (!drawn) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drawn.frame);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(
      0,
      0,
      width,
      height,
      0,
      0,
      canvas.width,
      canvas.height,
      gl.COLOR_BUFFER_BIT,
      gl.LINEAR,
    );
  }
}
