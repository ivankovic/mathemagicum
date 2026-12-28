// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** What each lesson shows: a picture and a sentence, with the real parchment as the worked example. */

import { words } from "../lang";
import { arrayQuestion } from "../spells/array";
import { clockQuestion } from "../spells/clock";
import type { Ladder } from "../spells/ladder";
import { lineProblem, lineQuestion } from "../spells/line";
import { mapSheet, onMap, portalQuestion, toMark } from "../spells/portal";
import { type Question, dot } from "../spells/question";
import { shareQuestion } from "../spells/share";
import type { Spell } from "../spells/spellbook";
import { type Page, type Panels, picture } from "../ui/panel";
import { BED, PLACES } from "../world/places";

const ARROW = `<svg class="arrow" viewBox="0 0 24 24"><path d="M3 12h17m-7-7l7 7-7 7"/></svg>`;

/** The spells that come with something to do. The great tree has asked for enough already. */
export type Quest = "portal" | "share" | "clock";
/** Where Anton would like her to go. */
export const GOAL = "hilltop";

type Img = Panels["img"];

const strip = (text: string, ...parts: string[]): Page => ({
  text,
  html: `<div class="strip">${parts.join(ARROW)}</div>`,
});
const stack = (...parts: string[]) => `<span class="stack">${parts.join("")}</span>`;
const patch = (img: Img, name: string, count: number) =>
  `<span class="patch">${img(name, 1).repeat(count)}</span>`;

/** What the spell does to the world, before any of its arithmetic. */
function effect(spell: Spell, img: Img): Page {
  switch (spell) {
    case "plus":
      return strip(
        words().lessons.plus,
        img("crop.carrot.0"),
        img("rune.plus", 3),
        img("crop.carrot.1"),
      );
    case "minus":
      return strip(words().lessons.minus, img("bramble"), img("rune.minus", 3), img("spark"));
    case "times":
      return strip(
        words().lessons.times,
        img("rune.plus", 3),
        img("rune.times", 3),
        patch(img, "rune.plus", 6),
      );
    case "share":
      return strip(
        words().lessons.share,
        patch(img, "crop.carrot.2", 6),
        img("rune.share", 3),
        img("basket", 3),
      );
    case "portal":
      return strip(
        words().lessons.portal,
        img("mage.1.idle"),
        img("rune.portal", 3),
        img("mage.1.idle"),
      );
    case "clock":
      return strip(words().lessons.clock, img("sun", 3), img("rune.clock", 3), img("moon", 3));
  }
}

function example(spell: Spell, ladder: Ladder, map: string): Question {
  const rung = ladder.rung(spell);
  // The same draw every time, so a second visit shows the same sum.
  let turn = 0;
  const rng = () => ((turn++ * 7 + 3) % 11) / 11;
  switch (spell) {
    case "plus":
      return lineQuestion(lineProblem(1, rung, rng));
    case "minus":
      return lineQuestion(lineProblem(-1, rung, rng));
    case "times":
      return arrayQuestion(3, 5, rung);
    case "share":
      return shareQuestion({ total: rung < 3 ? 12 : 14, parts: 3, rung });
    case "clock":
      return clockQuestion(10, 4, rung);
    case "portal":
      // Three and four, so that the crow's way comes out whole.
      return portalQuestion({ x: 4, y: 8 }, { x: 8, y: 5 }, rung, map);
  }
}

export function spellLesson(spell: Spell, ladder: Ladder, img: Img, map: string): Page[] {
  const question = example(spell, ladder, map);
  const show = (solved: number, tries: number): Page => ({
    text:
      solved === question.answers.length
        ? words().lessons.solved
        : question.say({ solved, typed: "", tries }),
    html: picture(question.width, question.height, question.draw({ solved, typed: "", tries })),
  });
  return [
    effect(spell, img),
    show(0, 0),
    // With a hint showing, which is the method; then each box filled in turn.
    show(0, 1),
    ...question.answers.map((_, i) => show(i + 1, 0)),
  ];
}

/** What whoever taught her a spell would like done with it. By night, Emil wants the day back. */
export function questOf(spell: Quest, img: Img, map: string, night: boolean): Page {
  const { quests } = words();
  switch (spell) {
    case "portal": {
      const hill = PLACES.find((p) => p.id === GOAL);
      const at = hill ? onMap(toMark(hill.x, hill.y)) : ([0, 0] as const);
      const mark = dot(...at, 11, "#e0463e", 'stroke="#fff" stroke-width="3.5"');
      return { text: quests.portal, html: picture(360, 352, mapSheet(map) + mark) };
    }
    case "share":
      return strip(
        quests.share,
        patch(img, "crop.carrot.2", BED.length),
        img("rune.share", 3),
        img("basket", 3),
      );
    case "clock": {
      const [now, then] = night ? ["moon", "sun"] : ["sun", "moon"];
      return strip(
        night ? quests.day : quests.night,
        img(now as string, 3),
        img("rune.clock", 3),
        img(then as string, 3),
      );
    }
  }
}

/** What Bruno comes over to say: walk, talk, and there is a garden. */
export const welcome = (img: Img): Page[] => [
  strip(words().lessons.walk, stack(img("square", 1), img("hand")), img("mage.1.walk.1")),
  strip(
    words().lessons.talk,
    stack(img("mira.1.idle"), img("hand")),
    stack(img("bubble"), img("rune.plus")),
  ),
  ...gardening(img),
];

/** Mira's: put it in, grow it twice, pick it, and what a full basket is good for. */
export const gardening = (img: Img): Page[] => [
  strip(
    words().lessons.seeds,
    img("icon.carrot", 3),
    stack(img("square", 1), img("hand")),
    img("crop.carrot.0"),
  ),
  strip(
    words().lessons.grow,
    img("rune.plus", 3),
    stack(img("crop.carrot.0"), img("hand")),
    img("crop.carrot.1"),
  ),
  strip(
    words().lessons.ripe,
    img("rune.plus", 3),
    stack(img("crop.carrot.1"), img("hand")),
    img("crop.carrot.2"),
  ),
  strip(words().lessons.pick, stack(img("crop.carrot.2"), img("hand")), img("basket", 3)),
  strip(
    words().lessons.sell,
    img("basket", 3),
    stack(img("vera.1.idle"), img("coin")),
    img("icon.chair"),
  ),
];

/** The first spirit's own: it can be shown what to do, and it does it, and does it again. */
export const spiritLesson = (img: Img): Page[] => [
  strip(
    words().lessons.cardPick,
    img("card.pick", 3),
    stack(img("crop.carrot.2"), img("hand")),
    img("spirit.moss.1.idle"),
  ),
  strip(
    words().lessons.cardHome,
    img("icon.spirit", 3),
    img("spirit.moss.1.idle"),
    img("charm.spirit.0"),
  ),
  strip(words().lessons.order, img("card.pick", 3), img("icon.spirit", 3), img("card.repeat", 3)),
  strip(words().lessons.bowl, stack(img("charm.spirit.0"), img("hand")), img("basket", 3)),
];
