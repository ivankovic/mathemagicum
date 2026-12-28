// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Where a child decides who to be, before anything else. Nothing to read: every
 * choice is a colour, or a picture of the mage as she would be with it.
 */

import { type Atlas, pictureOf } from "../engine/atlas";
import { words } from "../lang";
import type { Panels } from "../ui/panel";
import { type Choice, OPTIONS, USUAL, anybody, lookOf } from "./choice";
import { type Shot, Wardrobe, everyShot } from "./wardrobe";

interface Group {
  key: keyof Choice;
  /** For pictures: how far above her feet the middle is, in pixels of art, and which way she faces. */
  up?: number;
  facing?: number;
  scale?: number;
}

const icon = (inside: string) => `<svg viewBox="0 0 32 32">${inside}</svg>`;
const HEAD = `<circle cx="16" cy="17" r="10"/>`;
const TABS: readonly {
  name: "face" | "hair" | "hat" | "clothes";
  icon: string;
  groups: readonly Group[];
}[] = [
  {
    name: "face",
    icon: icon(`${HEAD}<path d="M12 15v1M20 15v1M12 21q4 3 8 0"/>`),
    groups: [{ key: "skin" }, { key: "eyes" }, { key: "marks", up: 38, scale: 3 }],
  },
  {
    name: "hair",
    icon: icon(`${HEAD}<path d="M6 25V15a10 10 0 0 1 20 0v10M7 15q9 0 12-6 2 5 7 6"/>`),
    groups: [{ key: "hair" }, { key: "style", up: 42, facing: 0 }],
  },
  {
    name: "hat",
    icon: icon(`<path d="M9 23L17 4l6 19M3 25q13 5 26 0-13-5-26 0z"/>`),
    groups: [{ key: "hatColor" }, { key: "hat", up: 53 }],
  },
  {
    name: "clothes",
    icon: icon(`<path d="M11 5L3 10l3 6 4-2v13h12V14l4 2 3-6-8-5q-5 5-10 0z"/>`),
    groups: [{ key: "color" }, { key: "wears", up: 20 }],
  },
];
const DICE = icon(
  `<rect x="5" y="5" width="22" height="22" rx="5"/><path d="M11 11h0M21 11h0M16 16h0M11 21h0M21 21h0"/>`,
);
const CHECK = icon(`<path d="M6 17l7 8L26 7"/>`);

/** Let the mage be made over, and see to it that the game shows her so. */
export async function dressUp(panels: Panels, atlas: Atlas): Promise<void> {
  const wardrobe = new Wardrobe();
  const choice = await choose(panels, wardrobe);
  if (!choice || JSON.stringify(choice) === JSON.stringify(USUAL)) return wardrobe.close();

  const shots = everyShot(lookOf(choice));
  const wear = (names: Iterable<string>) => {
    const pairs = [...names].flatMap((name) => {
      const sprite = wardrobe.get(shots.get(name) as Shot);
      return sprite ? [[name, sprite] as const] : [];
    });
    if (pairs.length) atlas.dress(new Map(pairs));
    return pairs.length;
  };
  // The next sheet shows her from the front; the rest can come while that is being looked at.
  wear(["mage.1.idle"]);
  wardrobe.onDrawn = () => {
    if ([...shots.values()].some((shot) => !wardrobe.get(shot))) return;
    wear(shots.keys());
    wardrobe.close();
  };
  wardrobe.want(shots.values());
  wardrobe.onDrawn();
}

