// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The flags the languages are chosen by. A language is not a country, so the first two say
 * whose variety of it this is with the big flag, and which language with the small one.
 */

import type { Language } from "../lang";

const rect = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const flag = (width: number, height: number, inside: string) =>
  `<svg viewBox="-1 -1 ${width + 2} ${height + 2}" aria-hidden="true">${inside}</svg>`;
const EDGE = "#261e2c";
const edge = (x: number, y: number, w: number, h: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${EDGE}" stroke-width="1.2"/>`;

/** Five points, the first straight up. */
const star = (cx: number, cy: number, r: number) => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const [far, turn] = [i % 2 ? r * 0.38 : r, (i / 5) * Math.PI];
    return `${(cx + Math.sin(turn) * far).toFixed(2)},${(cy - Math.cos(turn) * far).toFixed(2)}`;
  });
  return `<polygon points="${points.join(" ")}" fill="#ffcc00"/>`;
};

const EUROPE =
  rect(0, 0, 60, 40, "#003399") +
  Array.from({ length: 12 }, (_, i) => {
    const turn = (i / 6) * Math.PI;
    return star(30 + Math.sin(turn) * 12, 20 - Math.cos(turn) * 12, 2.6);
  }).join("");

/** At its place in the corner; it is drawn 60 by 30. */
const union = (x: number, y: number, width: number) =>
  `<svg x="${x}" y="${y}" width="${width}" height="${width / 2}" viewBox="0 0 60 30">${rect(0, 0, 60, 30, "#012169")}<path d="M0 0L60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0L30 15M60 30L30 15" stroke="#c8102e" stroke-width="2" transform="translate(-.6 1)"/><path d="M60 0L30 15M0 30L30 15" stroke="#c8102e" stroke-width="2" transform="translate(-.6 -1)"/><path d="M30 0V30M0 15H60" stroke="#fff" stroke-width="10"/><path d="M30 0V30M0 15H60" stroke="#c8102e" stroke-width="6"/></svg>`;

const SWISS =
  rect(0, 0, 40, 40, "#da291c") +
  rect(16.25, 7.5, 7.5, 25, "#fff") +
  rect(7.5, 16.25, 25, 7.5, "#fff");
const german = (x: number, y: number, w: number, h: number) =>
  rect(x, y, w, h / 3, "#000") +
  rect(x, y + h / 3, w, h / 3, "#dd0000") +
  rect(x, y + (h * 2) / 3, w, h / 3, "#ffcc00");

/** Red, white and blue, with the chequered shield, and its crown of five small ones left plain. */
const SHIELD = "M22 11h16v12q0 7-8 8-8-1-8-8z";
const CROATIAN = [
  rect(0, 0, 60, 13.4, "#ff0000"),
  rect(0, 13.3, 60, 13.4, "#fff"),
  rect(0, 26.6, 60, 13.4, "#171796"),
  `<clipPath id="shield"><path d="${SHIELD}"/></clipPath><g clip-path="url(#shield)">`,
  ...Array.from({ length: 25 }, (_, i) => {
    const [x, y] = [22 + (i % 5) * 3.2, 11 + Math.floor(i / 5) * 4];
    return rect(x, y, 3.3, 4.1, i % 2 ? "#fff" : "#ff0000");
  }),
  `</g><path d="${SHIELD}" fill="none" stroke="#ff0000" stroke-width=".7"/>`,
  ...["#6fb9e6", "#171796", "#3a8fd0", "#171796", "#6fb9e6"].map(
    (blue, i) =>
      `<path d="M${22 + i * 3.2} 11l-.4-4.4 2-1.2 2 1.2-.4 4.4z" fill="${blue}" stroke="#fff" stroke-width=".4"/>`,
  ),
].join("");

export const FLAGS: Record<Language, string> = {
  en: flag(66, 46, EUROPE + edge(0, 0, 60, 40) + union(38, 32, 28) + edge(38, 32, 28, 14)),
  de: flag(46, 46, SWISS + edge(0, 0, 40, 40) + german(24, 31, 22, 15) + edge(24, 31, 22, 15)),
  hr: flag(60, 46, CROATIAN + edge(0, 0, 60, 40)),
};
