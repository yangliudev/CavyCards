import type { Breed, CoatPattern, PigCard } from '@/features/cards/types';

import { pigsOf, type CardSet } from './card-set';
import { pickOne, seededRandom, type Rng } from './random';

/*
 * The Cavy Show: once a day the player enters one of their guinea pigs in the
 * day's class. A judge scores it on how well it fits the class, its rarity,
 * whether it's happy (if it lives in the herd) and a bit of luck, against
 * three rival exhibitors, and writes a remark card. Items can't be entered.
 *
 * The class and the rivals come from the date alone, so they're the same all
 * day (and would be the same for every player).
 */

export interface ShowClass {
  id: string;
  title: string;
  /** What the class looks for, in a sentence. */
  blurb: string;
  breeds?: readonly Breed[];
  patterns?: readonly CoatPattern[];
}

export const SHOW_CLASSES: readonly ShowClass[] = [
  { id: 'smooth', title: 'Smooth coat class', blurb: 'Short, sleek coats: Americans and Skinny pigs.', breeds: ['american', 'skinny'] },
  { id: 'rosettes', title: 'Rosettes and curls', blurb: 'The tufty ones: Abyssinians and Teddies.', breeds: ['abyssinian', 'teddy'] },
  { id: 'long', title: 'Long coat class', blurb: 'Coats that flow: Peruvians.', breeds: ['peruvian'] },
  { id: 'dutch', title: 'Dutch class', blurb: 'A crisp white blaze and saddle.', patterns: ['dutch'] },
  { id: 'spots', title: 'Spots and speckles', blurb: 'Dalmatians and roans.', patterns: ['dalmatian', 'roan'] },
  { id: 'patchwork', title: 'Patchwork class', blurb: 'Tortoiseshells and tort-and-whites.', patterns: ['tortoiseshell', 'tortAndWhite'] },
  { id: 'points', title: 'Himalayan class', blurb: 'Pale coats with dark points.', patterns: ['himalayan'] },
  { id: 'self', title: 'Self and agouti class', blurb: 'One color all over, or fine agouti ticking.', patterns: ['self', 'agouti'] },
];

const EXHIBITORS = [
  'Mabel of Hayloft Caviary',
  'The Bramblewick Herd',
  'Dottie from Clover Lane',
  'Old Mr. Parsley',
  'Juniper Hill Cavies',
  'Sunny Burrow Herd',
  'Posy & Pip Caviary',
  'Meadowsweet Cavies',
];

export interface ShowRules {
  rivals: number;
  /** Each rival scores a random total in this range. */
  rivalScore: readonly [number, number];
  /** Points for a card that fits the class, and for one that doesn't. */
  inClass: number;
  outOfClass: number;
  /** Points per rarity pip. */
  perPip: number;
  /** Points for a guinea pig that's happy in the herd. */
  happyBonus: number;
  /** Luck adds up to this many points. */
  luck: number;
  /** Treats by place: first, second, third, then everyone else. */
  prizes: readonly number[];
}

export interface Rival {
  exhibitor: string;
  cardId: string;
  score: number;
}

export interface ShowDay {
  classId: string;
  rivals: Rival[];
}

export interface Score {
  inClass: boolean;
  classPoints: number;
  rarityPoints: number;
  /** For being happy in the herd. */
  carePoints: number;
  luckPoints: number;
  total: number;
}

export interface ShowResult {
  day: string;
  classId: string;
  cardId: string;
  score: Score;
  /** 1 for first. */
  place: number;
  rivals: Rival[];
  treats: number;
  remark: string;
}

/** A stable number from a string (FNV-1a), to seed a day's draws. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function fitsClass(card: PigCard, cls: ShowClass): boolean {
  return (cls.breeds?.includes(card.look.breed) ?? false) || (cls.patterns?.includes(card.look.pattern) ?? false);
}

/** Classes that at least one guinea pig in the set fits. */
export function classesFor(set: CardSet): ShowClass[] {
  const pigs = pigsOf(set);
  return SHOW_CLASSES.filter((cls) => pigs.some((card) => fitsClass(card, cls)));
}

