// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Following something through in your head before it is built. Reading a program and
 * knowing what it will do is the better half of learning to write one.
 *
 * There are two sorts: which flowers does the light come to, and what has the spirit
 * done by the end. The boards of the first are run on the very rules that the garden
 * goes by, so what is learnt here is true out there.
 */

import type { Bud } from "../game/tree";
import { isThing } from "../game/tree";
import { aboutOf, words } from "../lang";
import { type Charm, type CharmName, Charms, type Ray, WAYS, glows } from "../world/charms";
import { FRONT } from "../world/room";
import type { Card } from "../world/spirits";
import { World } from "../world/world";
import { BLUE, FAINT, GOLD, INK, type Question, box, dot, text } from "./question";
import { CROPS, type Crop, type Rng, between } from "./spellbook";

/** A sprite in the middle of a point, as big as said: an SVG image. */
export type Picture = (name: string, x: number, y: number, size: number) => string;

const pick = <T>(from: readonly T[], rng: Rng): T => from[between(rng, 0, from.length - 1)] as T;

export function traceQuestion(bud: Bud, rung: number, rng: Rng, picture: Picture): Question {
  if (bud === "wait" || bud === "flip") return lightQuestion("touch", rung, rng, picture, bud);
  return isThing(bud) && bud !== "spirit"
    ? lightQuestion(bud, rung, rng, picture)
    : cardQuestion(bud as Told, rung, rng, picture);
}

// ------------------------------------------------------------ light

export interface Board {
  cols: number;
  rows: number;
  charms: Charm[];
  rays: Ray[];
  /** How many of the flowers are lit. */
  lit: number;
  /** Whether the thing asked about makes any difference to that. */
  matters?: boolean;
}

const FLOWER = "skylily";

/** Run the light on a board until nothing changes; null if it never stops changing. */
function run(cols: number, rows: number, pieces: readonly Partial<Charm>[]): Board | null {
  const world = new World(Math.max(cols, rows));
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) world.setTile(x, y, { kind: "land", level: 1 });
  const light = new Charms(world);
  for (const { name = "bloom", x = 0, y = 0, turn = 0, on = false } of pieces) {
    const charm = light.place(name, x, y, turn);
    if (charm) charm.on = on;
  }
  let before = "";
  for (let i = 0; i < 14; i++) {
    light.step();
    const now = light.rays.map((r) => `${r.x},${r.y},${r.turn}`).join(" ");
    if (now === before) {
      const charms = [...light.all];
      const lit = charms.filter((c) => c.name === FLOWER && c.lit.size).length;
      return { cols, rows, charms, rays: light.rays, lit };
    }
    before = now;
  }
  return null;
}

/** How many flowers there are, what sends light, how much of the thing asked about, and mirrors. */
const BOARDS = [
  { cols: 5, rows: 4, flowers: 3, sources: 2, asked: 1, mirrors: 0 },
  { cols: 5, rows: 4, flowers: 3, sources: 2, asked: 1, mirrors: 1 },
  { cols: 6, rows: 4, flowers: 4, sources: 3, asked: 2, mirrors: 1 },
  { cols: 6, rows: 5, flowers: 5, sources: 3, asked: 2, mirrors: 2 },
  { cols: 7, rows: 5, flowers: 6, sources: 4, asked: 3, mirrors: 3 },
] as const;

/**
 * A board on which the thing asked about makes a difference to the answer. They are
 * dealt out at random until there is one, which there nearly always soon is.
 */
