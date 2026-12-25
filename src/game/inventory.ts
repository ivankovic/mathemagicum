// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** The groups the inventory is shown in. All are always there, empty or not. */

import { CROPS, type Crop } from "../spells/spellbook";
import { PIECES, type PieceName } from "../world/room";

/** Whatever can be carried. Its picture is the sprite `icon.<item>`. */
export type Item = Crop | PieceName;

export const GROUPS: readonly { name: string; items: readonly Item[] }[] = [
  { name: "Crops", items: CROPS },
  { name: "Household Items", items: PIECES },
  // Nothing in the game belongs here yet.
  { name: "Machines", items: [] },
];
