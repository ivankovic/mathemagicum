// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import type { Point } from "./world/iso";

const KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export interface Press extends Point {
  /** A finger moving while down, rather than coming down. */
  dragged: boolean;
}

/** Arrow keys or WASD to steer; taps and drags on the world. */
export class Input {
  private readonly held = new Set<string>();
  private presses: Press[] = [];

  /** While `paused` says so, keys belong to whatever is open and not to walking. */
  constructor(
    target: HTMLElement,
    private readonly paused: () => boolean,
  ) {
    window.addEventListener("keydown", (event) => {
      if (!(event.code in KEYS) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (paused()) return;
      this.held.add(event.code);
      event.preventDefault();
    });
    window.addEventListener("keyup", (event) => this.held.delete(event.code));
    window.addEventListener("blur", () => this.held.clear());
    let down: Point | null = null;
    target.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      down = { x: event.clientX, y: event.clientY };
      this.presses.push({ ...down, dragged: false });
    });
    target.addEventListener("pointermove", (event) => {
      if (!event.isPrimary || !(event.buttons & 1) || !down) return;
      // A finger is never quite still. Only a real move turns a tap into a drag.
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) < 24) return;
      const last = this.presses.at(-1);
      if (last?.dragged) this.presses.pop();
      this.presses.push({ x: event.clientX, y: event.clientY, dragged: true });
    });
    for (const end of ["pointerup", "pointercancel"] as const)
      window.addEventListener(end, () => {
        down = null;
      });
  }

  /** The direction held, as seen on the screen. */
  get steer(): Point {
    if (this.paused()) this.held.clear();
    let [x, y] = [0, 0];
    for (const key of this.held) {
      x += KEYS[key]?.[0] ?? 0;
      y += KEYS[key]?.[1] ?? 0;
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }

  takePresses(): Press[] {
    const presses = this.presses;
    this.presses = [];
    return presses;
  }
}
