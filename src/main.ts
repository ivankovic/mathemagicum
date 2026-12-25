// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import "./style.css";
import { dressUp } from "./dresser/dresser";
import { loadAtlas } from "./engine/atlas";
import { Renderer, SEA } from "./engine/renderer";
import { Game, SAMPLES } from "./game/game";
import { Input } from "./input";
import { buildRoomScene, buildScene, layRoom, layThings, place } from "./scene";
import { Hud } from "./ui/hud";
import { Panels } from "./ui/panel";
import { daylightAt, indoorLight, sunbeamAt } from "./world/daylight";
import { buildIsland } from "./world/island";
import { type Point, project, screenToGround } from "./world/iso";
import { shadeAt } from "./world/regions";
import type { Ground, World } from "./world/world";

const MARKER_FRAMES = 6;
/** How far above her the camera looks indoors, so that the basket hides less of the room. */
const LIFT = 56;
/** Round the edges of a room. */
const DARK = [0.15, 0.12, 0.2] as const;
/** How much of each colour the grove's shade takes away. */
const GLOOM = [0.42, 0.24, 0.2] as const;

/** What each kind of ground is on the map, taking turns at each step up a hill. */
const ON_MAP: Record<Ground, readonly [string, string]> = {
  grass: ["#70ba49", "#5ba33e"],
  dirt: ["#d2a164", "#d2a164"],
  sand: ["#f6e0a2", "#f6e0a2"],
  paved: ["#a9a39c", "#a9a39c"],
  rock: ["#9a8d82", "#857a71"],
  frost: ["#f5f9fb", "#d9e4ec"],
};

/** The island from straight above, one pixel to a tile. */
function drawMap(world: World): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = world.size;
  const ink = canvas.getContext("2d");
  if (!ink) return "";
  for (let row = 0; row < world.size; row++)
    for (let col = 0; col < world.size; col++) {
      const tile = world.tile(col, row);
      if (tile.kind === "water") ink.fillStyle = "#42a6cf";
      else if (tile.kind === "bridge") ink.fillStyle = "#a67c4e";
      else if (tile.kind === "stairs") ink.fillStyle = "#d2a164";
      else {
        const [light, dark] = ON_MAP[world.corner(col, row)];
        ink.fillStyle = tile.level % 2 || light === dark ? light : dark;
      }
      ink.fillRect(col, row, 1, 1);
    }
  return canvas.toDataURL();
}

async function start(): Promise<void> {
  const canvas = document.querySelector("canvas");
  const root = document.querySelector<HTMLElement>("#ui");
  if (!canvas || !root) throw new Error("the page is incomplete");
  const atlas = await loadAtlas();
  const world = buildIsland();
  const panels = new Panels(root, atlas);
  const game = new Game(world, atlas, panels, drawMap(world));
  const { mage } = game;
  const outdoors = { scene: buildScene(world, atlas), laid: world.version };
  const indoors = { scene: buildRoomScene(game.room, atlas), room: game.room, laid: -1 };
  const hud = new Hud(
    root,
    panels,
    (tool) => void game.take(tool),
    () => void (panels.open || game.chooseSums()),
    () => void game.openOptions(),
    () => void game.openTree(),
  );
  game.onChange = () =>
    hud.show({ ...game, known: game.known, sample: SAMPLES[game.ladder.band] ?? "" });
  game.onChange();
  const input = new Input(canvas, () => panels.open);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panels.open && game.tool) void game.take(game.tool);
  });

  let renderer = new Renderer(canvas, atlas);
  const fit = () => renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  fit();
  window.addEventListener("resize", fit);
  // A tablet takes the graphics away from a page left in the background.
  let lost = false;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    renderer = new Renderer(canvas, atlas);
    fit();
    lost = false;
  });

  const target = (): Point => {
    const at = project(mage.x, mage.y, mage.z);
    return { x: at.x, y: at.y - (game.indoors ? LIFT : 0) };
  };
  const focus = target();
  let marker: { at: Point; since: number } | null = null;
  game.onTravel = async () => {
    root.classList.add("travelling");
    await new Promise((resolve) => setTimeout(resolve, 650));
    root.classList.remove("travelling");
    // The camera goes through as well, or it would sweep across the island after her.
    requestAnimationFrame(() => Object.assign(focus, target()));
  };

  const toScreen = (x: number, y: number): Point => {
    const at = project(x, y, game.world.heightAt(x, y) ?? 0);
    const corner = renderer.corner(focus.x, focus.y);
    const scale = renderer.zoom / window.devicePixelRatio;
    return { x: (at.x - corner.x) * scale, y: (at.y - corner.y) * scale };
  };

  let before = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const seconds = Math.min(0.1, Math.max(0, now - before) / 1000);
    before = now;
    if (lost) return;

    for (const press of input.takePresses()) {
      const scale = window.devicePixelRatio / renderer.zoom;
      const corner = renderer.corner(focus.x, focus.y);
      const at = [corner.x + press.x * scale, corner.y + press.y * scale] as const;
      const end = press.dragged ? game.walkTo(...at) : game.tap(...at);
      marker = end && { at: end, since: now };
    }
    game.update(seconds, screenToGround(input.steer.x, input.steer.y));
    if (!mage.travelling) marker = null;

    const ease = 1 - Math.exp(-seconds * 7);
    const aim = target();
    focus.x += (aim.x - focus.x) * ease;
    focus.y += (aim.y - focus.y) * ease;

    if (outdoors.laid !== world.version) {
      outdoors.laid = world.version;
      layThings(outdoors.scene, world, atlas);
    }
    const { room } = game;
    if (indoors.room !== room || indoors.laid !== room.version) {
      Object.assign(indoors, { room, laid: room.version });
      layRoom(indoors.scene, room, atlas);
    }
    const { scene } = game.indoors ? indoors : outdoors;
    game.draw(scene);
    if (marker) {
      const spot = place(
        marker.at.x,
        marker.at.y,
        game.world.heightAt(marker.at.x, marker.at.y) ?? 0,
      );
      const step = Math.floor((now - marker.since) / 110) % MARKER_FRAMES;
      scene.moving.add(atlas.get("marker"), spot.x, spot.y, spot.depth + 3, step);
    }
    const daylight = daylightAt(game.hour);
    // By night there is less for the trees to keep out.
    const shade = game.indoors ? 0 : shadeAt(mage.x, mage.y) * (1 - 0.6 * daylight.lamps);
    renderer.render(scene, renderer.corner(focus.x, focus.y), Math.floor(now / 170), {
      ...(game.indoors
        ? {
            daylight: {
              ...daylight,
              sky: indoorLight(game.hour, room.fires),
              key: [0, 0, 0] as const,
              // A fire can be seen to be lit by day as well.
              lamps: Math.max(0.2, daylight.lamps),
            },
            sunbeam: sunbeamAt(game.hour),
            beyond: DARK,
            wild: 0,
          }
        : {
            daylight: {
              ...daylight,
              sky: daylight.sky.map((c, i) => c * (1 - shade * (GLOOM[i] ?? 0))) as [
                number,
                number,
                number,
              ],
            },
            beyond: SEA,
            wild: Math.max(shade, daylight.lamps),
          }),
    });
  };
  requestAnimationFrame(frame);

  // What the browser test drives and asserts on.
  const settled = () => Math.hypot(focus.x - target().x, focus.y - target().y) < 2;
  Object.assign(window, {
    __mathemagicum: { world, mage, game, panels, atlas, toScreen, settled },
  });
  await dressUp(panels, atlas);
  await game.start();
}

start().catch((error: unknown) => {
  console.error(error);
  document.body.classList.add("failed");
});
