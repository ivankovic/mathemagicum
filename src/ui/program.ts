// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * What a spirit is to do: a row of cards, and under it the cards there are.
 *
 * A card touched below goes on the end of the row. One touched in the row can be set
 * another way, or moved, or taken out. There is nothing to press at the end of it.
 */

import { aboutOf, words } from "../lang";
import { faceOf } from "../spells/trace";
import { CARDS, type Card, type CardName, LONGEST } from "../world/spirits";
import { type Panels, said } from "./panel";

/** Which are for doing something, and which for deciding whether and when. */
const DECIDES: readonly CardName[] = ["repeat", "if", "wait"];

export type Asked = "light" | "bowl" | "take";

export function cardHtml(panels: Panels, card: Card): string {
  const { main, small, number } = faceOf(card);
  const under = small ? panels.img(small, 1.25) : number ? `<b>×${number}</b>` : "";
  return `${panels.img(main, main.startsWith("icon.") ? 1.25 : 1.5)}${under}`;
}

const nameOf = (card: Card) =>
  "what" in card
    ? `${card.do} ${card.what ?? "anything"}`
    : "times" in card
      ? `${card.do} ${card.times}`
      : card.do;

/** The same for a screen reader. */
function labelOf(card: Card): string {
  const { about, crops, spirit } = words();
  const { name } = about[card.do];
  if ("times" in card) return `${name} ${card.times}`;
  if (!("what" in card)) return name;
  const what = card.what === "light" ? spirit.light : card.what && crops[card.what];
  return `${name}: ${what || spirit.anything}`;
}

const wordsFor = (card: Card): string =>
  card.do === "if" && card.what === "light"
    ? `${words().about.if.name}: ${words().ifLight}`
    : aboutOf(card.do);

export function editProgram(
  panels: Panels,
  spirit: { header: string; program: readonly Card[]; drops: number; bowl: string; guest: boolean },
  known: readonly CardName[],
  change: (program: Card[]) => void,
): Promise<Asked | null> {
  return panels.sheet<Asked>(words().sheets.spirit, true, (sheet, finish) => {
    let program = [...spirit.program];
    let chosen: number | null = null;
    /** The card touched last, which is the one that is explained. */
    let touched: Card | null = null;
    sheet.classList.add("program");
    sheet.innerHTML = `<header>${spirit.header}<button data-ask="light" aria-label="${words().spirit.giveLight}">${panels.img("card.grow", 1.5)}<b>${spirit.drops}</b>${panels.img("rune.plus", 1)}<small>${words().spirit.giveLight}</small></button>${spirit.bowl ? `<button data-ask="bowl" aria-label="${words().spirit.emptyBowl}">${spirit.bowl}<small>${words().spirit.emptyBowl}</small></button>` : ""}</header>${said("")}<div class="row"></div><div class="ways"></div><div class="tray"></div>${spirit.guest ? "" : `<button data-ask="take" class="take" aria-label="${words().buttons.takeAway}">${panels.img("rune.minus", 1.5)}<small>${words().buttons.takeAway}</small></button>`}`;
    for (const button of sheet.querySelectorAll<HTMLElement>("[data-ask]"))
      button.onclick = () => finish(button.dataset.ask as Asked);
    const part = (selector: string) => sheet.querySelector(selector) as HTMLElement;
    const cardButton = (card: Card, press: () => void) => {
      const button = document.createElement("button");
      button.className = `card${DECIDES.includes(card.do) ? " decides" : ""}`;
      button.innerHTML = cardHtml(panels, card);
      button.setAttribute("aria-label", labelOf(card));
      button.onclick = () => {
        touched = card;
        press();
      };
      return button;
    };
    const set = (next: Card[], at: number | null) => {
      [program, chosen] = [next, at];
      change([...program]);
      draw();
    };
    const tool = (
      label: "earlier" | "later" | "out",
      html: string,
      press: () => void,
      can = true,
    ) => {
      const button = document.createElement("button");
      button.className = "tool";
      button.innerHTML = html;
      button.disabled = !can;
      button.dataset.tool = label;
      button.setAttribute("aria-label", words().spirit[label]);
      button.onclick = press;
      return button;
    };
    const draw = () => {
      part(".say").textContent = touched ? wordsFor(touched) : words().spirit.addCards;
      const row = part(".row");
      row.replaceChildren();
      for (let i = 0; i < LONGEST; i++) {
        const card = program[i];
        if (!card) {
          const empty = document.createElement("i");
          empty.className = i === program.length ? "card next" : "card";
          row.append(empty);
          continue;
        }
        const button = cardButton(card, () => {
          chosen = chosen === i ? null : i;
          draw();
        });
        button.dataset.at = String(i);
        button.classList.toggle("lit", chosen === i);
        row.append(button);
      }
      row.insertAdjacentHTML(
        "beforeend",
        `<span class="again">${panels.img("card.repeat", 1.5)}</span>`,
      );

      const ways = part(".ways");
      ways.replaceChildren();
      const at = chosen;
      const card = at === null ? undefined : program[at];
      if (at !== null && card) {
        const others = CARDS[card.do];
        if (others.length > 1)
          for (const other of others) {
            const way = cardButton(other, () => set(program.with(at, other), at));
            way.classList.toggle("lit", nameOf(other) === nameOf(card));
            ways.append(way);
          }
        const swap = (by: number) => {
          const next = [...program];
          [next[at], next[at + by]] = [next[at + by] as Card, card];
          set(next, at + by);
        };
        const arrow = (d: string) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
        ways.append(
          tool("earlier", arrow("M16 4l-9 8 9 8"), () => swap(-1), at > 0),
          tool("later", arrow("M8 4l9 8-9 8"), () => swap(1), at < program.length - 1),
          tool("out", panels.img("cross", 1.5), () => set(program.toSpliced(at, 1), null)),
        );
      }

      const tray = part(".tray");
      tray.replaceChildren();
      for (const name of known) {
        const [first] = CARDS[name];
        if (!first) continue;
        const button = cardButton(first, () => {
          if (program.length < LONGEST)
            return set([...program, first], CARDS[name].length > 1 ? program.length : null);
          row.classList.remove("wrong");
          void row.offsetWidth;
          row.classList.add("wrong");
        });
        button.dataset.card = name;
        tray.append(button);
      }
    };
    draw();
    return undefined;
  });
}
