// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** One of the threads that share out the drawing: it is told which sprites, and sends them back. */

import { jobs } from "./jobs";

declare const self: Worker;

const all = jobs();
self.onmessage = ({ data }: MessageEvent<number>) => {
  const job = all[data];
  if (!job) throw new Error(`there is no sprite ${data}`);
  self.postMessage({ index: data, drawn: job.draw() });
};
