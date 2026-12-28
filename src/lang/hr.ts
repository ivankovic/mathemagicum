// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

/** Croatian. What is counted has three forms: 1 mrkva, 2 mrkve, 5 mrkava; and so on by the last digit. */

import type { Crop } from "../spells/spellbook";
import type { Words } from "./en";

type Forms = readonly [one: string, few: string, many: string];

export function counted(n: number, [one, few, many]: Forms): string {
  const [last, teens] = [n % 10, n % 100 > 10 && n % 100 < 20];
  return `${n} ${teens || last === 0 || last > 4 ? many : last === 1 ? one : few}`;
}

/** How many of them. */
const OF: Record<Crop, string> = { carrot: "mrkava", cabbage: "kupusa", pumpkin: "bundeva" };
/** As something that is planted or sold. */
const THEM: Record<Crop, string> = { carrot: "mrkve", cabbage: "kupus", pumpkin: "bundeve" };

const spells = {
  plus: "Plus",
  minus: "Minus",
  times: "Množenje",
  share: "Dijeljenje",
  portal: "Portal",
  clock: "Sat",
};
const pieces = {
  bed: "Krevet",
  table: "Stol",
  chair: "Stolica",
  stove: "Štednjak",
  shelf: "Polica",
  lamp: "Lampa",
  sink: "Umivaonik",
  bath: "Kada",
  plant: "Biljka",
};

