// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The groups the inventory is shown in. All are always there, empty or not. */

import { CROPS, type Crop } from "../spells/spellbook";
import { CHARMS, type CharmName } from "../world/charms";
import { PIECES, type PieceName } from "../world/room";

/** Whatever can be carried. Its picture is the sprite `icon.<item>`. */
export type Item = Crop | PieceName | CharmName;

export const GROUPS: readonly { name: string; items: readonly Item[] }[] = [
  { name: "Crops", items: CROPS },
  { name: "Household Items", items: PIECES },
  // What works by light. These are never used up: once she knows how to grow one, there is another.
  { name: "Machines", items: CHARMS },
];
