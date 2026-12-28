// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The buttons along the bottom, the basket, and the options. */

import { GROUPS, type Item } from "../game/inventory";
import type { Bud } from "../game/tree";
import { words } from "../lang";
import { CROPS, type Crop, SPELLS, type Spell } from "../spells/spellbook";
import { type CharmName, isCharm } from "../world/charms";
import { type PieceName, isPiece } from "../world/room";
import { GEAR } from "./options";
import type { Panels } from "./panel";

/** What a tap on the world will do. Null is walk there. */
export type Tool = Spell | Crop | PieceName | CharmName;

const TREE = `<svg viewBox="0 0 24 24"><path d="M12 7v4M5 17v-3q0-3 3-3h8q3 0 3 3v3"/><circle cx="12" cy="4.5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/></svg>`;

const isCrop = (tool: Tool): tool is Crop => (CROPS as readonly string[]).includes(tool);

export class Hud {
  private readonly buttons = new Map<Tool, HTMLButtonElement>();
  private readonly basket = document.createElement("div");
  private readonly options = document.createElement("button");
  private readonly bar = document.createElement("nav");

  constructor(
    root: HTMLElement,
    private readonly panels: Panels,
    onTool: (tool: Tool) => void,
    onOptions: () => void,
    onTree: () => void,
  ) {
    const row = (tools: readonly Tool[], icon: string) => {
      const div = document.createElement("div");
      for (const tool of tools) {
        const button = document.createElement("button");
        button.innerHTML = panels.img(`${icon}.${tool}`);
        button.dataset.tool = tool;
        button.onclick = () => {
          button.blur();
          onTool(tool);
        };
        this.buttons.set(tool, button);
        div.append(button);
      }
      this.bar.append(div);
    };
    row(CROPS, "icon");
    row(SPELLS, "rune");
    this.basket.className = "basket";
    this.basket.onclick = (event) => {
      const at = event.target as HTMLElement;
      if (at.closest("[data-tree]")) onTree();
      const button = at.closest<HTMLElement>("button[data-item]");
      if (button) onTool(button.dataset.item as PieceName);
    };
    const { options } = this;
    options.className = "gear";
    options.innerHTML = GEAR;
    options.onclick = () => {
      options.blur();
      onOptions();
    };
    root.append(this.bar, this.basket, options);
  }

  show(state: {
    tool: Tool | null;
    learned: ReadonlySet<Spell>;
    basket: ReadonlyMap<Item, number>;
    known: ReadonlySet<Bud>;
    purse: number;
  }): void {
    // Named afresh each time, for the language may have changed.
    const { hud, pieces, about } = words();
    this.options.setAttribute("aria-label", words().options.title);
    for (const [tool, button] of this.buttons) {
      button.setAttribute("aria-label", isCrop(tool) ? hud.seeds(tool) : hud.spell(tool as Spell));
      button.classList.toggle("lit", tool === state.tool);
      const known =
        !(SPELLS as readonly string[]).includes(tool) || state.learned.has(tool as Spell);
      button.classList.toggle("unknown", !known);
    }
    // Every crop has its place, held or not, so nothing moves about as they come and go.
    const slot = (item: Item) => {
      const count = state.basket.get(item) ?? 0;
      const lit = item === state.tool ? ' class="lit"' : "";
      if (isCharm(item))
        return state.known.has(item)
          ? `<button data-item="${item}" aria-label="${about[item].name}"${lit}>${this.panels.img(`icon.${item}`, 1.25)}</button>`
          : "";
      // There are too many kinds of furniture to keep a place for each: only what is held is
      // shown, and it is a button, for putting it down with.
      if (isPiece(item))
        return count
          ? `<button data-item="${item}" aria-label="${pieces[item]}"${lit}>${this.panels.img(`icon.${item}`, 1)}${count > 1 ? count : ""}</button>`
          : "";
      return `<span data-item="${item}"${count ? "" : ' class="none"'}>${this.panels.img(`icon.${item}`)}${count}</span>`;
    };
    const tree = `<button data-tree aria-label="${hud.tree}"${state.known.size ? "" : ' class="none"'}>${TREE}</button>`;
    const groups = GROUPS.map(
      ({ name, items }) =>
        `<section><h2>${hud[name]}</h2><div>${name === "machines" ? tree : ""}${items.map(slot).join("") || (name === "machines" ? "" : '<i class="slot"></i>')}</div></section>`,
    );
    this.basket.innerHTML = `<div class="held">${this.panels.img("basket")}<span class="purse">${this.panels.img("coin", 1)}${state.purse}</span></div>${groups.join("")}`;
  }
}