export function showClass(id: string): ShowClass | undefined {
  return SHOW_CLASSES.find((cls) => cls.id === id);
}

/** The day's class and rivals, the same for the whole day. */
export function showOfDay(day: string, set: CardSet, rules: ShowRules): ShowDay {
  const rng = seededRandom(hash(day));
  const cls = pickOne(classesFor(set), rng);
  const pigs = pigsOf(set);
  const fitting = pigs.filter((card) => fitsClass(card, cls));
  const names = [...EXHIBITORS];
  const rivals: Rival[] = [];
  for (let i = 0; i < rules.rivals; i++) {
    const [exhibitor] = names.splice(Math.floor(rng() * names.length), 1);
    const card = rng() < 0.75 ? pickOne(fitting, rng) : pickOne(pigs, rng);
    const [lo, hi] = rules.rivalScore;
    rivals.push({ exhibitor, cardId: card.id, score: Math.round(lo + (hi - lo) * rng()) });
  }
  return { classId: cls.id, rivals };
}

/** Scores an entry. `happy`: it lives in the herd and is happy right now. */
export function judge(card: PigCard, happy: boolean, cls: ShowClass, rules: ShowRules, rng: Rng): Score {
  const inClass = fitsClass(card, cls);
  const classPoints = inClass ? rules.inClass : rules.outOfClass;
  const rarityPoints = card.rarity * rules.perPip;
  const carePoints = happy ? rules.happyBonus : 0;
  const luckPoints = Math.round(rng() * rules.luck);
  return {
    inClass,
    classPoints,
    rarityPoints,
    carePoints,
    luckPoints,
    total: classPoints + rarityPoints + carePoints + luckPoints,
  };
}

/** 1 for first. A tie with a rival goes to the player. */
export function placeAmong(total: number, rivals: readonly Rival[]): number {
  return 1 + rivals.filter((r) => r.score > total).length;
}

export function prizeFor(place: number, rules: ShowRules): number {
  return rules.prizes[Math.min(place, rules.prizes.length) - 1] ?? 0;
}

const PATTERN_REMARKS: Record<CoatPattern, string> = {
  self: 'Even color right down to the roots.',
  dutch: 'A lovely Dutch, with a crisp, even blaze.',
  himalayan: 'Dark points as neat as velvet gloves.',
  tortoiseshell: 'Bold, clear patches of red and black.',
  tortAndWhite: 'Three colors in tidy patchwork.',
  roan: 'Beautifully even roaning.',
  dalmatian: 'Spots scattered like a starry night.',
  agouti: 'Fine ticking all through the coat.',
};

const BREED_REMARKS: Record<Breed, string> = {
  american: 'A smooth, glossy coat.',
  abyssinian: 'Rosettes in all the right places.',
  peruvian: 'A coat that flows like a waterfall.',
  teddy: 'A dense, springy coat that begs to be stroked.',
  skinny: 'Soft, warm skin and a very curious nose.',
};

const CLOSERS = [
  'Wheeked at the judge’s pen.',
  'Tried to eat this remark card.',
  'Popcorned all the way back to the carrier.',
  'Stole a sprig of parsley from the judges’ table.',
  'Sat beautifully for the photo.',
  'Gave the judge a very thorough sniff.',
];

/** The judge's remark card: the coat, the temperament, and something that happened on the day. */
export function remarkFor(card: PigCard, score: Score, cls: ShowClass, rng: Rng): string {
  const coat =
    score.inClass && cls.patterns?.includes(card.look.pattern)
      ? PATTERN_REMARKS[card.look.pattern]
      : score.inClass
        ? BREED_REMARKS[card.look.breed]
        : `Not quite a ${cls.title.toLowerCase().replace(/ class$/, '')} entry, but a charmer all the same.`;
  const temperament =
    score.carePoints > 0
      ? 'Calm and happy on the table: clearly well loved.'
      : card.rarity >= 4
        ? 'That shimmer caught the judge’s eye.'
        : 'A little shy on the table, but brave.';
  return `${coat} ${temperament} ${pickOne(CLOSERS, rng)}`;
}
