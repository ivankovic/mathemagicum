// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The buttons along the bottom, the basket, and how hard the sums are. */

import { GROUPS, type Item } from "../game/inventory";
import { CROPS, type Crop, SPELLS, type Spell } from "../spells/spellbook";
import { type PieceName, isPiece } from "../world/room";
import type { Panels } from "./panel";

/** What a tap on the world will do. Null is walk there. */
export type Tool = Spell | Crop | PieceName;

export class Hud {
  private readonly buttons = new Map<Tool, HTMLButtonElement>();
  private readonly basket = document.createElement("div");
  private readonly sums = document.createElement("button");
  private readonly bar = document.createElement("nav");

  constructor(
    root: HTMLElement,
    private readonly panels: Panels,
    onTool: (tool: Tool) => void,
    onSums: () => void,
  ) {
    const row = (tools: readonly Tool[], icon: string, what: string) => {
      const div = document.createElement("div");
      for (const tool of tools) {
        const button = document.createElement("button");
        button.innerHTML = panels.img(`${icon}.${tool}`);
        button.dataset.tool = tool;
        button.setAttribute("aria-label", `${tool} ${what}`);
        button.onclick = () => {
          button.blur();
          onTool(tool);
        };
        this.buttons.set(tool, button);
        div.append(button);
      }
      this.bar.append(div);
    };
    row(CROPS, "icon", "seeds");
    row(SPELLS, "rune", "spell");
    this.basket.className = "basket";
    this.basket.onclick = (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>("button[data-item]");
      if (button) onTool(button.dataset.item as PieceName);
    };
    this.sums.className = "sums";
    this.sums.setAttribute("aria-label", "How hard the sums are");
    this.sums.onclick = onSums;
    root.append(this.bar, this.basket, this.sums);
  }

  show(state: {
    tool: Tool | null;
    learned: ReadonlySet<Spell>;
    basket: ReadonlyMap<Item, number>;
    purse: number;
    sample: string;
  }): void {
    for (const [tool, button] of this.buttons) {
      button.classList.toggle("lit", tool === state.tool);
      const known =
        !(SPELLS as readonly string[]).includes(tool) || state.learned.has(tool as Spell);
      button.classList.toggle("unknown", !known);
    }
    // Every crop has its place, held or not, so nothing moves about as they come and go.
    const slot = (item: Item) => {
      const count = state.basket.get(item) ?? 0;
      // There are too many kinds of furniture to keep a place for each: only what is held is
      // shown, and it is a button, for putting it down with.
      if (isPiece(item))
        return count
          ? `<button data-item="${item}" aria-label="${item}"${item === state.tool ? ' class="lit"' : ""}>${this.panels.img(`icon.${item}`, 1)}${count > 1 ? count : ""}</button>`
          : "";
      return `<span data-item="${item}"${count ? "" : ' class="none"'}>${this.panels.img(`icon.${item}`)}${count}</span>`;
    };
    const groups = GROUPS.map(
      ({ name, items }) =>
        `<section><h2>${name}</h2><div>${items.map(slot).join("") || '<i class="slot"></i>'}</div></section>`,
    );
    this.basket.innerHTML = `<div class="held">${this.panels.img("basket")}<span class="purse">${this.panels.img("coin", 1)}${state.purse}</span></div>${groups.join("")}`;
    this.sums.textContent = state.sample;
  }
}
