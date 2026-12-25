// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * The inside of a building: a floor, and the furniture on it. The cottage's
 * can be built out a square at a time; nobody else's house is hers to change.
 *
 * The floor is all that is kept. Where the walls are, and which of them are cut
 * low so as not to hide the room behind them, is worked out from it.
 */

import { type Point, unproject } from "./iso";
import { World } from "./world";

export const PIECES = [
  "bed",
  "table",
  "chair",
  "stove",
  "shelf",
  "lamp",
  "sink",
  "bath",
  "plant",
] as const;
export type PieceName = (typeof PIECES)[number];
export const isPiece = (name: string | null): name is PieceName =>
  (PIECES as readonly string[]).includes(name ?? "");

/** Only found where they are: they cannot be bought, moved or carried off. */
export const FIXTURES = [
  "crate",
  "barrel",
  "easel",
  "globe",
  "works",
  "telescope",
  "chest",
  "clock",
  "counter",
  "till",
] as const;
export type Fixture = (typeof FIXTURES)[number];
export type PieceKind = PieceName | Fixture;
export const isFixture = (name: PieceKind): name is Fixture =>
  (FIXTURES as readonly string[]).includes(name);

/** What the walls and the floor are of. */
/** Homes are papered, each in its own colour. */
export const PAPERS = ["home", "sky", "rose", "sage"] as const;
export const STYLES = [...PAPERS, "stone", "timber"] as const;
export type Style = (typeof STYLES)[number];
/** How many kinds of rug there are. */
export const RUGS = 4;
/** Some furniture comes in more than one colour. */
export const TINTS = 3;
export const TINTED: readonly PieceKind[] = ["bed", "chair", "plant"];

/** These take up two squares. The rest take one. */
export const LONG: readonly PieceKind[] = ["bed", "bath"];
/** These can be got into, and stayed in. */
export const SEATS: readonly PieceKind[] = ["bed", "bath", "chair"];
/** These can be lit and put out. */
export const FIRES: readonly PieceKind[] = ["stove", "lamp"];

export interface Piece {
  name: PieceKind;
  /** The far corner of the squares it stands on. */
  col: number;
  row: number;
  /** Which way its front is: 0 to +y, 1 to +x, 2 to -y, 3 to -x. */
  turn: number;
  lit: boolean;
  /** Which of its colours it is. */
  tint?: number;
}

/** The direction each `turn` faces. */
export const FRONT: readonly Point[] = [
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: -1, y: 0 },
];

const SIZE = 19;
const BESIDE = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

type Place = Pick<Piece, "name" | "col" | "row" | "turn" | "tint">;

/** The squares a piece stands on. */
export function squaresOf({ name, col, row, turn }: Place): Point[] {
  const squares = [{ x: col, y: row }];
  if (LONG.includes(name)) squares.push(turn % 2 ? { x: col + 1, y: row } : { x: col, y: row + 1 });
  return squares;
}

/** The middle of what it stands on, which is where its picture belongs. */
export function middleOf(piece: Place): Point {
  const squares = squaresOf(piece);
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length + 0.5;
  return { x: mean(squares.map((s) => s.x)), y: mean(squares.map((s) => s.y)) };
}

export class Room extends World {
  readonly floor = new Set<number>();
  readonly pieces: Piece[] = [];
  /** Floorboards of a darker wood. */
  dark = false;
  /** Two squares each way, from its far corner. It is walked on, and stood on. */
  rug: (Point & { kind: number }) | null = null;
  /** The square just inside the door, always kept clear, and the mat outside it. */
  readonly entry: Point = { x: 9, y: 10 };
  readonly mat: Point = { x: 9, y: 11 };

  constructor(
    wide = 5,
    deep = 4,
    readonly style: Style = "home",
    /** Whether it is hers, to build on and to furnish. */
    readonly own = true,
  ) {
    super(SIZE);
    const left = this.entry.x - (wide >> 1);
    for (let row = this.mat.y - deep; row < this.mat.y; row++)
      for (let col = left; col < left + wide; col++) this.build(col, row);
    this.setTile(this.mat.x, this.mat.y, { kind: "land", level: 0 });
    Object.assign(this.spawn, { x: this.entry.x + 0.5, y: this.entry.y + 0.5 });
  }

  private key(col: number, row: number): number {
    return col + row * SIZE;
  }

  hasFloor(col: number, row: number): boolean {
    return col >= 0 && col < SIZE && this.floor.has(this.key(col, row));
  }

  *squares(): Generator<Point> {
    for (const key of this.floor) yield { x: key % SIZE, y: Math.floor(key / SIZE) };
  }

  // ------------------------------------------------------------ the floor

  /** Next to the floor, and neither on the doorstep nor off the edge of the plot. */
  canBuild(col: number, row: number): boolean {
    if (col < 1 || row < 1 || col >= SIZE - 1 || row >= SIZE - 1) return false;
    if (col === this.mat.x && row >= this.mat.y) return false;
    return !this.hasFloor(col, row) && BESIDE.some(([dx, dy]) => this.hasFloor(col + dx, row + dy));
  }

  build(col: number, row: number): void {
    this.floor.add(this.key(col, row));
    this.setTile(col, row, { kind: "land", level: 0 });
    this.version++;
  }

