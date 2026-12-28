# Mathemagicum

A free-to-play, source-available, on-device educational RPG. Isometric pixel
art, runs entirely in the browser: no server, no account, no network required
after the first load.

**This is version 2, started from nothing.** Version 1, the finished top-down
game with all its spells, shops and design documents, is on the
[`v1`](https://github.com/ivankovic/mathemagicum/tree/v1) branch.

## Status

An island 144 tiles across, with six spells to find on it and a garden to tend:

- **The village**, where it starts: the cottage, the garden and Vera's shop at one
  end; the square, Anton's tower and the neighbours' houses at the other.
- **The sacred grove**, south-west: the great tree in its ring of shining
  mushrooms. It is never quite day in there.
- **The port**, on the south shore: a quay, stores, piers, a ship and a lighthouse.
- **The city**, south-east: streets inside a wall with three gates, and a clock
  tower that tells the game's own time.
- **The mountain**, east: five flights of stairs up into the snow, to the
  observatory. Nora shows every place from there, which opens them all to the
  portal spell.

Each spell does in the world what its mathematics does on paper:

| | Spell | What it does | Who has it |
|---|---|---|---|
| plus | addition, on a number line | grows a crop one stage | known from the start |
| minus | subtraction, on the same line walked back | takes away a crop, tree, bush or stone | known from the start |
| dividers | measuring, on a map with rulers | travels to a place already walked to | Anton, up at the tower; he would like her to try it on the hilltop |
| six dots | multiplication, as rows and columns | does any of the above, or planting, to a whole rectangle | the great tree, in the grove, once its brambles are cleared |
| shares | division, as dealing into baskets | picks a whole ripe patch | Tomo, on a pier at the port, who has a bed of ripe carrots on the quay |
| hourglass | telling the time | turns the day on by some hours | Emil, under the city's clock, who would like to see the city by night |

Bruno says hello, Mira shows how to garden, and Lena explains the first two
spells. Tapping somebody again repeats their lesson. Whoever has a spell gives it at the
first tap, and then something to do with it there and then; only the great tree
wants work done first.

**Nothing is saved yet** but the language: a reload starts the island over. There is no sound.

## How it plays

- Tap the ground to walk; tap a person to talk; tap a ripe crop to pick it.
- Tap a seed or a rune, then what it is for. The squares it would work on are
  marked. Tap it again, or press Escape, to put it down.
- What you carry is always shown in the upper left, in three groups: Crops,
  Household Items and Machines. The groups are listed in `src/game/inventory.ts`.
- **Spirits and light** are the machines of this island. A spirit sleeps by the old sundial;
  a sum wakes it. It does what the cards in its row say, one after another and then again from
  the first, and it does what it was told and not what was meant (`src/world/spirits.ts`).
  Tap it, or its stone, to change its cards. Over its head is the card it is at.
- Around it grows what works by light (`src/world/charms.ts`). A beam is yes and no beam is no;
  it goes straight on until something is in the way. With one of them in hand, tap the ground to
  plant it and tap it again to turn it; with nothing in hand, tap it to touch, turn or take it.
- What there is to find out is a tree (`src/game/tree.ts`), behind the first button under
  Machines. It is paid for in crops. Before each is hers it is followed through once on paper
  (`src/spells/trace.ts`): what will the spirit have done, or which flowers will be lit?

  | Card | | Light | |
  |---|---|---|---|
  | pick, bring home | doing one thing and then another | bloom | on, while the sun is up |
  | sow, grow | the garden, kept going | touchstone | a switch, for a hand or a spirit |
  | repeat | a loop that is counted | mirror | turns a corner |
  | if | this one only when it is so | moonbud | not |
  | wait | until light comes to its stone | prism | or, and every way at once |
  | touch | the nearest touchstone: how spirits tell each other things | crystal | and |
  | | | skylily | lets lanterns go when it is lit |

  Two moonbuds that face each other remember, and one that shines on itself blinks.
- A spirit never does a sum for anybody. It grows things with drops of light, and it is given
  those ten at a time, for an addition.
- Tap any building to go in at its door, and stand on the mat to come out. No two
  are alike: homes are furnished by `src/world/furnish.ts`, and the rest are listed in
  `src/world/interiors.ts`. The furniture in other people's
  houses can be used, but not moved, and Nora, outside the observatory, shows the whole island.
- A slight wind goes over the island. What gives way to it, and how far, is in
  `src/world/wind.ts`; it is done as things are drawn, so there is no art for it.
- Look through the telescope inside it at night: the real sky (`src/world/stars.ts`), to drag
  about. By day there is nothing to see, and it shows the hourglass that would bring the night. Touch a star that belongs to something and it is
  joined up. It asks nothing and gives nothing; it is only for looking.
- Before the game begins a child chooses who to be (`src/dresser/`): face, hair, hat and
  clothes. The mage is then drawn there and then, in a worker, by the code that draws the
  atlas (`tools/assets/models/people.ts`). It is not kept when the page is reloaded.
- No two people share a face. Who lives where is in `src/world/folk.ts`; what each looks like
  comes from their trade and their number in `tools/assets/models/folk.ts`.
- Animals wander near their own spot (`src/world/animals.ts`), and ducks keep to the water.
  Tap one and the mage walks over and makes a fuss of it. They are drawn in
  `tools/assets/models/animals.ts`.
- No two homes look alike from outside either: `tools/assets/models/coat.ts` gives each
  its colours, roof and windows. What is in the garden (`yard.ts`), or on the sign over a
  door in the city, tells who lives there, and is matched by the furniture inside.
- The cottage is hers to change: in it, addition
  builds a square of floor, for a wall of bricks where each brick is the sum of
  the two under it; subtraction takes a square up; multiplication does either to
  a whole rectangle.
- Vera's shop, across the lane from the well, buys crops and sells furniture. Money is counted,
  never just deducted: selling is adding up the coins she puts down, buying is
  putting down coins that come to the price. Prices are set in crops
  (`src/shop/money.ts`), so the harder sums get bigger numbers, not dearer chairs.
- Tap a piece of furniture to use it, turn it or put it in the basket. Tap it in
  the basket, then a square of floor, to put it down.
- The portal opens beside her, and what is seen through it is the place itself, drawn a second
  time from there (`src/world/portal.ts`, `Opening` in `src/engine/renderer.ts`). She steps in and
  it widens to fill the screen; where less movement is asked for, the screen fades instead.
- There is no failing. A wrong answer empties the box and draws a little more
  help, never the answer; closing the parchment costs nothing.
- Meeting somebody gates a spell, and at the great tree a favour. Being good at
  arithmetic never does.
- The sample sum picked at the start sets how hard things are. Inside that
  choice the game climbs after four clean casts and eases after two stumbles,
  and does not say so. It can be changed in the options.
- It speaks English, German (as written in Switzerland) and Croatian, and starts in whichever of
  them the tablet is set to. `src/lang/en.ts` has every word; the others are held to its shape, so
  a sentence missing from one of them does not compile.
- Whatever is explained is shown in pictures and said in a short sentence as well
  (`src/lang/`, and `say` in each spell's question). The pictures
  must be enough without it, for whoever cannot read yet. Only the options menu is mostly words,
  behind the gear in the upper right (`src/ui/options.ts`): it has how hard the sums are, the
  language, what the game is,
  and a Debug sheet that enables all the spells, all the portal's destinations or the whole tree
  at once, until the page is reloaded.

These come from v1's design and playtest notes (`git show v1:docs/GAME_DESIGN.md`).

## Running it

```sh
bun install
bun run dev        # also prints an address for a tablet on the same network
```

| | |
|---|---|
| `bun run assets` | redraws every sprite, in half a minute |
| `bun run test` | the rules, the voxel renderer, and that the committed art is up to date |
| `bun run typecheck`, `bun run lint` | |
| `bun run build && bun run e2e` | plays the built game in Chromium; screenshots land in `e2e/shots/`. Add words to play only matching scenarios: `bun run e2e tomo` |

The browser tests need Chromium once:
`bun node_modules/playwright/cli.js install chromium`.

## How it works

**The art is code** (`tools/assets/`). Everything is a small voxel model, a
function that says what colour is at `x, y, z`, and one renderer turns models
into sprites. That is why everything agrees about perspective and light, and
why the mage has eight facings and a walk cycle from a single description.
A tile is 128 x 64 pixels. Models are written in units, 32 to a tile, and drawn
at `DETAIL` voxels to each (`src/world/iso.ts`). People
are the exception: a face needs finer work than blocks allow, so they are smooth
shapes (`figure.ts`, `models/people.ts`) drawn from the same direction into the
same sort of sprite. The look is that of a French humour comic: a dark line
round everything, three flat tones and strong colours. Both renderers take all
of that from `ink.ts`, so it is changed in one place. To
add a thing: write its model in `tools/assets/models/`, name it in
`tools/assets/jobs.ts`, run `bun run assets`, and commit what changes in
`public/`.

**Nothing is depth-sorted** (`src/engine/renderer.ts`). Next to the atlas of
colours is an atlas of depths, so each pixel of a sprite knows how far away it
is, and the graphics card's depth buffer decides what hides what. Someone can
stand on a cliff edge, under a roof's eave or behind a fence rail with no
special cases. Light is worked out
last, once for each pixel that shows: from its depth it is known where in the
world it is, and the atlas also says which way it faces, so lamps light what is
turned to them and the sun comes in at the windows. What the light is at each
hour is in `src/world/daylight.ts`. It is a few hundred lines of WebGL 2 and there is no game
engine underneath.

**The rules do not know about the screen** (`src/world/`). The land is drawn up
in `island.ts`, the four far places in `regions.ts`, and the buildings are listed
in `buildings.ts`. A tile is 1 x 1,
`x` runs down-right, `y` runs down-left, and `z` counts levels. `iso.ts` is
the only place that maps that to pixels.

**A spell is a `Question`** (`src/spells/`): a list of answers and a function
that draws the picture for however far the child has got. The parchment, the
lessons and the tests all work from that, so a new spell is one file there, an
entry in `spellbook.ts` and `ladder.ts`, and what it does in
`src/game/game.ts`. None of the arithmetic touches the page.

## Releasing

The Pages workflow is run by hand. In v1 every push to `main` was a deploy;
until v2 is ready to replace it, that would take the finished game away from
the people playing it.

## License

Code: [PolyForm Noncommercial 1.0.0](LICENSE). Art: CC BY-NC-ND 4.0. See
[`REUSE.toml`](REUSE.toml). Not OSI "open source": commercial use is not
permitted.
