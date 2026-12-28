// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * An eye to the telescope: the whole sky, to be dragged about and looked at.
 *
 * There is nothing to get right. Touch a star that belongs to something and the rest of it is
 * joined up, and what people saw in it comes out of the dark.
 */

import { words } from "../lang";
import {
  CONSTELLATIONS,
  type Constellation,
  Gaze,
  LONERS,
  type Star,
  WANDERERS,
  type Way,
  distanceTo,
  gazeAt,
  milkyWay,
  wayTo,
} from "../world/stars";
import type { Panels } from "./panel";

/** How much of the sky is seen at once, in degrees from the middle to the edge. */
const WIDE = 31;
/** How near a touch has to be, and how far a finger may slip and still be one. */
const NEAR = 3.5;
const SLIP = 9;
const [DARK, HAZE, BRIGHT] = ["#1b1c4b", "#2a2c68", "#393a80"];
const TINTS = ["#ffffff", "#fff3c9", "#cfe0ff", "#ffd9c2"];

interface Seen {
  way: Way;
  size: number;
  tint: string;
  beat: number;
}

const seen = ([hour, up, magnitude]: Star, i: number): Seen => ({
  way: wayTo(hour, up),
  size: Math.max(0.9, 5.4 - magnitude * 0.95),
  tint: TINTS[(i * 7) % TINTS.length] as string,
  beat: (i * 2.39) % 6.28,
});

/** The rest of them, too faint to matter, and the same every night. */
function dust(count: number): Seen[] {
  let state = 77;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => {
    // More of them along the milky way than anywhere else.
    const up = 2 * next() - 1;
    const round = next() * 24;
    const spread = (next() + next() - 1) * 16;
    const way =
      i % 3 ? wayTo(round, (Math.asin(up) * 180) / Math.PI) : milkyWay(round * 15, spread);
    return {
      way,
      size: 0.7 + next() ** 3 * 1.1,
      tint: TINTS[i % 4] as string,
      beat: next() * 6.28,
    };
  });
}

const FAINT = dust(1100);
const JOINED = CONSTELLATIONS.map(({ stars }) => Object.values(stars).map(seen));
const ALONE = LONERS.map(seen);
const numbers = (path: string) => path.replace("/", "").split(" ").map(Number);
/** Each figure's outlines, as ways, so that they turn with the sky they are part of. */
const FIGURES = CONSTELLATIONS.map((constellation) => {
  const gaze = gazeAt(constellation);
  return constellation.figure.map((path) => {
    const flat = numbers(path);
    const ways: Way[] = [];
    for (let i = 0; i < flat.length; i += 2) ways.push(gaze.at(flat[i] ?? 0, flat[i + 1] ?? 0));
    return { ways, closed: !path.startsWith("/") };
  });
});

const calledIn = (name: string): string => (words().stars as Record<string, string>)[name] ?? name;

