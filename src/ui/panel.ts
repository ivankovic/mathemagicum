// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Sheets of parchment over the world.
 *
 * Nothing is written on them but numbers and names: half the children this is
 * for cannot read yet. Each one is a promise of what was answered, or null if
 * it was closed, which is always allowed and costs nothing.
 */

import type { Atlas } from "../engine/atlas";
import { TREE_SIZE } from "../game/tree";
import { COINS, coin } from "../shop/money";
import { face } from "../spells/clock";
import { type Mark, mapSheet, onMap } from "../spells/portal";
import { type Question, dot, text } from "../spells/question";
import { DETAIL } from "../world/iso";

export interface Choice {
  id: string;
  /** What is on the button. */
  html: string;
  /** For a screen reader. */
  label: string;
  /** How it is set now. */
  lit?: boolean;
}

export interface Page {
  html: string;
}

export interface TreeBranch {
  id: string;
  /** Its sprite, and a small one in the corner. */
  icon: string;
  badge?: string | undefined;
  x: number;
  y: number;
  /** What it needs before it. */
  after: readonly string[];
  state: "known" | "open" | "shut";
  costs: readonly { good: string; count: number; held: number }[];
}

export interface MapPlace {
  id: string;
  mark: Mark;
  /** Places nobody has walked to yet are shown, and cannot be chosen. */
  open: boolean;
}

export const CHECK = `<svg viewBox="0 0 24 24"><path d="M4 13l5 6L20 5"/></svg>`;
const BACK = `<svg viewBox="0 0 24 24"><path d="M9 5l-7 7 7 7h13V5zM12 9l6 6m0-6l-6 6"/></svg>`;
export const NEXT = `<svg viewBox="0 0 24 24"><path d="M8 4l9 8-9 8"/></svg>`;
const CLOSE = `<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>`;

const svg = (width: number, height: number, inside: string) =>
  `<svg class="picture" viewBox="0 0 ${width} ${height}" style="--w:${width};--h:${height}">${inside}</svg>`;

