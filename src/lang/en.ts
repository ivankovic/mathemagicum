// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/**
 * Every word in the game, in English. The other languages are made to match this one, so
 * a sentence added here will not compile until they have it too.
 *
 * Words go beside the pictures and never instead of them: whoever cannot read yet must
 * still get by without.
 */

import type { Crop, Spell } from "../spells/spellbook";
import type { PieceName } from "../world/room";

const spells = {
  plus: "Plus",
  minus: "Minus",
  times: "Times",
  share: "Share",
  portal: "Portal",
  clock: "Clock",
};

export const en = {
  /** How a multiplication and a division are written: not the same everywhere. */
  signs: { times: "×", share: "÷" },
  spells,
  crops: { carrot: "Carrots", cabbage: "Cabbages", pumpkin: "Pumpkins" },
  pieces: {
    bed: "Bed",
    table: "Table",
    chair: "Chair",
    stove: "Stove",
    shelf: "Shelf",
    lamp: "Lamp",
    sink: "Sink",
    bath: "Bath",
    plant: "Plant",
  },
  places: {
    village: "Village",
    hilltop: "Hilltop",
    orchard: "Orchard",
    sundial: "Sundial",
    square: "Square",
    stones: "Stones",
    grove: "Grove",
    port: "Port",
    city: "City",
    foot: "Foot of the mountain",
    observatory: "Observatory",
  },
  stars: {
    "Great Bear": "Great Bear",
    "Little Bear": "Little Bear",
    Cassiopeia: "Cassiopeia",
    Orion: "Orion",
    Swan: "Swan",
    Harp: "Harp",
    Lion: "Lion",
    Scorpion: "Scorpion",
    Bull: "Bull",
    Twins: "Twins",
    "Great Dog": "Great Dog",
    Dolphin: "Dolphin",
    Crown: "Crown",
    "Winged Horse": "Winged Horse",
    Moon: "Moon",
    Saturn: "Saturn",
  },
  /** Everything on the tree, and the two cards that come with the first spirit. */
  about: {
    spirit: { name: "Spirit", does: "It does what its cards tell it, again and again." },
    pick: { name: "Pick", does: "It picks something ripe and carries it." },
    home: { name: "Bring home", does: "It puts what it carries into its bowl." },
    sow: { name: "Sow", does: "It plants what it carries, as two new seeds." },
    grow: { name: "Grow", does: "It uses a drop of light to make a plant grow." },
    repeat: { name: "Repeat", does: "The next card is done as many times as the number says." },
    if: { name: "If", does: "The next card is done only if it carries what is shown." },
    wait: { name: "Wait", does: "It waits until light shines on its stone." },
    flip: { name: "Touch", does: "It goes to the nearest touchstone and switches it." },
    bloom: { name: "Bloom", does: "It shines while the sun is up." },
    mirror: { name: "Mirror", does: "Light turns a corner here." },
    touch: { name: "Touchstone", does: "Touch it to switch its light on or off." },
    moonbud: { name: "Moonbud", does: "It shines only when no light reaches it." },
    prism: { name: "Prism", does: "Light from any side goes on every other way." },
    crystal: { name: "Crystal", does: "It shines only when light comes from two sides." },
    skylily: { name: "Skylily", does: "It lets a lantern go when light reaches it." },
  },
  ifLight: "The next card is done only if light shines on its stone.",

  hud: {
    crops: "Crops",
    household: "Household Items",
    machines: "Machines",
    seeds: (crop: Crop) => `${crop} seeds`,
    spell: (spell: Spell) => `${spells[spell]} spell`,
    tree: "The tree",
  },
  buttons: {
    close: "Close",
    back: "Back",
    next: "Next",
    erase: "Rub out",
    check: "Check",
    done: "Done",
    use: "Use",
    turn: "Turn",
    take: "Take",
    takeAway: "Take away",
    on: "Switch on",
    off: "Switch off",
  },
  /** What each sheet is called, for a screen reader. */
  sheets: {
    spell: "Spell",
    shop: "Shop",
    pay: "Pay",
    lesson: "Lesson",
    clock: "Clock",
    tree: "Tree",
    map: "Map",
    spirit: "Spirit",
    telescope: "Telescope",
    sky: "The night sky",
  },
  options: {
    title: "Options",
    sums: "Sums",
    language: "Language",
    about: "About",
    debug: "Debug",
    version: "Version",
    what: "A free-to-play, source-available, on-device educational game.",
    code: "Code",
    art: "Art",
    allSpells: "Enable all spells",
    allPlaces: "Enable all portal destinations",
    allTree: "Enable the whole tree",
  },
  dresser: {
    title: "Who will you be?",
    face: "Face",
    hair: "Hair",
    hat: "Hat",
    clothes: "Clothes",
    turn: "Turn round",
    surprise: "Surprise me",
    skin: "Skin",
    eyes: "Eyes",
    marks: "Cheeks",
    style: "Hairstyle",
    hatColor: "Hat colour",
    wears: "Outfit",
    color: "Colour of the clothes",
  },
  sorry: "Mathemagicum could not start in this browser. It needs WebGL 2.",

  game: {
    whichSum: "Which sum is just right for you?",
    whatToMultiply: "What do you want to do to many squares at once?",
    plant: (crop: Crop) => `Plant ${crop}s`,
    whereTo: "Where to? Touch a red dot.",
    walkFirst: "You have to walk to the grey ones first.",
    wholeIsland: "You can see the whole island from here. Touch a red dot to go there.",
    withPiece: (piece: PieceName) => `What do you want to do with the ${piece}?`,
    howManyToSell: (crop: Crop) => `How many ${crop}s do you want to sell?`,
    noStars: "No stars by day. The Clock spell can bring the night.",
    lookAround: "Drag to look around. Touch a star to see what it belongs to.",
    clearBrambles: (spell: Spell) =>
      `Clear all the brambles away with Minus, and I will teach you ${spells[spell]}.`,
    greatTree: "The great tree",
    canTeach: (who: string, spell: Spell) =>
      `${who} can teach you ${spells[spell]}. Go to the red dot. You are the purple one.`,
    asleep: "A spirit is asleep at the red dot. Go there and touch it to wake it.",
    sellOrBuy: "Sell what you grew, or buy something for your house.",
    sell: (crop: Crop) => `Sell ${crop}s`,
    buy: (piece: PieceName) => `Buy ${piece}`,
    pay: (owed: number) => `Touch coins until they make ${owed}. Then press the tick.`,
    takeBack: (coin: number) => `Take back ${coin}`,
    whatTime: "What time shall it be? Touch the sun or moon beside that hour.",
    learn: "Touch something to learn it. It costs what is written under it.",
    learnBelow: "First learn what is under it.",
    needCrops: "You need more crops for it.",
  },
  spirit: {
    addCards:
      "Touch a card at the bottom to add it. The spirit does them in order, again and again.",
    giveLight: "Give light",
    emptyBowl: "Empty bowl",
    anything: "anything",
    light: "light",
    earlier: "Earlier",
    later: "Later",
    out: "Take it out",
  },

  // ---- what whoever teaches a spell would like done with it, there and then
  quests: {
    portal: "Open a portal to the hilltop. I have marked it on your map.",
    share: "Pick all the carrots on the quay at once with Share.",
    night: "Show me the city by night. Turn the clock until it is dark.",
    day: "Bring the day back. Turn the clock until it is light.",
    done: (who: string) => `Well done! ${who} is delighted.`,
  },

  lessons: {
    plus: "Plus makes plants grow.",
    minus: "Minus clears brambles away.",
    times: "Times casts a spell on many squares at once.",
    share: "Share picks a whole ripe patch.",
    portal: "Portal takes you to a place far away.",
    clock: "Clock changes the time, from day to night and back.",
    solved: "That is it!",
    walk: "Touch the ground to walk there.",
    talk: "Touch people to talk. They can teach you things.",
    seeds: "Choose some seeds, then touch a square to plant them.",
    grow: "Choose Plus, then touch the seeds to make them grow.",
    ripe: "Do it once more, and the carrot is ripe.",
    pick: "Touch a ripe carrot to pick it.",
    sell: "Sell what you pick to Vera, and buy things for your house.",
    cardPick: "A card tells a spirit what to do. This one says: pick.",
    cardHome: "This card says: bring it home to your stone.",
    order: "It does its cards in order, and then starts again.",
    bowl: "Touch its stone to empty its bowl into your basket.",
  },

  // ---- what each question asks, and how once it has gone wrong. Never the answer.
  line: {
    ask: (from: number, by: number, back: boolean) =>
      `Start at ${from} and jump ${back ? "back" : "on"} ${by}. Where do you land?`,
    countLeft: "Count the gold dots that are left.",
    countAll: "Count all the dots, gold and blue.",
    hops: "Count along in hops. What comes at the question mark?",
  },
  array: {
    ask: (rows: number, cols: number) =>
      `${rows} ${rows === 1 ? "row" : "rows"} of ${cols}. How many is that altogether?`,
    hint: (cols: number) => `Count on ${cols} for each row. The gold numbers have made a start.`,
  },
  share: {
    ask: (total: number, parts: number) =>
      `Share ${total} fairly between ${parts} baskets. How many go in each?`,
    over: "How many are left over?",
    hint: "Put one in each basket, then go round again, until they will not go round.",
  },
  clock: {
    ask: "How many hours is it from the first clock to the second?",
    hint: "Count the gold dots round the first clock.",
  },
  portal: {
    squareGold: "What is the gold side times itself?",
    squareBlue: "What is the blue side times itself?",
    root: "Which number, times itself, comes closest to that?",
    gold: "How many steps long is the gold line?",
    blue: "How many steps long is the blue line?",
    dotsGold: "Count the white dots along the gold line.",
    dotsBlue: "Count the white dots along the blue line.",
    add: "Now add the two together.",
    dots: "Count the white dots. How many steps is it to the red one?",
    both: "How many steps is it along the gold line and the blue one?",
  },
  bricks: {
    ask: "Each brick is the two under it added together. What is missing?",
    back: "Take the number with the blue edge away from the one with the gold edge.",
    add: "Add the numbers with the gold edge and the blue edge.",
  },
  coins: {
    ask: "How much money is this altogether?",
    hint: "The blue numbers add up the coins one by one. Add the last coin.",
  },
  trace: {
    light: "Follow the light. How many lilies does it reach?",
    lightHint: "The yellow line shows where the light goes first. Follow it to the end.",
    cardsHint: "The dots count the first few. Carry on from there.",
    seeds: "How many seeds does it plant here?",
    home: "How many times does it bring something home?",
    grow: "How many times does it make something grow?",
    sow: "How many times does it sow?",
  },
};

/** What every language has to say. */
export type Words = typeof en;
