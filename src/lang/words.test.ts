// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { afterEach, expect, test } from "bun:test";
import { LANGUAGE_CODES, firstSpoken, speak } from ".";
import { gardening, questOf, spellLesson, spiritLesson, welcome } from "../game/lessons";
import { BUDS } from "../game/tree";
import { coinQuestion } from "../shop/money";
import { arrayQuestion } from "../spells/array";
import { brickProblem, brickQuestion } from "../spells/bricks";
import { clockQuestion } from "../spells/clock";
import { Ladder, TOP } from "../spells/ladder";
import { lineProblem, lineQuestion } from "../spells/line";
import { portalQuestion } from "../spells/portal";
import type { Question } from "../spells/question";
import { shareQuestion } from "../spells/share";
import { SPELLS } from "../spells/spellbook";
import { traceQuestion } from "../spells/trace";
import { CONSTELLATIONS, WANDERERS } from "../world/stars";
import { de } from "./de";
import { en } from "./en";
import { counted, hr } from "./hr";

/** Longer than this and it is a paragraph, and nobody reads those. */
const LONGEST = 150;

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

afterEach(() => speak("en"));

function speaks(words: string): void {
  expect(words).toMatch(/^[\p{Lu}0-9].*[.!?]$/u);
  expect(words).not.toMatch(/undefined|NaN|null/);
  expect(words.length).toBeLessThanOrEqual(LONGEST);
}

test.each(LANGUAGE_CODES)("in %s every page of every lesson says what it shows", (code) => {
  speak(code);
  const img = (name: string) => name;
  const spells = [0, 1, 2].flatMap((band) =>
    SPELLS.flatMap((spell) => spellLesson(spell, new Ladder(band), img, "")),
  );
  const quests = (["portal", "share", "clock"] as const).flatMap((spell) =>
    [true, false].map((night) => questOf(spell, img, "", night)),
  );
  const all = [welcome(img), gardening(img), spiritLesson(img), spells, quests];
  for (const { text } of all.flat()) speaks(text);
});

test.each(LANGUAGE_CODES)(
  "in %s every question says what it wants, and how if it goes wrong",
  (code) => {
    speak(code);
    const rng = seeded(5);
    const questions: Question[] = [];
    for (let rung = 0; rung <= TOP.plus; rung++) {
      for (const sign of [1, -1] as const)
        questions.push(lineQuestion(lineProblem(sign, rung, rng)));
      questions.push(brickQuestion(brickProblem(rung, rng)));
    }
    for (let rung = 0; rung <= TOP.times; rung++) {
      questions.push(arrayQuestion(1, 4, rung), arrayQuestion(3, 5, rung));
      questions.push(shareQuestion({ total: 14, parts: 4, rung }), clockQuestion(9, 5, rung));
      questions.push(portalQuestion({ x: 4, y: 8 }, { x: 8, y: 5 }, rung, ""));
      for (const bud of BUDS) questions.push(traceQuestion(bud, rung, rng, () => ""));
    }
    for (let rung = 0; rung <= TOP.coins; rung++)
      questions.push(coinQuestion(1, rung), coinQuestion(63, rung));
    for (const question of questions)
      for (const solved of question.answers.keys())
        for (const tries of [0, 1, 3]) speaks(question.say({ solved, typed: "", tries }));
  },
);

/** Every plain text in a dictionary, with where it is. */
function texts(from: object, at = ""): [string, string][] {
  return Object.entries(from).flatMap(([key, value]): [string, string][] =>
    typeof value === "string"
      ? [[`${at}${key}`, value]]
      : typeof value === "object"
        ? texts(value, `${at}${key}.`)
        : [],
  );
}

test("nothing has been left in English", () => {
  const english = new Map(texts(en));
  for (const other of [de, hr])
    for (const [at, text] of texts(other)) {
      expect(text.trim()).not.toBe("");
      // Names, and words that are the same, are short; a whole sentence never is.
      if (text.includes(" ")) expect(`${at}: ${text}`).not.toBe(`${at}: ${english.get(at)}`);
    }
});

test("the German is as it is written in Switzerland", () => {
  for (const [, text] of texts(de)) expect(text).not.toContain("ß");
});

test("every star has a name in every language", () => {
  for (const { name } of [...CONSTELLATIONS, ...WANDERERS])
    for (const { stars } of [en, de, hr]) expect(Object.keys(stars)).toContain(name);
});

test("Croatian counts in its three forms", () => {
  const carrots = (n: number) => counted(n, ["mrkvu", "mrkve", "mrkava"]);
  expect([1, 2, 5, 11, 12, 21, 22, 25].map(carrots)).toEqual([
    ...["1 mrkvu", "2 mrkve", "5 mrkava", "11 mrkava"],
    ...["12 mrkava", "21 mrkvu", "22 mrkve", "25 mrkava"],
  ]);
});

test("it starts in the first language asked for that it can speak", () => {
  expect(firstSpoken([null, "de-CH", "en"])).toBe("de");
  expect(firstSpoken(["fr-CH", "hr", "de"])).toBe("hr");
  expect(firstSpoken(["fr"])).toBe("en");
});
