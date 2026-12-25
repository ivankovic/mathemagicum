// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Draws people while the game is running, with the very code that drew the
 * atlas. A thread of its own, for a picture takes a good part of a second on a
 * slow tablet. New orders replace the old ones, so it is one picture at a time.
 */

import { renderFigure } from "../../tools/assets/figure";
import { person } from "../../tools/assets/models/people";
import type { Order } from "./wardrobe";

declare const self: Worker;

let orders: Order[] = [];
let busy = false;

function next(): void {
  const order = orders.shift();
  busy = order !== undefined;
  if (!order) return;
  const { look, facing, pose } = order.shot;
  const sprite = renderFigure(person(look, pose), (facing / 8) * Math.PI * 2, { mirrored: true });
  self.postMessage({ key: order.key, sprite });
  setTimeout(next);
}

self.onmessage = ({ data }: MessageEvent<Order[]>) => {
  orders = data;
  if (!busy) next();
};
