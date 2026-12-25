// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The options menu, behind the button in the corner.
 *
 * It is for whoever set the tablet up, so unlike the rest of the game it is in words.
 */

import { version } from "../../package.json";
import { BUDS, type Bud } from "../game/tree";
import { SPELLS, type Spell } from "../spells/spellbook";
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
export interface Debuggable {
  learned: ReadonlySet<Spell>;
  learnAllSpells(): void;
  known: ReadonlySet<Bud>;
  learnTree(): void;
}

type Sub = "about" | "debug";

/** The menu, and its two sheets, until one of them is closed. */
export async function openOptions(panels: Panels, game: Debuggable): Promise<void> {
  for (;;) {
    const sub = await menu(panels);
    if (!sub) return;
    if (!(await (sub === "about" ? about(panels) : debug(panels, game)))) return;
  }
}

function menu(panels: Panels): Promise<Sub | null> {
  return panels.sheet<Sub>("Options", true, (sheet, finish) => {
    sheet.classList.add("options");
    sheet.innerHTML = `<header><h1>Options</h1></header><button data-id="about">${INFO}<span>About</span>${NEXT}</button><button data-id="debug">${BUG}<span>Debug</span>${NEXT}</button>`;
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
    sheet.innerHTML = `<header><button class="back" aria-label="Back">${NEXT}</button><h1>${title}</h1></header>${html}`;
    const back = sheet.querySelector<HTMLButtonElement>(".back");
    if (back) back.onclick = () => finish(true);
    fill?.(sheet);
    return undefined;
  });
}

const about = (panels: Panels) =>
  submenu(
    panels,
    "About",
    `${panels.img("mage.1.idle", 3)}<h2>Mathemagicum</h2><p>Version ${version}</p><p>A free-to-play, source-available, on-device educational game.</p><p>© 2026 Marko Ivankovic<br>Code: PolyForm Noncommercial 1.0.0<br>Art: CC BY-NC-ND 4.0</p><p><a href="${HOME}" target="_blank" rel="noopener noreferrer">${HOME.replace("https://", "")}</a></p>`,
  );

const debug = (panels: Panels, game: Debuggable) =>
  submenu(
    panels,
    "Debug",
    `<button data-id="spells">${panels.img("rune.plus", 1)}<span>Enable all spells</span><i></i></button><button data-id="tree">${panels.img("icon.bloom", 1)}<span>Enable the whole tree</span><i></i></button>`,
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
        "tree",
        () => BUDS.every((bud) => game.known.has(bud)),
        () => game.learnTree(),
      );
    },
  );