export function boardFor(asked: Exclude<CharmName, "spirit">, rung: number, rng: Rng): Board {
  const size = BOARDS[rung] ?? BOARDS[0];
  const { cols, rows } = size;
  let best: Board | null = null;
  for (let tries = 0; tries < 1500; tries++) {
    const cells = new Set<number>();
    const deal = (name: CharmName, on = false): Partial<Charm> => {
      let cell = 0;
      do cell = between(rng, 0, cols * rows - 1);
      while (cells.has(cell));
      cells.add(cell);
      const turn = between(rng, 0, WAYS[name] - 1);
      return { name, x: cell % cols, y: Math.floor(cell / cols), turn, on };
    };
    /** One that shines at another piece, from somewhere in line with it. */
    const aim = (at: Partial<Charm>, side: number): Partial<Charm> | null => {
      const { x: dx, y: dy } = FRONT[side] as { x: number; y: number };
      const far = between(rng, 1, 3);
      const [x, y] = [(at.x ?? 0) + dx * far, (at.y ?? 0) + dy * far];
      const cell = x + y * cols;
      if (x < 0 || y < 0 || x >= cols || y >= rows || cells.has(cell)) return null;
      cells.add(cell);
      return { name: "bloom", x, y, turn: (side + 2) % 4 };
    };
    const own = asked === "bloom" || asked === FLOWER ? [] : Array(size.asked).fill(asked);
    const mine: Partial<Charm>[] = own.map((name: CharmName) => deal(name, rng() < 0.6));
    // Whatever needs light has some sent to it, or it would be waiting for it for ever.
    const sides = asked === "crystal" ? 2 : asked === "mirror" || asked === "prism" ? 1 : 0;
    const sent = mine.slice(0, 1).flatMap((piece) => {
      const from = between(rng, 0, 3);
      return Array.from({ length: sides }, (_, i) =>
        aim(piece, (from + i * between(rng, 1, 3)) % 4),
      ).flatMap((bloom) => bloom ?? []);
    });
    const pieces = [
      ...mine,
      ...sent,
      ...Array.from({ length: size.mirrors }, () => deal("mirror")),
      ...Array.from({ length: Math.max(0, size.sources - sent.length) }, () => deal("bloom")),
      ...Array.from({ length: size.flowers }, () => deal(FLOWER)),
    ];
    const board = run(cols, rows, pieces);
    if (!board?.lit) continue;
    best ??= board;
    if (!own.length) {
      if (board.lit < size.flowers) return { ...board, matters: true };
      continue;
    }
    const without = run(cols, rows, pieces.slice(1));
    // Taken away, it must be missed: some flower would be otherwise than it is.
    const glowing = (b: Board) =>
      b.charms.flatMap((c) => (c.name === FLOWER && c.lit.size ? `${c.x},${c.y}` : []));
    const before = glowing(board);
    const matters =
      without && before.some((at) => !glowing(without).includes(at)) && asked !== "touch"
        ? true
        : asked === "touch" && pieces.slice(0, size.asked).some((p) => p.on);
    if (matters && board.lit < size.flowers) return { ...board, matters };
  }
  return (
    best ??
    (run(cols, rows, [
      { name: "bloom", x: 0, y: 0, turn: 1 },
      { name: FLOWER, x: 3, y: 0 },
    ]) as Board)
  );
}

const CELL = 46;