export class Panels {
  /** The question on the parchment now, for the browser tests to answer. */
  asking: Question | null = null;
  private showing = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly atlas: Atlas,
  ) {}

  /** Whether a sheet is open, and the world should wait. */
  get open(): boolean {
    return this.showing > 0;
  }

  /** A sprite as an image, `scale` screen pixels to a unit. */
  img(name: string, scale = 2): string {
    const { width, height } = this.atlas.get(name);
    const size = scale / DETAIL;
    // Smaller than it was drawn, or half as big again, it is blended: pixels would be uneven.
    const soft = Number.isInteger(size) ? "" : ' class="soft"';
    return `<img alt="" draggable="false"${soft} src="${this.atlas.url(name)}" width="${width * size}" height="${height * size}">`;
  }

  /** Put up a sheet; `build` fills it and says when it is finished with. */
  sheet<T>(
    label: string,
    closable: boolean,
    build: (
      sheet: HTMLElement,
      finish: (value: T | null) => void,
    ) => ((key: string) => void) | undefined,
  ): Promise<T | null> {
    return new Promise((resolve) => {
      const veil = document.createElement("div");
      veil.className = "veil";
      const sheet = document.createElement("section");
      sheet.className = "sheet";
      sheet.setAttribute("role", "dialog");
      sheet.setAttribute("aria-label", label);
      veil.append(sheet);
      let finished = false;
      const finish = (value: T | null) => {
        if (finished) return;
        finished = true;
        window.removeEventListener("keydown", keys, true);
        veil.remove();
        this.showing--;
        resolve(value);
      };
      const press = build(sheet, finish);
      if (closable) {
        const close = document.createElement("button");
        close.className = "close";
        close.innerHTML = CLOSE;
        close.setAttribute("aria-label", "Close");
        close.onclick = () => finish(null);
        sheet.append(close);
      }
      const keys = (event: KeyboardEvent) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === "Escape" && closable) finish(null);
        else if (press) press(event.key);
      };
      window.addEventListener("keydown", keys, true);
      this.root.append(veil);
      this.showing++;
    });
  }

  /** Ask a spell's question. Clean means every box was right the first time. */
  async ask(question: Question, rune: string): Promise<{ clean: boolean } | null> {
    this.asking = question;
    const answer = await this.sheet<{ clean: boolean }>("Spell", true, (sheet, finish) => {
      const view = { solved: 0, typed: "", tries: 0 };
      let clean = true;
      const picture = document.createElement("div");
      const pad = document.createElement("div");
      pad.className = "pad";
      const draw = () => {
        picture.innerHTML = svg(question.width, question.height, question.draw(view));
      };
      const press = (key: string) => {
        if (view.solved === question.answers.length) return;
        if (/^\d$/.test(key) && view.typed.length < 4) view.typed += key;
        else if (key === "Backspace") view.typed = view.typed.slice(0, -1);
        else if (key === "Enter" && view.typed) {
          if (Number(view.typed) === question.answers[view.solved]) {
            view.solved++;
            view.tries = 0;
          } else {
            view.tries++;
            clean = false;
            // Restarted by hand, or a second wrong answer would not shake.
            picture.classList.remove("wrong");
            void picture.offsetWidth;
            picture.classList.add("wrong");
          }
          view.typed = "";
        } else return;
        draw();
        if (view.solved === question.answers.length) {
          picture.classList.add("right");
          setTimeout(() => finish({ clean }), 750);
        }
      };
      for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Backspace", "0", "Enter"]) {
        const button = document.createElement("button");
        button.innerHTML = key === "Enter" ? CHECK : key === "Backspace" ? BACK : key;
        button.className = key.toLowerCase();
        button.dataset.key = key;
        button.setAttribute("aria-label", key);
        button.onclick = () => press(key);
        pad.append(button);
      }
      sheet.classList.add("asking");
      sheet.innerHTML = `<header>${this.img(rune)}</header>`;
      sheet.append(picture, pad);
      draw();
      return (key) => {
        // Enter on a focused button would otherwise count twice.
        if (key === "Enter") (document.activeElement as HTMLElement | null)?.blur();
        press(key);
      };
    });
    this.asking = null;
    return answer;
  }

  /** A row of buttons, one of which is wanted. */
  choose(
    label: string,
    header: string,
    choices: readonly Choice[],
    closable = true,
  ): Promise<string | null> {
    return this.sheet<string>(label, closable, (sheet, finish) => {
      sheet.innerHTML = `<header>${header}</header><div class="choices"></div>`;
      for (const { id, html, label, lit } of choices) {
        const button = document.createElement("button");
        button.innerHTML = html;
        button.dataset.id = id;
        if (lit) button.classList.add("lit");
        button.setAttribute("aria-label", label);
        button.onclick = () => finish(id);
        sheet.querySelector(".choices")?.append(button);
      }
      return undefined;
    });
  }

  /** The shop: what somebody has to sell along the top, and what there is to buy below. */
  shop(
    header: string,
    purse: number,
    sell: readonly { item: string; count: number; price: number }[],
    buy: readonly { item: string; price: number }[],
  ): Promise<{ verb: "sell" | "buy"; item: string } | null> {
    return this.sheet<{ verb: "sell" | "buy"; item: string }>("Shop", true, (sheet, finish) => {
      const price = (value: number) => `<b>${value}${this.img("coin", 1)}</b>`;
      sheet.classList.add("shop");
      sheet.innerHTML = `<header>${header}<span class="purse">${this.img("coin")}${purse}</span></header><div class="sell"></div><div class="buy"></div>`;
      const offer = (verb: "sell" | "buy", item: string, html: string, can: boolean) => {
        const button = document.createElement("button");
        button.innerHTML = html;
        button.dataset[verb] = item;
        button.setAttribute("aria-label", `${verb} ${item}`);
        button.classList.toggle("cannot", !can);
        button.onclick = () => {
          if (can) return finish({ verb, item });
          button.classList.remove("wrong");
          void button.offsetWidth;
          button.classList.add("wrong");
        };
        sheet.querySelector(`.${verb}`)?.append(button);
      };
      for (const { item, count, price: each } of sell)
        offer(
          "sell",
          item,
          `<span>${this.img(`icon.${item}`)}${count}</span>${price(each)}`,
          count > 0,
        );
      for (const { item, price: cost } of buy)
        offer("buy", item, `<span>${this.img(`icon.${item}`)}</span>${price(cost)}`, cost <= purse);
      return undefined;
    });
  }

  /**
   * Put down coins that come to a price. As many goes as it takes: once it has
   * been wrong, what is on the counter is added up beside it.
   */
  pay(header: string, owed: number, purse: number): Promise<true | null> {
    return this.sheet<true>("Pay", true, (sheet, finish) => {
      const down: number[] = [];
      let tried = false;
      const total = () => down.reduce((a, b) => a + b, 0);
      const picture = (value: number) => `<svg viewBox="-30 -30 60 60">${coin(0, 0, value)}</svg>`;
      sheet.classList.add("pay");
      sheet.innerHTML = `<header>${header}<strong>${owed}${this.img("coin")}</strong></header><div class="counter"></div><p></p><div class="coins"></div><button class="check" aria-label="Pay">${CHECK}</button>`;
      const part = (selector: string) => sheet.querySelector(selector) as HTMLElement;
      const button = (into: HTMLElement, value: number, label: string, press: () => void) => {
        const b = document.createElement("button");
        b.className = "coin";
        b.innerHTML = picture(value);
        b.setAttribute("aria-label", label);
        b.onclick = press;
        into.append(b);
        return b;
      };
      const draw = () => {
        part(".counter").replaceChildren();
        for (const [i, value] of down.entries())
          button(part(".counter"), value, `take back ${value}`, () => {
            down.splice(i, 1);
            draw();
          });
        const sum = total();
        part("p").textContent =
          tried && down.length ? `${sum} ${sum < owed ? "<" : sum > owed ? ">" : "="} ${owed}` : "";
        for (const b of sheet.querySelectorAll<HTMLButtonElement>(".coins button"))
          b.disabled = down.length >= 20 || sum + Number(b.dataset.coin) > purse;
      };
      for (const value of COINS.filter((c) => c <= owed)) {
        const b = button(part(".coins"), value, String(value), () => {
          down.push(value);
          down.sort((x, y) => y - x);
          draw();
        });
        b.dataset.coin = String(value);
      }
      const check = () => {
        if (part(".counter").classList.contains("right")) return;
        if (total() === owed) {
          part(".counter").classList.add("right");
          setTimeout(() => finish(true), 650);
          return;
        }
        tried = true;
        draw();
        part(".counter").classList.remove("wrong");
        void part(".counter").offsetWidth;
        part(".counter").classList.add("wrong");
      };
      part(".check").onclick = check;
      draw();
      return (key) => {
        if (key === "Enter" && document.activeElement?.tagName !== "BUTTON") check();
      };
    });
  }

  /** Pictures to turn through at your own pace. */
  async lesson(header: string, pages: readonly Page[]): Promise<void> {
    await this.sheet<true>("Lesson", true, (sheet, finish) => {
      let at = 0;
      sheet.innerHTML = `<header>${header}</header><div class="page"></div><footer><button class="back" aria-label="Back">${NEXT}</button><span></span><button class="next" aria-label="Next"></button></footer>`;
      const part = (selector: string) => sheet.querySelector(selector) as HTMLElement;
      const show = (page: number) => {
        if (page >= pages.length) return finish(true);
        at = Math.max(0, page);
        part(".page").innerHTML = pages[at]?.html ?? "";
        part("footer span").innerHTML = pages
          .map((_, i) => `<i class="${i === at ? "on" : ""}"></i>`)
          .join("");
        part(".back").style.visibility = at ? "visible" : "hidden";
        part(".next").innerHTML = at === pages.length - 1 ? CHECK : NEXT;
      };
      part(".back").onclick = () => show(at - 1);
      part(".next").onclick = () => show(at + 1);
      show(0);
      return (key) => {
        if (key === "ArrowRight") show(at + 1);
        if (key === "ArrowLeft") show(at - 1);
      };
    });
  }

  /** Point a clock at an hour. The answer is how many hours on that is, 1 to 11. */
  chooseHour(now: number, night: (hour: number) => boolean): Promise<number | null> {
    return this.sheet<number>("Clock", true, (sheet, finish) => {
      const hour = Math.floor(now);
      let inside = face(180, 180, 118, hour, "all");
      for (let ahead = 1; ahead <= 11; ahead++) {
        const angle = ((hour + ahead) / 6) * Math.PI;
        const [x, y] = [180 + Math.sin(angle) * 146, 180 - Math.cos(angle) * 146];
        const sky = night(hour + ahead) ? "moon" : "sun";
        inside += `<g class="pick" role="button" aria-label="${((hour + ahead - 1) % 12) + 1}" data-id="${ahead}">${dot(x, y, 26, "#fffaf0", 'stroke="#2e2140" stroke-width="2.5"')}<image href="${this.atlas.url(sky)}" x="${x - 18}" y="${y - 18}" width="36" height="36"/></g>`;
      }
      sheet.innerHTML = `<header>${this.img("rune.clock")}</header>${svg(360, 360, inside)}`;
      this.picks(sheet, (id) => finish(Number(id)));
      return undefined;
    });
  }

  /**
   * The tree of what there is to find out. The answer is the one touched, if it is known already or
   * can be paid for; touching any other only shakes it.
   */
  tree(branches: readonly TreeBranch[]): Promise<string | null> {
    return this.sheet<string>("Tree", true, (sheet, finish) => {
      const { width, height } = TREE_SIZE;
      const at = new Map(branches.map((b) => [b.id, b]));
      let inside = "";
      for (const { x, y, after, state } of branches)
        for (const before of after) {
          const from = at.get(before);
          if (!from) continue;
          const line = state === "known" ? "#8a5f3a" : state === "open" ? "#a9835c" : "#dccba4";
          const bend = 44;
          inside += `<path d="M${from.x} ${from.y}C${from.x} ${from.y - bend} ${x} ${y + bend} ${x} ${y}" fill="none" stroke="${line}" stroke-width="${state === "shut" ? 6 : 10}" stroke-linecap="round"/>`;
        }
      for (const { id, icon: name, badge, x, y, state, costs } of branches) {
        const icon = this.atlas.get(name);
        const big = 42 / Math.max(icon.width, icon.height);
        const [w, h] = [icon.width * big, icon.height * big];
        const price = costs
          .map(({ good, count, held }, i) => {
            const px = x + (i - (costs.length - 1) / 2) * 44;
            return `<image href="${this.atlas.url(`icon.${good}`)}" x="${px - 20}" y="${y + 28}" width="20" height="20"/>${text(px + 9, y + 39, count, 17, held < count ? "#d0473f" : "#2e2140")}`;
          })
          .join("");
        const wide = costs.length * 44 + 4;
        const tag = `<rect class="price" x="${x - wide / 2}" y="${y + 27}" width="${wide}" height="23" rx="8"/>`;
        const corner = badge
          ? `<image href="${this.atlas.url(badge)}" x="${x + 6}" y="${y - 32}" width="26" height="26"/>`
          : "";
        inside += `<g class="branch ${state}" role="button" aria-label="${id}" data-id="${id}"><circle cx="${x}" cy="${y}" r="31"/><image href="${this.atlas.url(name)}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>${corner}${state === "open" ? tag + price : ""}</g>`;
      }
      sheet.classList.add("tree");
      sheet.innerHTML = svg(width, height, inside);
      for (const spot of sheet.querySelectorAll<SVGElement>(".branch"))
        spot.addEventListener("click", () => {
          const branch = at.get(spot.dataset.id ?? "");
          const can = branch?.costs.every(({ count, held }) => held >= count);
          if (branch && (branch.state === "known" || (branch.state === "open" && can)))
            return finish(branch.id);
          spot.classList.remove("wrong");
          void spot.getBoundingClientRect();
          spot.classList.add("wrong");
        });
      // It grows from the bottom, so where it does not all fit, that is where to start.
      requestAnimationFrame(() => {
        sheet.scrollTop = sheet.scrollHeight;
      });
      return undefined;
    });
  }

  /** The map: somewhere to go, or with nothing open, just where something is. */
  map(
    header: string,
    picture: string,
    here: Mark,
    places: readonly MapPlace[],
  ): Promise<string | null> {
    return this.sheet<string>("Map", true, (sheet, finish) => {
      let inside = mapSheet(picture);
      for (const { id, mark, open } of places) {
        const [x, y] = onMap(mark);
        inside += open
          ? `<g class="pick pulse" role="button" aria-label="${id}" data-id="${id}">${dot(x, y, 24, "transparent")}${dot(x, y, 11, "#e0463e", 'stroke="#fff" stroke-width="3.5"')}</g>`
          : dot(x, y, 9, "#8d8798", 'stroke="#fff" stroke-width="2.5"') +
            text(x, y, "?", 13, "#fff");
      }
      inside += dot(...onMap(here), 9, "#8f6fe0", 'stroke="#fff" stroke-width="3.5"');
      sheet.innerHTML = `<header>${header}</header>${svg(360, 352, inside)}`;
      this.picks(sheet, finish);
      return undefined;
    });
  }

  private picks(sheet: HTMLElement, pick: (id: string) => void): void {
    for (const spot of sheet.querySelectorAll<SVGElement>(".pick"))
      spot.addEventListener("click", () => pick(spot.dataset.id ?? ""));
  }
}

export const picture = svg;
