// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import type { Point } from "./iso";
import type { Ground } from "./walker";

const center = (cell: Point): Point => ({ x: cell.x + 0.5, y: cell.y + 0.5 });

/**
 * Whether two neighbouring tiles' middles can be walked between, found by
 * walking it: the path can then never promise a step the walker cannot take.
 */
function linked(world: Ground, a: Point, b: Point): boolean {
  const [from, to] = [center(a), center(b)];
  let before = from;
  for (let i = 1; i <= 8; i++) {
    const next = {
      x: from.x + ((to.x - from.x) * i) / 8,
      y: from.y + ((to.y - from.y) * i) / 8,
    };
    if (!world.canStep(before, next)) return false;
    before = next;
  }
  return true;
}

/** The cheapest first: a heap, because the island is too big to look through a list each time. */
class Queue {
  private readonly heap: { p: Point; total: number }[] = [];

  push(p: Point, total: number): void {
    const { heap } = this;
    let at = heap.length;
    for (let up = (at - 1) >> 1; at && (heap[up]?.total ?? 0) > total; up = (at - 1) >> 1) {
      heap[at] = heap[up] as { p: Point; total: number };
      at = up;
    }
    heap[at] = { p, total };
  }

  pop(): Point | undefined {
    const { heap } = this;
    const first = heap[0];
    const last = heap.pop();
    if (!last || !heap.length) return first?.p;
    let at = 0;
    for (;;) {
      let down = at * 2 + 1;
      if ((heap[down + 1]?.total ?? Number.POSITIVE_INFINITY) < (heap[down]?.total ?? 0)) down++;
      const child = heap[down];
      if (!child || child.total >= last.total) break;
      heap[at] = child;
      at = down;
    }
    heap[at] = last;
    return first?.p;
  }
}

/** Tiles looked at before giving up: plenty for anywhere on the screen, and quick when it is the sea. */
const LIMIT = 2500;

/**
 * The way from one point to another as tile middles to walk through, not
 * counting the tile already stood on. If the goal cannot be reached it leads to the
 * reachable tile nearest to it, so a tap on a tree walks up to the tree.
 */
export function findPath(world: Ground, start: Point, goal: Point, limit = LIMIT): Point[] {
  const { size } = world;
  const key = (p: Point) => p.x + p.y * size;
  const first = { x: Math.floor(start.x), y: Math.floor(start.y) };
  const target = { x: Math.floor(goal.x), y: Math.floor(goal.y) };
  const guess = (p: Point) => {
    const [dx, dy] = [Math.abs(p.x - target.x), Math.abs(p.y - target.y)];
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };

  const cost = new Map([[key(first), 0]]);
  const cameFrom = new Map<number, Point>();
  const done = new Set<number>();
  const open = new Queue();
  open.push(first, guess(first));
  let best = first;
  for (let here = open.pop(); here && done.size < limit; here = open.pop()) {
    if (done.has(key(here))) continue;
    done.add(key(here));
    if (guess(here) < guess(best)) best = here;
    if (guess(here) === 0) break;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const next = { x: here.x + dx, y: here.y + dy };
        if (done.has(key(next)) || !world.isOpen(next.x, next.y)) continue;
        const total = (cost.get(key(here)) ?? 0) + Math.hypot(dx, dy);
        if (total >= (cost.get(key(next)) ?? Number.POSITIVE_INFINITY)) continue;
        if (!linked(world, here, next)) continue;
        cost.set(key(next), total);
        cameFrom.set(key(next), here);
        open.push(next, total + guess(next));
      }
  }

  const path: Point[] = [];
  for (let p: Point | undefined = best; p && key(p) !== key(first); p = cameFrom.get(key(p)))
    path.unshift(center(p));
  return path;
}