function lightQuestion(
  asked: Exclude<CharmName, "spirit">,
  rung: number,
  rng: Rng,
  picture: Picture,
  /** What it is asked for, if that is a card and not the thing itself. */
  about: Bud = asked,
): Question {
  const board = boardFor(asked, rung, rng);
  const { cols, rows, charms, rays } = board;
  const left = 180 - (cols * CELL) / 2;
  const at = (x: number, y: number) => [left + (x + 0.5) * CELL, 6 + (y + 0.5) * CELL] as const;
  const question: Question = {
    answers: [board.lit],
    width: 360,
    height: rows * CELL + 66,
    say: ({ tries }) =>
      tries ? words().trace.lightHint : `${aboutOf(about)} ${words().trace.light}`,
    draw(view) {
      let out = "";
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const [cx, cy] = at(x, y);
          const fill = (x + y) % 2 ? "#cfe6a8" : "#c2dd98";
          out += `<rect x="${cx - CELL / 2}" y="${cy - CELL / 2}" width="${CELL}" height="${CELL}" fill="${fill}"/>`;
        }
      // The light is followed a little further each time, and to its end once that is known.
      const shown = view.solved ? rays : rays.slice(0, Math.min(rays.length - 3, view.tries * 6));
      for (const { x, y, turn } of shown) {
        const [cx, cy] = at(x, y);
        const { x: dx, y: dy } = FRONT[turn] ?? { x: 0, y: 0 };
        out += `<path d="M${cx} ${cy}l${(dx * CELL) / 2} ${(dy * CELL) / 2}" stroke="#ffb300" stroke-width="7" stroke-linecap="round"/>`;
      }
      for (const charm of charms) {
        const { name, x, y, turn, on } = charm;
        const [cx, cy] = at(x, y);
        if (name === "mirror") {
          const [a, b] = turn ? [15, -15] : [15, 15];
          out += `<path d="M${cx - a} ${cy - b}l${a * 2} ${b * 2}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M${cx - a} ${cy - b}l${a * 2} ${b * 2}" stroke="#d8f0fa" stroke-width="4.5" stroke-linecap="round"/>`;
          continue;
        }
        const open =
          name === "touch" ? on : name === "bloom" || (view.solved > 0 && glows(charm, true));
        out += picture(`charm.${name}.0${open ? ".on" : ""}`, cx, cy, 38);
        if (name === FLOWER || name === "prism") continue;
        const { x: dx, y: dy } = FRONT[turn] ?? { x: 0, y: 0 };
        const color = name === "touch" && !on ? "#8d8798" : INK;
        out += `<path d="M${cx + dx * 13 - dy * 6 - dx * 1} ${cy + dy * 13 + dx * 6 - dy}l${dx * 8 + dy * 6} ${dy * 8 - dx * 6}l${-dx * 8 + dy * 6} ${-dy * 8 - dx * 6}z" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
      }
      const y = rows * CELL + 38;
      return out + picture("charm.skylily.0.on", 128, y - 2, 44) + box(question, view, 0, 192, y);
    },
  };
  return question;
}

// ------------------------------------------------------------ cards

type Told = "spirit" | "sow" | "grow" | "repeat" | "if";

/** One thing the spirit comes to, and what it does for each box. */
export interface Step {
  sprite: string;
  crop: Crop;
  stage: number;
  box: number;
  worth: number;
}

/** How many things it comes to, by how hard the sums are. */
const LENGTHS = [5, 6, 8, 10, 12] as const;

export function storyOf(told: Told, rung: number, rng: Rng) {
  const count = LENGTHS[rung] ?? LENGTHS[0];
  const crop = pick(CROPS, rng);
  const step = (what: Crop, stage: number, box: number, worth: number): Step => ({
    ...{ sprite: stage === 2 ? `icon.${what}` : `crop.${what}.${stage}` },
    ...{ crop: what, stage, box, worth },
  });
  /** Things in a row, with at least two of the one that matters and one that is not it. */
  const row = () => {
    const line: Crop[] = Array.from({ length: count }, () => pick(CROPS, rng));
    const other = pick(
      CROPS.filter((c) => c !== crop),
      rng,
    );
    const start = between(rng, 0, count - 1);
    for (const [i, what] of [crop, other, crop].entries()) line[(start + i) % count] = what;
    return line;
  };
  const home: Card = { do: "home" };
  switch (told) {
    case "spirit":
      return {
        program: [{ do: "pick", what: crop }, home] as Card[],
        steps: row().map((what) => step(what, 2, 0, what === crop ? 1 : 0)),
        boxes: ["icon.spirit"],
      };
    case "sow":
      return {
        program: [{ do: "pick", what: crop }, { do: "sow" }] as Card[],
        steps: row().map((what) => step(what, 2, 0, what === crop ? 2 : 0)),
        boxes: [`crop.${crop}.0`],
      };
    case "grow":
      return {
        program: [{ do: "grow" }] as Card[],
        steps: Array.from({ length: count }, () => {
          const stage = between(rng, 0, 2);
          return step(crop, stage, 0, 2 - stage);
        }),
        boxes: ["card.grow"],
      };
    case "repeat": {
      const times = between(rng, 2, rung > 1 ? 5 : 3);
      return {
        program: [
          { do: "pick", what: crop },
          { do: "sow" },
          { do: "repeat", times },
          { do: "grow" },
        ] as Card[],
        // Once round for each that it can pick, and the last card so many times in each.
        steps: Array.from({ length: Math.min(count, 9) }, () => step(crop, 2, 0, times)),
        boxes: ["card.grow"],
      };
    }
    case "if":
      return {
        program: [
          { do: "pick", what: null },
          { do: "if", what: crop },
          home,
          { do: "sow" },
        ] as Card[],
        steps: row().map((what) => step(what, 2, what === crop ? 0 : 1, 1)),
        boxes: ["icon.spirit", "card.sow"],
      };
  }
}

/** The two pictures on a card: what it does, and what to. */
export function faceOf(card: Card): { main: string; small?: string; number?: number } {
  if (card.do === "repeat") return { main: "card.repeat", number: card.times };
  if (card.do === "pick" || card.do === "if") {
    const small = card.what === "light" ? "card.wait" : card.what && `icon.${card.what}`;
    return { main: `card.${card.do}`, ...(small && { small }) };
  }
  // The stone itself, for what is done to a stone.
  if (card.do === "home") return { main: "icon.spirit" };
  if (card.do === "flip") return { main: "icon.touch", small: "hand" };
  return { main: `card.${card.do}` };
}

/** What each box counts, by the picture beside it. */
const ASKS: Record<string, "home" | "grow" | "sow"> = {
  "icon.spirit": "home",
  "card.grow": "grow",
  "card.sow": "sow",
};

const ACROSS = 6;

function cardQuestion(told: Told, rung: number, rng: Rng, picture: Picture): Question {
  const { program, steps, boxes } = storyOf(told, rung, rng);
  const rows = Math.ceil(steps.length / ACROSS);
  const top = 78;
  const below = top + 14 + rows * 56;
  const colors = [GOLD, BLUE];
  const question: Question = {
    answers: boxes.map((_, i) => steps.reduce((n, s) => n + (s.box === i ? s.worth : 0), 0)),
    width: 360,
    height: below + 52,
    say({ solved, tries }) {
      const { trace } = words();
      if (tries) return trace.cardsHint;
      const asks = told === "sow" ? trace.seeds : trace[ASKS[boxes[solved] ?? ""] ?? "sow"];
      return solved ? asks : `${aboutOf(told)} ${asks}`;
    },
    draw(view) {
      let out = "";
      const left = 180 - program.length * 27 - 14;
      for (const [i, card] of program.entries()) {
        const x = left + 27 + i * 54;
        const { main, small, number } = faceOf(card);
        out += `<rect x="${x - 23}" y="6" width="46" height="54" rx="8" fill="#fffaf0" stroke="${INK}" stroke-width="2.5"/>`;
        out += picture(main, x, small || number ? 25 : 33, small || number ? 28 : 32);
        if (small) out += picture(small, x, 48, 19);
        if (number) out += text(x, 48, `×${number}`, 16);
      }
      // And round again.
      const end = left + 27 + program.length * 54;
      out += picture("card.repeat", end - 2, 33, 24);
      // Never the last that counts for anything: that would be the answer.
      const last = steps.findLastIndex((s) => s.worth > 0);
      const followed = Math.min(last, view.tries * 2);
      for (const [i, { sprite, box, worth }] of steps.entries()) {
        const [x, y] = [40 + (i % ACROSS) * 56, top + 16 + Math.floor(i / ACROSS) * 56];
        out += picture(sprite, x, y, 34);
        if (i >= followed) continue;
        for (let n = 0; n < worth; n++)
          out += dot(x + (n - (worth - 1) / 2) * 10, y + 25, 4, colors[box] ?? GOLD);
        if (!worth) out += text(x, y + 25, "–", 14);
      }
      out += `<path d="M20 ${below - 8}h320" stroke="${FAINT}" stroke-width="2"/>`;
      for (const [i, name] of boxes.entries()) {
        const x = boxes.length > 1 ? 92 + i * 160 : 172;
        out += picture(name, x - 30, below + 24, 34);
        out += dot(x - 30, below + 46, 3, colors[i] ?? GOLD);
        out += box(question, view, i, x + 28, below + 24);
      }
      return out;
    },
  };
  return question;
}
