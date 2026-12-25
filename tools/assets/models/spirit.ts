// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Garden spirits: round, mossy, knee high, with a sprout on top and a lantern for a heart. */

import type { COATS } from "../../../src/world/spirits";
import { Figure, type Finish, type Vec } from "../figure";
import { INK } from "../ink";
import { length, noise } from "../noise";
import type { Color } from "../voxel";

/** Standing, asleep, or a step out of eight. */
export type SpiritPose = "idle" | "sit" | { step: number };

const SIDES = [-1, 1] as const;
const BRASS = 0xe8b64a;
const LOOKS: Record<
  (typeof COATS)[number],
  { fur: Color; tuft: Color; belly: Color; leaf: Color }
> = {
  moss: { fur: 0x86c25a, tuft: 0x6fae49, belly: 0xf4efc4, leaf: 0x4f9f45 },
  rose: { fur: 0xf2a3b3, tuft: 0xe38a9f, belly: 0xfff0e2, leaf: 0x67b558 },
  sky: { fur: 0x86c5e0, tuft: 0x6cb0d2, belly: 0xf2f8ea, leaf: 0x58ab7c },
};

export function spirit(coat: (typeof COATS)[number], pose: SpiritPose): Figure {
  const { fur, tuft, belly, leaf } = LOOKS[coat];
  const body = new Figure();
  const walking = typeof pose === "object";
  const phase = walking ? (pose.step / 8) * Math.PI * 2 : 0;
  const asleep = pose === "sit";
  const low = asleep ? 0.8 : 1;
  const mid = asleep ? 4.4 : 6.2 + (walking ? Math.abs(Math.sin(phase)) * 0.7 : 0);
  const shag = (f: number, r: number, u: number) =>
    noise(f + 40, r + 40, u + 40, 1.4, 61) > 0.6 ? tuft : fur;

  for (const side of SIDES) {
    const swing = walking ? Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 1.7 : asleep ? 2.4 : 0.3;
    const lift = walking ? Math.max(0, Math.cos(phase + (side > 0 ? 0 : Math.PI))) * 0.9 : 0;
    body.egg({ blend: 1, melt: 0.5, paint: tuft }, [swing, side * 2, 0.95 + lift], [1.8, 1.3, 1]);
    const arm = walking ? -swing * 0.8 : 0.8;
    body.limb(
      { blend: 2, melt: 0.8, paint: shag },
      [0.4, side * 4, mid + 0.4],
      [1.4 + arm, side * 5, mid - 1.8],
      1.15,
      0.95,
    );
  }
  const hide: Finish = {
    ...{ blend: 2, melt: 1.2 },
    paint: (f, r, u) => {
      // A lantern in its middle, in a ring of brass.
      const heart = length(r, u - mid + 1.7);
      if (f > 2.6 && heart < 1.25) return asleep ? 0xd9a83e : 0xfff2a0;
      if (f > 2.4 && heart < 1.95) return BRASS;
      if (f > 1.4 && length(r, (u - mid + 1.2) * 0.9) < 3.1) return belly;
      const [er, eu] = [Math.abs(r) - 1.75, u - mid - 2.1];
      if (f > 2) {
        if (asleep) {
          if (Math.abs(eu + er * er * 0.45) < 0.32 && Math.abs(er) < 1) return INK;
        } else {
          if (length(er + 0.2, eu) < 0.72) return INK;
          if (length(er, eu * 0.88) < 1.38) return 0xfffdf6;
        }
        if (length(er - 0.9, eu + 1.9) < 0.75) return 0xf59a92;
        if (Math.abs(r) < 0.7 && Math.abs(eu + 1.5 - r * r * 0.6) < 0.24) return INK;
      }
      return shag(f, r, u);
    },
  };
  body.egg(hide, [0, 0, mid], [4.5, 4.7, 5.2 * low]);
  body.egg({ blend: 3, paint: 0xe99a5e }, [4.35, 0, mid + 1.2], [0.75, 0.8, 0.65]);

  const top: Vec = [0, 0, mid + 5 * low];
  const nod = walking ? Math.sin(phase * 2) * 0.5 : asleep ? 1.4 : 0;
  const tip: Vec = [nod * 0.6, 0, top[2] + 2.2];
  body.limb({ blend: 4, paint: leaf }, top, tip, 0.45, 0.38);
  for (const side of SIDES) {
    body.limb(
      { blend: 4, melt: 0.3, paint: leaf },
      tip,
      [tip[0] - 0.3 + nod, side * 2.9, tip[2] + (asleep ? -0.8 : 1.3)],
      0.5,
      1.15,
    );
    // Ears like leaves as well.
    body.limb(
      { blend: 5 + side, melt: 0.3, paint: tuft },
      [-0.4, side * 3.2, mid + 3.2 * low],
      [-1.2, side * 5.6, mid + (asleep ? 3 : 5.2)],
      1.15,
      0.4,
    );
  }
  return body;
}
