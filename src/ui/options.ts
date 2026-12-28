// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The options menu, behind the button in the corner.
 *
 * It is for whoever set the tablet up, so unlike the rest of the game it is in words.
 */

import { version } from "../../package.json";
import { BUDS, type Bud } from "../game/tree";
import { LANGUAGES, LANGUAGE_CODES, type Language, choose, language, words } from "../lang";
import { SPELLS, type Spell } from "../spells/spellbook";
import { PLACES } from "../world/places";
import { FLAGS } from "./flags";
import { CHECK, NEXT, type Panels } from "./panel";

const HOME = "https://github.com/ivankovic/mathemagicum";

const icon = (inside: string) => `<svg viewBox="0 0 24 24">${inside}</svg>`;
export const GEAR = icon(
  '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2.5v3m0 13v3M2.5 12h3m13 0h3M5.3 5.3l2.1 2.1m9.2 9.2l2.1 2.1m0-13.4l-2.1 2.1m-9.2 9.2l-2.1 2.1"/>',
);
const INFO = icon('<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6m0-10v.1"/>');
const BUG = icon(
  '<ellipse cx="12" cy="14" rx="5" ry="6.5"/><path d="M12 9v11M9 8a3 3 0 0 1 6 0M7 12L3 9m4 6H2.5m5 3L4 21M17 12l4-3m-4 6h4.5m-5 3l3.5 3"/>',
);

/** What the menu may see and do of the game. */
export interface Adjustable {
  /** A sum of the sort she is given now. */
  sample: string;
  chooseSums(): Promise<boolean>;
  /** To be told that what is on the screen is no longer right. */
  onChange(): void;
  learned: ReadonlySet<Spell>;
  learnAllSpells(): void;
  reached: ReadonlySet<string>;
  reachEverywhere(): void;
  known: ReadonlySet<Bud>;
  learnTree(): void;
}

type Sub = "sums" | "about" | "debug" | Language;

/** The menu, and its two sheets, until one of them is closed. */
export async function openOptions(panels: Panels, game: Adjustable): Promise<void> {
  for (;;) {
    const sub = await menu(panels, game.sample);
    if (!sub) return;
    if (sub === "sums") {
      if (!(await game.chooseSums())) return;
    } else if (sub === "about" || sub === "debug") {
      if (!(await (sub === "about" ? about(panels) : debug(panels, game)))) return;
    } else {
      // And the menu again, which now speaks it.
      choose(sub);
      game.onChange();
    }
  }
}

function menu(panels: Panels, sample: string): Promise<Sub | null> {
  return panels.sheet<Sub>(words().options.title, true, (sheet, finish) => {
    const { options } = words();
    const flags = LANGUAGE_CODES.map(
      (code) =>
        `<button data-id="${code}" lang="${code}" aria-pressed="${code === language()}">${FLAGS[code]}<small>${LANGUAGES[code]}</small></button>`,
    );
    sheet.classList.add("options");
    sheet.innerHTML = `<header><h1>${options.title}</h1></header><button data-id="sums">${panels.img("rune.plus", 1)}<span>${options.sums}</span><b>${sample}</b></button><div class="languages" role="group" aria-label="${options.language}">${flags.join("")}</div><button data-id="about">${INFO}<span>${options.about}</span>${NEXT}</button><button data-id="debug">${BUG}<span>${options.debug}</span>${NEXT}</button>`;
    for (const button of sheet.querySelectorAll("button"))
      button.onclick = () => finish(button.dataset.id as Sub);
    return undefined;
  });
}

/** A sheet of the menu. True is back to the menu, null is closed. */
function submenu(
  panels: Panels,
  title: string,
  html: string,
  fill?: (sheet: HTMLElement) => void,
): Promise<true | null> {
  return panels.sheet<true>(title, true, (sheet, finish) => {
    sheet.classList.add("options");
    sheet.innerHTML = `<header><button class="back" aria-label="${words().buttons.back}">${NEXT}</button><h1>${title}</h1></header>${html}`;
    const back = sheet.querySelector<HTMLButtonElement>(".back");
    if (back) back.onclick = () => finish(true);
    fill?.(sheet);
    return undefined;
  });
}

const about = (panels: Panels) =>
  submenu(
    panels,
    words().options.about,
    `${panels.img("mage.1.idle", 3)}<h2>Mathemagicum</h2><p>${words().options.version} ${version}</p><p>${words().options.what}</p><p>© 2026 Marko Ivankovic<br>${words().options.code}: PolyForm Noncommercial 1.0.0<br>${words().options.art}: CC BY-NC-ND 4.0</p><p><a href="${HOME}" target="_blank" rel="noopener noreferrer">${HOME.replace("https://", "")}</a></p>`,
  );

const debug = (panels: Panels, game: Adjustable) =>
  submenu(
    panels,
    words().options.debug,
    `<button data-id="spells">${panels.img("rune.plus", 1)}<span>${words().options.allSpells}</span><i></i></button><button data-id="places">${panels.img("rune.portal", 1)}<span>${words().options.allPlaces}</span><i></i></button><button data-id="tree">${panels.img("icon.bloom", 1)}<span>${words().options.allTree}</span><i></i></button>`,
    (sheet) => {
      const row = (id: string, isOn: () => boolean, enable: () => void) => {
        const button = sheet.querySelector<HTMLButtonElement>(`[data-id="${id}"]`);
        const tick = button?.querySelector("i");
        if (!button || !tick) return;
        const draw = () => {
          button.disabled = isOn();
          tick.innerHTML = isOn() ? CHECK : "";
        };
        button.onclick = () => {
          enable();
          draw();
        };
        draw();
      };
      row(
        "spells",
        () => SPELLS.every((spell) => game.learned.has(spell)),
        () => game.learnAllSpells(),
      );
      row(
        "places",
        () => PLACES.every(({ id }) => game.reached.has(id)),
        () => game.reachEverywhere(),
      );
      row(
        "tree",
        () => BUDS.every((bud) => game.known.has(bud)),
        () => game.learnTree(),
      );
    },
  );
