// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import type { Look, Pose } from "../../tools/assets/models/people";
import type { Sprite as Drawn } from "../../tools/assets/voxel";

/** One picture of somebody. */
export interface Shot {
  look: Look;
  facing: number;
  pose: Pose;
}
export interface Order {
  key: string;
  shot: Shot;
}

/** The ways round that are drawn: the other three are these in a mirror. */
const RIGHTWARD = [1, 0, 7, 6, 5];

export const keyOf = ({ look, facing, pose }: Shot): string => JSON.stringify([look, facing, pose]);

/** Everything the game shows the mage doing, by the names of the pictures. */
export function everyShot(look: Look): Map<string, Shot> {
  const poses: [string, Pose][] = [
    ["idle", "idle"],
    ...Array.from({ length: 8 }, (_, step): [string, Pose] => [`walk.${step}`, { step }]),
    ["sit", "sit"],
  ];
  return new Map(
    poses.flatMap(([name, pose]) =>
      RIGHTWARD.map((facing) => [`mage.${facing}.${name}`, { look, facing, pose }] as const),
    ),
  );
}

/** Pictures of people as they come from the tailor, kept until they are finished with. */
export class Wardrobe {
  private readonly tailor = new Worker(new URL("./tailor.ts", import.meta.url), { type: "module" });
  private readonly drawn = new Map<string, Drawn>();
  /** Called at each new picture. */
  onDrawn: () => void = () => {};

  constructor() {
    this.tailor.onmessage = ({ data }: MessageEvent<{ key: string; sprite: Drawn }>) => {
      this.drawn.set(data.key, data.sprite);
      this.onDrawn();
    };
    this.tailor.onerror = (event) => console.error(`the tailor stopped: ${event.message}`);
  }

  get(shot: Shot): Drawn | undefined {
    return this.drawn.get(keyOf(shot));
  }

  /** What is wanted now, most wanted first. Whatever was wanted before no longer is. */
  want(shots: Iterable<Shot>): void {
    const orders = [...shots].map((shot) => ({ key: keyOf(shot), shot }));
    this.tailor.postMessage(orders.filter(({ key }) => !this.drawn.has(key)));
  }

  close(): void {
    this.tailor.terminate();
    this.drawn.clear();
  }
}
