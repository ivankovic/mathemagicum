// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Which language the game is speaking. Asked for afresh each time, as it can be changed at any moment. */

import { de } from "./de";
import { type Words, en } from "./en";
import { hr } from "./hr";

export type { Words } from "./en";

/** Each with what it calls itself, which is how somebody lost in another finds it. */
export const LANGUAGES = { en: "English", de: "Deutsch", hr: "Hrvatski" } as const;
export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[];

const WORDS: Record<Language, Words> = { en, de, hr };
const KEPT = "mathemagicum.language";

let now: Language = "en";

export const words = (): Words => WORDS[now];
export const language = (): Language => now;

export function speak(to: Language): void {
  now = to;
  if (typeof document !== "undefined") document.documentElement.lang = to === "de" ? "de-CH" : to;
}

/** The first of these that the game can speak, or English. */
export function firstSpoken(wanted: readonly (string | null | undefined)[]): Language {
  for (const tag of wanted) {
    const code = tag?.toLowerCase().split("-")[0];
    const found = LANGUAGE_CODES.find((language) => language === code);
    if (found) return found;
  }
  return "en";
}

/** The one chosen last time, or else the one the tablet is set to. */
export function speakAsBefore(): void {
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(KEPT);
  } catch {
    // A browser that keeps nothing: it can be chosen again.
  }
  speak(firstSpoken([kept, ...navigator.languages]));
}

/** Chosen by somebody, so it is still that the next time. */
export function choose(to: Language): void {
  speak(to);
  try {
    localStorage.setItem(KEPT, to);
  } catch {
    // As above.
  }
}

/** What something on the tree or on a card is called, and what it does. */
export const aboutOf = (what: keyof Words["about"]): string => {
  const { name, does } = words().about[what];
  return `${name}: ${does}`;
};