function choose(panels: Panels, wardrobe: Wardrobe): Promise<Choice | null> {
  return panels.sheet<Choice>(words().dresser.title, false, (sheet, finish) => {
    const said = words().dresser;
    let choice = USUAL;
    let tab = 0;
    let turn = 1;
    sheet.classList.add("dresser");
    sheet.innerHTML = `
      <div class="tabs">${TABS.map((t, i) => `<button data-tab="${i}" aria-label="${said[t.name]}">${t.icon}<small>${said[t.name]}</small></button>`).join("")}</div>
      <button class="doll" aria-label="${said.turn}"></button>
      <div class="rack"></div>
      <footer><button class="dice" aria-label="${said.surprise}">${DICE}</button><button class="done" aria-label="${words().buttons.done}">${CHECK}</button></footer>`;
    const part = (selector: string) => sheet.querySelector(selector) as HTMLElement;

    /** Somebody's picture, their feet `up` below the middle of whatever it is in. */
    const place = (into: HTMLElement, shot: Shot, up: number, scale: number, flip = false) => {
      const sprite = wardrobe.get(shot);
      // Until it has been drawn, what was there before stays.
      if (!sprite) return;
      const { width, height, ox, oy } = sprite;
      const left = (flip ? -ox - width : ox) * scale;
      into.innerHTML = `<img alt="" draggable="false" src="${pictureOf(sprite)}" style="width:${width * scale}px;height:${height * scale}px;left:calc(50% + ${left}px);top:calc(50% + ${(oy + up) * scale}px)${flip ? ";transform:scaleX(-1)" : ""}">`;
    };

    const facing = () => (turn > 1 && turn < 5 ? (10 - turn) % 8 : turn);
    const whole = (): Shot => ({ look: lookOf(choice), facing: facing(), pose: "idle" });
    const groups = () => TABS[tab]?.groups ?? [];
    /** She as she is, but for one thing. */
    const tried = ({ key, facing = 1 }: Group, i: number): Shot => {
      const other = { ...choice, [key]: OPTIONS[key][i] };
      // Hair is hard to tell apart under a hat.
      if (key === "style") other.hat = "none";
      return { look: lookOf(other), facing, pose: "idle" };
    };
    const pictures = () =>
      groups().flatMap((group) =>
        group.up === undefined ? [] : OPTIONS[group.key].map((_, i) => ({ group, i })),
      );

    const show = () => {
      const roomy = window.innerWidth >= 600 && window.innerHeight >= 560;
      place(part(".doll"), whole(), 45, roomy ? 3 : 2, turn > 1 && turn < 5);
      for (const { group, i } of pictures())
        place(
          part(`[data-key="${group.key}"][data-i="${i}"]`),
          tried(group, i),
          group.up ?? 0,
          group.scale ?? 2,
        );
    };
    const mark = () => {
      for (const button of sheet.querySelectorAll<HTMLElement>("[data-key]")) {
        const key = button.dataset.key as keyof Choice;
        const on = OPTIONS[key][Number(button.dataset.i)] === choice[key];
        button.setAttribute("aria-pressed", String(on));
      }
      for (const [i, button] of [...sheet.querySelectorAll("[data-tab]")].entries())
        button.setAttribute("aria-pressed", String(i === tab));
    };
    const update = () => {
      mark();
      show();
      const round = [1, 0, 7, 6, 5].map((facing) => ({ ...whole(), facing }));
      const all = everyShot(lookOf(choice)).values();
      // Last, what the game will need: with luck it is done before she is.
      wardrobe.want([whole(), ...pictures().map((p) => tried(p.group, p.i)), ...round, ...all]);
    };
    const open = (next: number) => {
      tab = next;
      part(".rack").innerHTML = groups()
        .map(({ key, up }) => {
          const kind = up === undefined ? "swatches" : "looks";
          const buttons = OPTIONS[key].map((value, i) => {
            const color =
              up === undefined ? ` style="background:#${value.toString(16).padStart(6, "0")}"` : "";
            return `<button data-key="${key}" data-i="${i}" aria-label="${said[key]} ${i + 1}"${color}></button>`;
          });
          return `<div class="${kind}">${buttons.join("")}</div>`;
        })
        .join("");
      update();
    };

    sheet.addEventListener("click", ({ target }) => {
      const button = (target as Element).closest("button");
      if (!button) return;
      const { key, i, tab: other } = button.dataset;
      if (other) return open(Number(other));
      if (key) choice = { ...choice, [key]: OPTIONS[key as keyof Choice][Number(i)] };
      else if (button.matches(".doll")) turn = (turn + 7) % 8;
      else if (button.matches(".dice")) choice = anybody(Math.random);
      else return finish(choice);
      update();
    });
    wardrobe.onDrawn = show;
    open(0);
    return undefined;
  });
}