/** The sky, until it is closed. `found` is what has been joined up, now and before. */
export function lookAtStars(panels: Panels, found: Set<string>): Promise<null> {
  return panels.sheet<never>(words().sheets.telescope, true, (sheet) => {
    sheet.classList.add("telescope");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", words().sheets.sky);
    sheet.append(canvas);
    const pen = canvas.getContext("2d");
    if (!pen) return undefined;
    panels.note(words().game.lookAround);

    // It starts at the first that has not been found, a little off, so there is some looking to do.
    const first = CONSTELLATIONS.find((c) => !found.has(c.name)) ?? CONSTELLATIONS[0];
    const start = gazeAt(first as Constellation).middle;
    let hour = (Math.atan2(start[1], start[0]) * 12) / Math.PI;
    let up = (Math.asin(start[2]) * 180) / Math.PI;
    /** When each was joined up, for the pen to follow; those from before, long ago. */
    const since = new Map([...found].map((name) => [name, -100]));
    let named: { name: string; way: Way; at: number } | null = null;
    let shooting = { at: 3, from: 0 };
    let clock = 0;
    let before = 0;
    let gaze = new Gaze(hour, up);

    const turn = (across: number, high: number) => {
      hour += across / 15 / Math.max(0.25, Math.cos((up * Math.PI) / 180));
      up = Math.max(-48, Math.min(84, up + high));
      gaze = new Gaze(hour, up);
    };
    /** Degrees to a pixel of the page. */
    const degrees = () => (WIDE * 2) / canvas.clientWidth;

    const touch = (x: number, y: number) => {
      for (const { name, ...at } of WANDERERS) {
        const way = wayTo(at.hour, at.up);
        const spot = gaze.see(way);
        if (spot && Math.hypot(spot[0] - x, spot[1] - y) < NEAR) {
          named = { name, way, at: clock };
          return;
        }
      }
      const near = CONSTELLATIONS.map((it) => ({ it, off: distanceTo(it, gaze, x, y) }));
      const best = near.reduce((a, b) => (b.off < a.off ? b : a));
      if (best.off > NEAR) return;
      found.add(best.it.name);
      since.set(best.it.name, clock);
    };

    let held: { x: number; y: number; moved: number } | null = null;
    canvas.onpointerdown = (event) => {
      canvas.setPointerCapture(event.pointerId);
      held = { x: event.clientX, y: event.clientY, moved: 0 };
    };
    canvas.onpointermove = (event) => {
      if (!held) return;
      const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
      held = { x: event.clientX, y: event.clientY, moved: held.moved + Math.hypot(dx, dy) };
      if (held.moved > SLIP) turn(dx * degrees(), dy * degrees());
    };
    canvas.onpointercancel = () => {
      held = null;
    };
    canvas.onpointerup = (event) => {
      if (held && held.moved <= SLIP) {
        const box = canvas.getBoundingClientRect();
        const x = event.clientX - box.left - box.width / 2;
        const y = event.clientY - box.top - box.height / 2;
        touch(x * degrees(), -y * degrees());
      }
      held = null;
    };

    const draw = (now: number) => {
      if (!canvas.isConnected) return;
      requestAnimationFrame(draw);
      clock += before ? Math.min(0.1, (now - before) / 1000) : 0;
      before = now;
      const size = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio));
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const scale = size / 2 / WIDE;
      // What is drawn is as big as on a lens 640 wide, whatever this one is.
      const unit = size / 640;
      const spot = (way: Way): readonly [number, number] | null => {
        const at = gaze.see(way);
        return at && [size / 2 + at[0] * scale, size / 2 - at[1] * scale];
      };
      const inside = ([x, y]: readonly [number, number], by = 0) =>
        Math.hypot(x - size / 2, y - size / 2) < size / 2 + by;

      pen.fillStyle = DARK;
      pen.fillRect(0, 0, size, size);
      for (const [color, wide] of [
        [HAZE, 1],
        [BRIGHT, 0.5],
      ] as const) {
        pen.fillStyle = color;
        pen.beginPath();
        for (let i = 0; i < 360; i += 3) {
          const way = milkyWay(i, Math.sin(i * 0.21) * 2.4 + Math.sin(i * 0.57) * 1.5);
          const at = spot(way);
          const r = (6.5 + Math.sin(i * 0.4) * 1.6 + Math.cos(i / 57.3) * 2) * wide * scale;
          if (!at || !inside(at, r)) continue;
          pen.moveTo(at[0] + r, at[1]);
          pen.arc(at[0], at[1], r, 0, 7);
        }
        pen.fill();
      }

      const star = ({ way, size: big, tint, beat }: Seen, glow = 0) => {
        const at = spot(way);
        if (!at || !inside(at, 9)) return;
        const r = big * unit * (1 + 0.13 * Math.sin(clock * 2.2 + beat)) * (1 + glow);
        pen.fillStyle = tint;
        pen.beginPath();
        if (big < 2.2) pen.arc(at[0], at[1], r, 0, 7);
        // Four points, and a waist between them.
        else
          for (let i = 0; i < 8; i++) {
            const far = i % 2 ? r * 0.75 : r * 2.1;
            const a = (i * Math.PI) / 4;
            pen.lineTo(at[0] + Math.cos(a) * far, at[1] + Math.sin(a) * far);
          }
        pen.fill();
      };
      for (const it of FAINT) star(it);

      for (const [n, { name, stars, lines }] of CONSTELLATIONS.entries()) {
        const age = clock - (since.get(name) ?? Number.POSITIVE_INFINITY);
        if (age < 0) continue;
        // The picture comes once the lines are there.
        const shown = Math.max(0, Math.min(1, (age - 1.1) / 0.9));
        for (const { ways, closed } of shown ? (FIGURES[n] ?? []) : []) {
          const points = ways.flatMap((way) => {
            const at = spot(way);
            return at ? [at] : [];
          });
          if (points.length < ways.length || !points.some((at) => inside(at))) continue;
          if (points.length === 1) {
            pen.globalAlpha = shown;
            disc(pen, ...(points[0] as [number, number]), 3.4 * unit, "#dfe6ff");
            pen.globalAlpha = 1;
            continue;
          }
          smooth(pen, points, closed);
          pen.fillStyle = "#8fa4ff";
          pen.globalAlpha = 0.2 * shown;
          if (closed) pen.fill();
          pen.globalAlpha = 0.75 * shown;
          pen.strokeStyle = "#a9b8ff";
          pen.lineWidth = 2 * unit;
          pen.stroke();
          pen.globalAlpha = 1;
        }
        pen.strokeStyle = "#ffd76a";
        pen.lineWidth = 2.6 * unit;
        pen.lineCap = pen.lineJoin = "round";
        for (const line of lines) {
          const points = [...line].map((key) => {
            const [h, high] = stars[key] as Star;
            return spot(wayTo(h, high));
          });
          // As much of it as the pen has got to.
          const upTo = Math.min(1, age / 1.1) * (points.length - 1);
          pen.beginPath();
          for (let i = 0; i < upTo; i++) {
            const [a, b] = [points[i], points[i + 1]];
            if (!a || !b) continue;
            const t = Math.min(1, upTo - i);
            pen.moveTo(...a);
            pen.lineTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
          }
          pen.stroke();
        }
      }

      for (const it of ALONE) star(it);
      for (const [n, stars] of JOINED.entries()) {
        const { name } = CONSTELLATIONS[n] as Constellation;
        const age = clock - (since.get(name) ?? Number.NEGATIVE_INFINITY);
        // Those not found yet swell a little, one after another: here is something.
        const hint = found.has(name) ? 0 : Math.max(0, Math.sin(clock * 1.1 - n * 1.7)) ** 6 * 0.45;
        for (const it of stars) star(it, age < 1.5 ? 0.6 * Math.sin((age / 1.5) * Math.PI) : hint);
      }

      for (const { name, ...where } of WANDERERS) {
        const at = spot(wayTo(where.hour, where.up));
        if (at && inside(at, 60)) (name === "Moon" ? moon : saturn)(pen, at[0], at[1], unit);
      }

      // Now and then one falls.
      const fallen = (clock - shooting.at) / 0.8;
      if (fallen > 1) shooting = { at: clock + 5 + Math.random() * 7, from: Math.random() };
      else if (fallen > 0) {
        const [x, y] = [(0.15 + 0.6 * shooting.from) * size, (0.12 + 0.3 * shooting.from) * size];
        const [far, tail] = [fallen * size * 0.3, Math.max(0, fallen - 0.3) * size * 0.3];
        pen.strokeStyle = "#ffffff";
        pen.lineWidth = 3 * unit * (1 - fallen * 0.6);
        pen.beginPath();
        pen.moveTo(x + tail, y + tail * 0.55);
        pen.lineTo(x + far, y + far * 0.55);
        pen.stroke();
      }

      const label = (name: string, way: Way, lower: number, strength: number) => {
        const at = spot(way);
        if (!at || strength <= 0) return;
        pen.globalAlpha = Math.min(1, strength);
        pen.font = `700 ${Math.max(22 * unit, (15 * size) / canvas.clientWidth)}px ${getComputedStyle(canvas).fontFamily}`;
        pen.textAlign = "center";
        pen.lineWidth = 6 * unit;
        pen.strokeStyle = DARK;
        pen.fillStyle = "#fff3c9";
        pen.strokeText(name, at[0], at[1] + lower);
        pen.fillText(name, at[0], at[1] + lower);
        pen.globalAlpha = 1;
      };
      for (const [n, constellation] of CONSTELLATIONS.entries()) {
        const age = clock - (since.get(constellation.name) ?? Number.POSITIVE_INFINITY);
        const lowest = LOWEST[n];
        if (lowest) label(calledIn(constellation.name), lowest, 26 * unit, age - 1.4);
      }
      if (named) label(calledIn(named.name), named.way, 58 * unit, 3.5 - (clock - named.at));
    };
    requestAnimationFrame(draw);

    return (key) => {
      const [x, y] = {
        ArrowLeft: [4, 0],
        ArrowRight: [-4, 0],
        ArrowUp: [0, 4],
        ArrowDown: [0, -4],
      }[key] ?? [0, 0];
      turn(x ?? 0, y ?? 0);
    };
  }) as Promise<null>;
}