  /** Nothing on it, nobody on it, and the rest of the house still in one piece without it. */
  canRemove(col: number, row: number, standing: Point): boolean {
    if (!this.hasFloor(col, row) || this.pieceAt(col, row)) return false;
    if (col === this.entry.x && row === this.entry.y) return false;
    if (col === standing.x && row === standing.y) return false;
    const seen = new Set([this.key(col, row), this.key(this.entry.x, this.entry.y)]);
    const queue = [this.entry];
    for (let at = queue.pop(); at; at = queue.pop())
      for (const [dx, dy] of BESIDE) {
        const next = { x: at.x + dx, y: at.y + dy };
        const key = this.key(next.x, next.y);
        if (seen.has(key) || !this.hasFloor(next.x, next.y)) continue;
        seen.add(key);
        queue.push(next);
      }
    return seen.size === this.floor.size;
  }

  remove(col: number, row: number): void {
    this.floor.delete(this.key(col, row));
    this.setTile(col, row, { kind: "water" });
    this.version++;
  }

  /**
   * Which of these squares can be built, or taken up, one after another, in an
   * order that works. One may only be possible once its neighbour is done.
   */
  inOrder(squares: readonly Point[], spell: "plus" | "minus", standing: Point): Point[] {
    const left = [...squares];
    const done: Point[] = [];
    const works = ({ x, y }: Point) =>
      spell === "plus" ? this.canBuild(x, y) : this.canRemove(x, y, standing);
    const version = this.version;
    for (let i = left.findIndex(works); i >= 0; i = left.findIndex(works)) {
      const [at] = left.splice(i, 1) as [Point];
      if (spell === "plus") this.build(at.x, at.y);
      else this.remove(at.x, at.y);
      done.push(at);
    }
    // It was only a rehearsal.
    for (const at of done)
      if (spell === "plus") this.remove(at.x, at.y);
      else this.build(at.x, at.y);
    this.version = version;
    return done;
  }

  /** The walls on the two far sides of a square. The near sides are left open to look in by. */
  wallsOf(col: number, row: number): { side: 0 | 1; low: boolean }[] {
    const walls: { side: 0 | 1; low: boolean }[] = [];
    for (const side of [0, 1] as const) {
      const [dx, dy] = side === 0 ? [-1, 0] : [0, -1];
      if (this.hasFloor(col + dx, row + dy)) continue;
      // A full wall hides about two squares of whatever is behind it.
      let low = false;
      for (let back = 1; back <= 2; back++)
        for (let along = 0; along <= 2; along++)
          if (this.hasFloor(col + dx * back + dy * along, row + dy * back + dx * along)) low = true;
      walls.push({ side, low });
    }
    return walls;
  }

  // -------------------------------------------------------- the furniture

  pieceAt(col: number, row: number): Piece | undefined {
    return this.pieces.find((p) => squaresOf(p).some((s) => s.x === col && s.y === row));
  }

  private fits(place: Place, standing: Point, except?: Piece): boolean {
    return squaresOf(place).every(({ x, y }) => {
      const there = this.pieceAt(x, y);
      return (
        this.hasFloor(x, y) &&
        (!there || there === except) &&
        !(x === this.entry.x && y === this.entry.y) &&
        !(x === standing.x && y === standing.y)
      );
    });
  }

  /** How a piece would stand here, with its back to a wall if there is one; or null. */
  placing(name: PieceKind, col: number, row: number, standing: Point): Place | null {
    const besideWall = !this.hasFloor(col - 1, row) && this.hasFloor(col, row - 1);
    for (const turn of besideWall ? [1, 0] : [0, 1])
      for (const back of LONG.includes(name) ? [0, 1] : [0]) {
        const { x, y } = FRONT[turn] as Point;
        const place = { name, col: col - x * back, row: row - y * back, turn };
        if (this.fits(place, standing)) return place;
      }
    return null;
  }

  put(place: Place): void {
    this.pieces.push({ ...place, lit: true });
    this.version++;
  }

  takeUp(piece: Piece): void {
    this.pieces.splice(this.pieces.indexOf(piece), 1);
    this.version++;
  }

  /** Turn a piece to the next way round that there is room for. */
  turnRound(piece: Piece, standing: Point): boolean {
    for (const by of [1, 2, 3]) {
      const turn = (piece.turn + by) % 4;
      if (!this.fits({ ...piece, turn }, standing, piece)) continue;
      piece.turn = turn;
      this.version++;
      return true;
    }
    return false;
  }

  /** How many things are alight. */
  get fires(): number {
    return this.pieces.filter((p) => p.lit && FIRES.includes(p.name)).length;
  }

  light(piece: Piece): void {
    piece.lit = !piece.lit;
    this.version++;
  }

  // ------------------------------------------------ being a world to walk in

  override isBlocked(col: number, row: number): boolean {
    return this.pieceAt(col, row) !== undefined;
  }

  override canPlant(): boolean {
    return false;
  }

  /** There is a square under every point, floor or not: it may be about to be floor. */
  override pick(sx: number, sy: number): Point {
    return unproject(sx, sy, 0);
  }
}

/** The house as it is found. */
export function buildCottage(): Room {
  const room = new Room();
  for (const [name, col, row, turn] of [
    ["bed", 7, 7, 0],
    ["lamp", 8, 7, 0],
    ["stove", 9, 7, 0],
    ["shelf", 10, 7, 0],
    ["chair", 10, 9, 1],
    ["table", 11, 9, 0],
  ] as const)
    room.put({ name, col, row, turn });
  return room;
}

/** Waiting in the basket, to find a place for. */
export const TO_UNPACK: readonly PieceName[] = ["sink", "bath", "plant"];