export const hr: Words = {
  signs: { times: "·", share: ":" },
  spells,
  crops: { carrot: "Mrkve", cabbage: "Kupus", pumpkin: "Bundeve" },
  pieces,
  places: {
    village: "Selo",
    hilltop: "Vrh brežuljka",
    orchard: "Voćnjak",
    sundial: "Sunčani sat",
    square: "Trg",
    stones: "Kameni krug",
    grove: "Gaj",
    port: "Luka",
    city: "Grad",
    foot: "Podnožje planine",
    observatory: "Zvjezdarnica",
  },
  stars: {
    "Great Bear": "Veliki medvjed",
    "Little Bear": "Mali medvjed",
    Cassiopeia: "Kasiopeja",
    Orion: "Orion",
    Swan: "Labud",
    Harp: "Lira",
    Lion: "Lav",
    Scorpion: "Škorpion",
    Bull: "Bik",
    Twins: "Blizanci",
    "Great Dog": "Veliki pas",
    Dolphin: "Dupin",
    Crown: "Kruna",
    "Winged Horse": "Pegaz",
    Moon: "Mjesec",
    Saturn: "Saturn",
  },
  about: {
    spirit: { name: "Duh", does: "Radi ono što mu kažu kartice, uvijek iznova." },
    pick: { name: "Uberi", does: "Ubere nešto zrelo i nosi to." },
    home: { name: "Donesi kući", does: "Ono što nosi stavi u svoju zdjelu." },
    sow: { name: "Posij", does: "Ono što nosi posadi kao dvije nove sjemenke." },
    grow: { name: "Rast", does: "Kapljicom svjetla učini da biljka naraste." },
    repeat: { name: "Ponovi", does: "Sljedeća kartica izvodi se onoliko puta koliko kaže broj." },
    if: { name: "Ako", does: "Sljedeća kartica vrijedi samo ako nosi ono što je na slici." },
    wait: { name: "Čekaj", does: "Čeka dok svjetlo ne obasja njegov kamen." },
    flip: { name: "Dodirni", does: "Ode do najbližeg dodirnog kamena i uključi ga ili isključi." },
    bloom: { name: "Suncokret", does: "Svijetli dok je sunce na nebu." },
    mirror: { name: "Zrcalo", does: "Ovdje svjetlo skreće." },
    touch: { name: "Dodirni kamen", does: "Dodirni ga da mu uključiš ili isključiš svjetlo." },
    moonbud: { name: "Mjesečev cvijet", does: "Svijetli samo kad do njega ne dolazi svjetlo." },
    prism: { name: "Prizma", does: "Svjetlo s jedne strane nastavlja na sve ostale." },
    crystal: { name: "Kristal", does: "Svijetli samo kad svjetlo dolazi s dvije strane." },
    skylily: { name: "Nebeski ljiljan", does: "Kad ga svjetlo dotakne, pusti lampion u nebo." },
  },
  ifLight: "Sljedeća kartica vrijedi samo ako svjetlo obasjava njegov kamen.",

  hud: {
    crops: "Plodovi",
    household: "Za kuću",
    machines: "Strojevi",
    seeds: (crop) => `Sjeme: ${THEM[crop]}`,
    spell: (spell) => `Čarolija: ${spells[spell]}`,
    tree: "Stablo",
  },
  buttons: {
    close: "Zatvori",
    back: "Natrag",
    next: "Dalje",
    erase: "Obriši",
    check: "Provjeri",
    done: "Gotovo",
    use: "Koristi",
    turn: "Okreni",
    take: "Uzmi",
    takeAway: "Ukloni",
    on: "Uključi",
    off: "Isključi",
  },
  sheets: {
    spell: "Čarolija",
    shop: "Trgovina",
    pay: "Plaćanje",
    lesson: "Lekcija",
    clock: "Sat",
    tree: "Stablo",
    map: "Karta",
    spirit: "Duh",
    telescope: "Teleskop",
    sky: "Noćno nebo",
  },
  options: {
    title: "Postavke",
    sums: "Zadaci",
    language: "Jezik",
    about: "O igri",
    debug: "Testiranje",
    version: "Verzija",
    what: "Besplatna obrazovna igra s dostupnim izvornim kodom, koja radi na tvom uređaju.",
    code: "Kod",
    art: "Crteži",
    allSpells: "Otključaj sve čarolije",
    allPlaces: "Otključaj sva odredišta portala",
    allTree: "Otključaj cijelo stablo",
  },
  dresser: {
    title: "Tko želiš biti?",
    face: "Lice",
    hair: "Kosa",
    hat: "Šešir",
    clothes: "Odjeća",
    turn: "Okreni",
    surprise: "Iznenadi me",
    skin: "Koža",
    eyes: "Oči",
    marks: "Obrazi",
    style: "Frizura",
    hatColor: "Boja šešira",
    wears: "Odjeća",
    color: "Boja odjeće",
  },
  sorry: "Mathemagicum se nije mogao pokrenuti u ovom pregledniku. Treba mu WebGL 2.",

  game: {
    whichSum: "Koji je zadatak baš za tebe?",
    whatToMultiply: "Što želiš učiniti na mnogo polja odjednom?",
    plant: (crop) => `Posadi ${THEM[crop]}`,
    whereTo: "Kamo? Dodirni crvenu točku.",
    walkFirst: "Do sivih prvo moraš doći pješice.",
    wholeIsland: "Odavde se vidi cijeli otok. Dodirni crvenu točku da odeš onamo.",
    withPiece: (piece) => `${pieces[piece]}: što želiš učiniti?`,
    howManyToSell: (crop) => `Koliko ${OF[crop]} želiš prodati?`,
    noStars: "Danju nema zvijezda. Čarolija Sat može donijeti noć.",
    lookAround: "Povuci da razgledaš nebo. Dodirni zvijezdu da vidiš čemu pripada.",
    clearBrambles: (spell) =>
      `Ukloni sve trnje čarolijom Minus i naučit ću te čaroliju ${spells[spell]}.`,
    greatTree: "Veliko stablo",
    canTeach: (who, spell) =>
      `${who} te može naučiti čaroliju ${spells[spell]}. Idi do crvene točke. Ti si ljubičasta.`,
    asleep: "Kod crvene točke spava duh. Idi onamo i dodirni ga da se probudi.",
    sellOrBuy: "Prodaj svoje plodove ili kupi nešto za kuću.",
    sell: (crop) => `Prodaj ${THEM[crop]}`,
    buy: (piece) => `Kupi: ${pieces[piece]}`,
    pay: (owed) => `Dodiruj novčiće dok ne bude ${owed}. Zatim pritisni kvačicu.`,
    takeBack: (coin) => `Vrati ${coin}`,
    whatTime: "Koliko sati neka bude? Dodirni sunce ili mjesec kraj tog sata.",
    learn: "Dodirni nešto da to naučiš. Cijena piše ispod.",
    learnBelow: "Prvo nauči ono što je ispod.",
    needCrops: "Za to trebaš više plodova.",
  },
  spirit: {
    addCards: "Dodirni karticu na dnu da je dodaš. Duh ih izvodi redom, uvijek iznova.",
    giveLight: "Daj svjetlo",
    emptyBowl: "Isprazni zdjelu",
    anything: "bilo što",
    light: "svjetlo",
    earlier: "Ranije",
    later: "Kasnije",
    out: "Izvadi",
  },

  // ---- what whoever teaches a spell would like done with it, there and then
  quests: {
    portal: "Otvori portal do vrha brežuljka. Sada je na tvojoj karti.",
    share: "Uberi čarolijom Dijeljenje sve mrkve na obali odjednom.",
    night: "Pokaži mi grad noću. Okreći sat dok ne padne mrak.",
    day: "Vrati dan. Okreći sat dok ne svane.",
    done: (who) => `Bravo! ${who} se jako veseli.`,
  },

  lessons: {
    plus: "Od čarolije Plus biljke rastu.",
    minus: "Čarolija Minus uklanja trnje.",
    times: "Množenje čara na mnogo polja odjednom.",
    share: "Dijeljenje ubere cijelu zrelu gredicu.",
    portal: "Portal te vodi na daleko mjesto.",
    clock: "Sat mijenja vrijeme, iz dana u noć i natrag.",
    solved: "Tako je!",
    walk: "Dodirni tlo da odeš onamo.",
    talk: "Dodirni ljude da s njima razgovaraš. Mogu te naučiti nešto novo.",
    seeds: "Odaberi sjeme, pa dodirni polje da ga posadiš.",
    grow: "Odaberi Plus, pa dodirni sjeme da naraste.",
    ripe: "Još jednom, i mrkva je zrela.",
    pick: "Dodirni zrelu mrkvu da je ubereš.",
    sell: "Prodaj Veri ono što ubereš i kupi nešto za kuću.",
    cardPick: "Kartica kaže duhu što da radi. Ova kaže: uberi.",
    cardHome: "Ova kartica kaže: donesi to kući, do svog kamena.",
    order: "Izvodi kartice redom, a onda kreće ispočetka.",
    bowl: "Dodirni njegov kamen da mu isprazniš zdjelu u svoju košaru.",
  },

  line: {
    ask: (from, by, back) =>
      `Kreni od ${from} i skoči za ${by} ${back ? "natrag" : "naprijed"}. Gdje si sada?`,
    countLeft: "Prebroji zlatne točke koje su ostale.",
    countAll: "Prebroji sve točke, zlatne i plave.",
    hops: "Broji dalje u skokovima. Što dolazi kod upitnika?",
  },
  array: {
    ask: (rows, cols) =>
      `${counted(rows, ["red", "reda", "redova"])} po ${cols}. Koliko je to ukupno?`,
    hint: (cols) => `Za svaki red dodaj ${cols}. Zlatni brojevi su početak.`,
  },
  share: {
    ask: (total, parts) =>
      `Pravedno podijeli ${total} u ${counted(parts, ["košaru", "košare", "košara"])}. Koliko ide u svaku?`,
    over: "Koliko ih ostane?",
    hint: "Stavi po jedan u svaku košaru, pa opet ispočetka, dok ih više nema za sve.",
  },
  clock: {
    ask: "Koliko sati prođe od prvog do drugog sata na slici?",
    hint: "Prebroji zlatne točke oko prvog sata.",
  },
  portal: {
    squareGold: "Koliko je zlatna strana puta ona sama?",
    squareBlue: "Koliko je plava strana puta ona sama?",
    root: "Koji je broj, pomnožen sam sa sobom, tome najbliži?",
    gold: "Koliko je koraka duga zlatna crta?",
    blue: "Koliko je koraka duga plava crta?",
    dotsGold: "Prebroji bijele točke na zlatnoj crti.",
    dotsBlue: "Prebroji bijele točke na plavoj crti.",
    add: "Sada zbroji oba broja.",
    dots: "Prebroji bijele točke. Koliko je koraka do crvene?",
    both: "Koliko je koraka duž zlatne i plave crte zajedno?",
  },
  bricks: {
    ask: "Svaka je cigla zbroj dviju cigli ispod nje. Što nedostaje?",
    back: "Od broja sa zlatnim rubom oduzmi broj s plavim rubom.",
    add: "Zbroji broj sa zlatnim rubom i broj s plavim rubom.",
  },
  coins: {
    ask: "Koliko je to novca ukupno?",
    hint: "Plavi brojevi zbrajaju novčiće jedan po jedan. Dodaj još zadnji.",
  },
  trace: {
    light: "Prati svjetlo. Do koliko ljiljana dolazi?",
    lightHint: "Žuta crta pokazuje početak puta svjetla. Prati ga do kraja.",
    cardsHint: "Točke broje prvih nekoliko. Nastavi odatle.",
    seeds: "Koliko sjemenki ovdje posadi?",
    home: "Koliko puta donese nešto kući?",
    grow: "Koliko puta učini da nešto naraste?",
    sow: "Koliko puta posije?",
  },
};