/** Under each, where its name is written. */
const LOWEST = CONSTELLATIONS.map((constellation) => {
  const flat = constellation.figure.flatMap(numbers);
  const lowest = Math.min(...flat.filter((_, i) => i % 2));
  return gazeAt(constellation).at(0, lowest);
});

/** A line that bends through all of the points. */
function smooth(
  pen: CanvasRenderingContext2D,
  points: readonly (readonly [number, number])[],
  closed: boolean,
): void {
  const at = (i: number) =>
    (closed
      ? points[(i + points.length) % points.length]
      : points[Math.max(0, Math.min(points.length - 1, i))]) as readonly [number, number];
  pen.beginPath();
  pen.moveTo(...at(0));
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const [x1, y1] = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const [x2, y2] = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6];
    pen.bezierCurveTo(x1, y1, x2, y2, c[0], c[1]);
  }
  if (closed) pen.closePath();
}

const disc = (pen: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  pen.fillStyle = color;
  pen.beginPath();
  pen.arc(x, y, r, 0, 7);
  pen.fill();
};

function moon(pen: CanvasRenderingContext2D, x: number, y: number, unit: number): void {
  disc(pen, x, y, 34 * unit, "#fff3c9");
  for (const [dx, dy, r] of [
    [-12, -9, 8],
    [9, -14, 5],
    [12, 7, 9],
    [-8, 13, 6],
    [-22, 5, 4],
    [1, 0, 3],
  ] as const) {
    disc(pen, x + dx * unit, y + dy * unit, r * unit, "#d9c48f");
    disc(pen, x + (dx + 1.2) * unit, y + (dy + 1.2) * unit, r * 0.8 * unit, "#e8d7a6");
  }
}

function saturn(pen: CanvasRenderingContext2D, x: number, y: number, unit: number): void {
  const ring = (from: number, to: number) => {
    for (const [r, color] of [
      [36, "#e0b070"],
      [28, "#fff0c4"],
    ] as const) {
      pen.strokeStyle = color;
      pen.lineWidth = 6 * unit;
      pen.lineCap = "butt";
      pen.beginPath();
      pen.ellipse(x, y, r * unit, r * 0.3 * unit, -0.35, from, to);
      pen.stroke();
    }
  };
  ring(Math.PI, Math.PI * 2);
  disc(pen, x, y, 19 * unit, "#f2b866");
  pen.save();
  pen.beginPath();
  pen.arc(x, y, 19 * unit, 0, 7);
  pen.clip();
  pen.translate(x, y);
  pen.rotate(-0.35);
  pen.fillStyle = "#ffdb9a";
  pen.fillRect(-20 * unit, -10 * unit, 40 * unit, 5 * unit);
  pen.fillRect(-20 * unit, 7 * unit, 40 * unit, 5 * unit);
  pen.restore();
  ring(0, Math.PI);
}
