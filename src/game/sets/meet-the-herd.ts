import type { Breed, CardDef, CoatPattern, Finish, ItemKind, PigLook, Pose, Rarity } from '@/features/cards/types';

import type { CardSet } from '../card-set';

/*
 * Set 1, "Meet the Herd": every breed and coat pattern in the game, 100
 * cards. 80 guinea pigs, numbered by breed (001–074) and then the six
 * full-art cards named for guinea pig behaviors (075–080), and 20 items for
 * the pen (081–100). The design and the reasons for it are in
 * docs/set-1-meet-the-herd.md.
 *
 * Card ids are the names in lower case, and never change once released:
 * saves store them. Ids kept from the placeholder cards keep players' copies.
 */

const FINISH: Record<Rarity, Finish> = { 1: 'plain', 2: 'plain', 3: 'goldFrame', 4: 'holo', 5: 'fullArt' };

const BREED_NAME: Record<Breed, string> = {
  american: 'American',
  abyssinian: 'Abyssinian',
  teddy: 'Teddy',
  peruvian: 'Peruvian',
  silkie: 'Silkie',
  texel: 'Texel',
  coronet: 'Coronet',
  skinny: 'Skinny pig',
};

const PATTERN_NAME: Record<CoatPattern, string> = {
  self: 'Self',
  dutch: 'Dutch',
  agouti: 'Agouti',
  tortoiseshell: 'Tortoiseshell',
  tortAndWhite: 'Tort & White',
  roan: 'Roan',
  brindle: 'Brindle',
  himalayan: 'Himalayan',
  dalmatian: 'Dalmatian',
};

/** Coat and skin colors, as base and accent (and a second accent for tort & white). */
type Colors = Pick<PigLook, 'base' | 'accent' | 'accent2'>;

const WHITE = '#fff8f0';
const BLACK = '#3a2c27';
const C = {
  red: { base: '#c8743b', accent: '#a65a28' },
  golden: { base: '#e2a65c', accent: '#c98a3e' },
  cream: { base: '#f4e1bd', accent: '#dcc39a' },
  buff: { base: '#e9c48f', accent: '#cfa66e' },
  black: { base: '#43332d', accent: '#2c211d' },
  white: { base: WHITE, accent: '#e8dccd' },
  chocolate: { base: '#7b4f37', accent: '#5e3a28' },
  lilac: { base: '#c9b2c6', accent: '#a891a6' },
  blackWhite: { base: WHITE, accent: BLACK },
  redWhite: { base: WHITE, accent: '#c8743b' },
  gingerWhite: { base: WHITE, accent: '#d9822b' },
  chocolateWhite: { base: WHITE, accent: '#6e4a3a' },
  goldenWhite: { base: WHITE, accent: '#e2a65c' },
  redBlack: { base: '#c8743b', accent: BLACK },
  tortWhite: { base: WHITE, accent: '#d9822b', accent2: BLACK },
  brindle: { base: '#c0703a', accent: BLACK },
  blackPoints: { base: '#fff6ea', accent: '#4a3a35' },
  chocolatePoints: { base: '#fff6ea', accent: '#6e4a3a' },
  spots: { base: WHITE, accent: BLACK },
  goldenAgouti: { base: '#9a6b43', accent: '#d2ad84' },
  silverAgouti: { base: '#7f7a76', accent: '#d9d4ce' },
  cinnamonAgouti: { base: '#a2694a', accent: '#e2b994' },
  blueRoan: { base: '#6b5a55', accent: '#ffffff' },
  strawberryRoan: { base: '#b4643f', accent: '#ffffff' },
  pinkSkin: { base: '#e9b7a1', accent: '#8a5a44' },
  pinkChocolateSkin: { base: '#f3cfc0', accent: '#8a5a44' },
  pinkTortSkin: { base: '#e8b39c', accent: '#5b3a30' },
  chocolateSkin: { base: '#9a6650', accent: '#6b4434' },
  paleSkinPoints: { base: '#f6dccd', accent: '#5b4038' },
  pinkSkinSpots: { base: '#f0c3b0', accent: '#5b4038' },
  tortWhiteSkin: { base: '#f6d8c8', accent: '#d9895a', accent2: '#5b4038' },
} satisfies Record<string, Colors>;

/** Art window backgrounds, top to bottom. */
const BG = {
  peach: ['#fdebd9', '#f8d3b4'],
  apricot: ['#fdebd9', '#f6cfae'],
  sky: ['#e4f2fb', '#c7def3'],
  mint: ['#e6f5ea', '#c9e9d3'],
  fern: ['#e6f5ea', '#c2e4cd'],
  butter: ['#fff3d6', '#fbe0a6'],
  honey: ['#fff3d6', '#f9dc9c'],
  lilac: ['#eee6fa', '#d9cbf2'],
  rose: ['#fde6ec', '#f6c9d5'],
  sage: ['#eef8df', '#d6edbb'],
  sand: ['#f5ece2', '#e6d3bf'],
  blue: ['#e4eefb', '#c5d8f4'],
  lemon: ['#fff8d6', '#fbe8a0'],
  hay: ['#fff6dc', '#f3e2b0'],
  // Full art: brighter, dreamier skies.
  dream: ['#ffe3f1', '#d9c6ff'],
  aqua: ['#d7f3ff', '#c4f0d2'],
  sunset: ['#fff0d6', '#ffc9d9'],
  meadow: ['#e9ffd6', '#c9ecff'],
  candy: ['#f3e6ff', '#ffd9ec'],
  dusk: ['#dfe7ff', '#f6d6ff'],
} satisfies Record<string, [string, string]>;
type Background = keyof typeof BG;

function pig(
  number: number,
  name: string,
  breed: Breed,
  pattern: CoatPattern,
  colors: Colors,
  rarity: Rarity,
  background: Background,
  pose?: Pose,
): CardDef {
  return {
    id: name.toLowerCase(),
    number,
    name,
    subtitle: `${BREED_NAME[breed]} · ${PATTERN_NAME[pattern]}`,
    kind: 'pig',
    look: { breed, pattern, ...colors, seed: number },
    background: BG[background],
    rarity,
    finish: FINISH[rarity],
    ...(pose ? { pose } : {}),
  };
}

function item(number: number, id: string, name: string, kind: ItemKind, use: string, rarity: Rarity, background: Background): CardDef {
  return {
    id,
    number,
    name,
    subtitle: `Item · ${use}`,
    kind: 'item',
    item: kind,
    background: BG[background],
    rarity,
    finish: FINISH[rarity],
  };
}

/** A card kept from the placeholder set: its look and seed stay as they were, so owned cards don't change. */
function kept(card: CardDef, seed: number): CardDef {
  return card.kind === 'pig' ? { ...card, look: { ...card.look, seed } } : card;
}

export const MEET_THE_HERD: CardSet = {
  id: 'meet-the-herd',
  name: 'Meet the Herd',
  pack: {
    title: 'MEET THE HERD',
    subtitle: 'Set 1',
    wrapper: ['#ffd8c4', '#fff1c9', '#cfecd8'],
    ink: '#5a3b2e',
    emblem: { fill: '#fff7ec', ring: '#e8c9a8' },
    art: 'meetTheHerd',
  },
  cards: [
    // American
    kept(pig(1, 'Biscuit', 'american', 'self', C.golden, 1, 'peach'), 3),
    kept(pig(2, 'Cookie', 'american', 'dutch', C.blackWhite, 1, 'sky'), 7),
    pig(3, 'Peanut', 'american', 'agouti', C.goldenAgouti, 1, 'butter'),
    pig(4, 'Ginger', 'american', 'tortoiseshell', C.redBlack, 1, 'sage'),
    kept(pig(5, 'Clover', 'american', 'tortAndWhite', C.tortWhite, 1, 'mint'), 12),
    pig(6, 'Smudge', 'american', 'roan', C.blueRoan, 1, 'lilac'),
    pig(7, 'Custard', 'american', 'self', C.cream, 1, 'lemon'),
    pig(8, 'Mango', 'american', 'dutch', C.gingerWhite, 1, 'rose'),
    pig(9, 'Truffle', 'american', 'brindle', C.brindle, 2, 'sand'),
    pig(10, 'Snowdrop', 'american', 'himalayan', C.chocolatePoints, 2, 'blue'),
    pig(11, 'Dot', 'american', 'dalmatian', C.spots, 2, 'peach'),
    pig(12, 'Lavender', 'american', 'self', C.lilac, 3, 'lilac'),

    // Abyssinian
    pig(13, 'Rusty', 'abyssinian', 'self', C.red, 1, 'sky'),
    pig(14, 'Bramble', 'abyssinian', 'agouti', C.silverAgouti, 1, 'rose'),
    pig(15, 'Domino', 'abyssinian', 'dutch', C.blackWhite, 1, 'butter'),
    pig(16, 'Patches', 'abyssinian', 'tortAndWhite', C.tortWhite, 1, 'blue'),
    pig(17, 'Scruff', 'abyssinian', 'agouti', C.cinnamonAgouti, 1, 'mint'),
    pig(18, 'Blackberry', 'abyssinian', 'self', C.black, 1, 'peach'),
    kept(pig(19, 'Nutmeg', 'abyssinian', 'tortoiseshell', { base: '#c8743b', accent: '#3a2a22' }, 2, 'butter'), 18),
    kept(pig(20, 'Pepper', 'abyssinian', 'roan', C.blueRoan, 2, 'lilac'), 24),
    pig(21, 'Bracken', 'abyssinian', 'brindle', C.brindle, 2, 'sage'),
    pig(22, 'Frost', 'abyssinian', 'himalayan', C.blackPoints, 3, 'sky'),
    pig(23, 'Speckle', 'abyssinian', 'dalmatian', C.spots, 4, 'rose'),

    // Teddy
    pig(24, 'Fudge', 'teddy', 'self', C.chocolate, 1, 'butter'),
    pig(25, 'Teacake', 'teddy', 'dutch', C.redWhite, 1, 'mint'),
    pig(26, 'Crumble', 'teddy', 'agouti', C.goldenAgouti, 1, 'lilac'),
    pig(27, 'Sprout', 'teddy', 'tortAndWhite', C.tortWhite, 1, 'sage'),
    pig(28, 'Bean', 'teddy', 'brindle', C.brindle, 1, 'sky'),
    pig(29, 'Toffee', 'teddy', 'tortoiseshell', C.redBlack, 1, 'peach'),
    pig(30, 'Pickle', 'teddy', 'roan', C.strawberryRoan, 1, 'fern'),
    pig(31, 'Nugget', 'teddy', 'self', C.golden, 1, 'blue'),
    pig(32, 'Humbug', 'teddy', 'dutch', C.blackWhite, 1, 'rose'),
    kept(pig(33, 'Marble', 'teddy', 'dalmatian', C.spots, 2, 'rose'), 29),
    kept(pig(34, 'Mochi', 'teddy', 'himalayan', C.blackPoints, 4, 'blue'), 52),

    // Peruvian
    pig(35, 'Maple', 'peruvian', 'self', C.red, 1, 'mint'),
    pig(36, 'Cinnamon', 'peruvian', 'tortoiseshell', C.redBlack, 1, 'lilac'),
    pig(37, 'Coconut', 'peruvian', 'self', C.white, 1, 'peach'),
    pig(38, 'Willow', 'peruvian', 'brindle', C.brindle, 2, 'sage'),
    pig(39, 'Velvet', 'peruvian', 'roan', C.strawberryRoan, 2, 'blue'),
    kept(pig(40, 'Hazel', 'peruvian', 'agouti', C.goldenAgouti, 3, 'fern'), 35),
    kept(pig(41, 'Waffles', 'peruvian', 'dutch', { base: WHITE, accent: '#b5651d' }, 3, 'apricot'), 41),
    pig(42, 'Freckles', 'peruvian', 'dalmatian', C.spots, 3, 'butter'),
    pig(43, 'Primrose', 'peruvian', 'tortAndWhite', C.tortWhite, 4, 'lemon'),

    // Silkie
    pig(44, 'Honey', 'silkie', 'agouti', C.goldenAgouti, 1, 'sky'),
    pig(45, 'Fern', 'silkie', 'dutch', C.chocolateWhite, 1, 'fern'),
    pig(46, 'Satin', 'silkie', 'self', C.buff, 1, 'rose'),
    pig(47, 'Caramel', 'silkie', 'self', C.golden, 1, 'lilac'),
    pig(48, 'Pebble', 'silkie', 'roan', C.blueRoan, 2, 'sand'),
    pig(49, 'Juniper', 'silkie', 'tortoiseshell', C.redBlack, 3, 'mint'),
    pig(50, 'Treacle', 'silkie', 'brindle', C.brindle, 3, 'peach'),
    pig(51, 'Opal', 'silkie', 'dalmatian', C.spots, 4, 'lilac'),
    pig(52, 'Meringue', 'silkie', 'himalayan', C.chocolatePoints, 4, 'blue'),

    // Texel
    pig(53, 'Ringlet', 'texel', 'self', C.cream, 2, 'rose'),
    pig(54, 'Shortbread', 'texel', 'dutch', C.redWhite, 2, 'butter'),
    pig(55, 'Moss', 'texel', 'agouti', C.silverAgouti, 2, 'sage'),
    pig(56, 'Brownie', 'texel', 'self', C.chocolate, 2, 'sky'),
    pig(57, 'Pretzel', 'texel', 'tortoiseshell', C.redBlack, 2, 'lemon'),
    pig(58, 'Poppy', 'texel', 'tortAndWhite', C.tortWhite, 3, 'mint'),
    pig(59, 'Wisp', 'texel', 'roan', C.blueRoan, 4, 'lilac'),
    pig(60, 'Sugarplum', 'texel', 'himalayan', C.chocolatePoints, 4, 'rose'),

    // Coronet
    pig(61, 'Marigold', 'coronet', 'self', C.golden, 2, 'butter'),
    pig(62, 'Saffron', 'coronet', 'tortAndWhite', C.tortWhite, 2, 'peach'),
    pig(63, 'Bluebell', 'coronet', 'roan', C.blueRoan, 2, 'blue'),
    pig(64, 'Buttercup', 'coronet', 'dutch', C.goldenWhite, 2, 'lemon'),
    pig(65, 'Thistle', 'coronet', 'brindle', C.brindle, 3, 'lilac'),
    pig(66, 'Blossom', 'coronet', 'himalayan', C.blackPoints, 3, 'rose'),
    pig(67, 'Tiara', 'coronet', 'tortoiseshell', C.redBlack, 4, 'sky'),

    // Skinny pig
    pig(68, 'Sesame', 'skinny', 'dutch', C.pinkChocolateSkin, 2, 'sand'),
    pig(69, 'Raisin', 'skinny', 'tortoiseshell', C.pinkTortSkin, 2, 'mint'),
    pig(70, 'Cocoa', 'skinny', 'self', C.chocolateSkin, 2, 'butter'),
    pig(71, 'Tofu', 'skinny', 'himalayan', C.paleSkinPoints, 3, 'blue'),
    pig(72, 'Bonbon', 'skinny', 'dalmatian', C.pinkSkinSpots, 3, 'rose'),
    pig(73, 'Jellybean', 'skinny', 'tortAndWhite', C.tortWhiteSkin, 3, 'lilac'),
    kept(pig(74, 'Pip', 'skinny', 'self', C.pinkSkin, 4, 'honey'), 57),

    // Full art: guinea pig behaviors.
    kept(pig(75, 'Popcorn', 'peruvian', 'himalayan', C.blackPoints, 5, 'dream', 'popcorn'), 61),
    pig(76, 'Zoomie', 'texel', 'brindle', C.brindle, 5, 'aqua', 'zoomies'),
    pig(77, 'Wheekers', 'silkie', 'tortAndWhite', C.tortWhite, 5, 'sunset', 'wheek'),
    pig(78, 'Rumble', 'coronet', 'dalmatian', C.spots, 5, 'dusk', 'rumble'),
    pig(79, 'Pancake', 'texel', 'dalmatian', C.spots, 5, 'meadow', 'flop'),
    pig(80, 'Purrcy', 'coronet', 'agouti', C.goldenAgouti, 5, 'candy', 'purr'),

    // Items for the pen.
    item(81, 'hay-pile', 'Hay Pile', 'hay', 'Bedding', 1, 'hay'),
    item(82, 'pellet-bowl', 'Pellet Bowl', 'pellets', 'Food', 1, 'apricot'),
    item(83, 'carrots', 'Carrots', 'carrots', 'Food', 1, 'mint'),
    item(84, 'water-bottle', 'Water Bottle', 'bottle', 'Drink', 1, 'sky'),
    item(85, 'cardboard-box', 'Cardboard Box', 'box', 'Hideout', 1, 'sand'),
    item(86, 'paper-balls', 'Paper Balls', 'paperBall', 'Toy', 1, 'blue'),
    item(87, 'chew-sticks', 'Chew Sticks', 'chewSticks', 'Toy', 1, 'butter'),
    item(88, 'cucumber', 'Cucumber', 'cucumber', 'Food', 1, 'sage'),
    item(89, 'peaflakes', 'Peaflakes', 'peaflakes', 'Treat', 2, 'sage'),
    item(90, 'dandelions', 'Dandelions', 'dandelions', 'Treat', 2, 'lemon'),
    item(91, 'willow-ball', 'Willow Ball', 'willowBall', 'Toy', 2, 'sand'),
    item(92, 'hay-rack', 'Hay Rack', 'hayRack', 'Feeder', 2, 'hay'),
    item(93, 'wooden-bridge', 'Wooden Bridge', 'bridge', 'Furniture', 2, 'fern'),
    item(94, 'fleece-blanket', 'Fleece Blanket', 'fleece', 'Bedding', 2, 'lilac'),
    item(95, 'hidey-house', 'Hidey House', 'hideyHouse', 'Hideout', 3, 'rose'),
    item(96, 'fleece-tunnel', 'Fleece Tunnel', 'tunnel', 'Hideout', 3, 'lilac'),
    item(97, 'cuddle-cup', 'Cuddle Cup', 'cuddleCup', 'Bed', 3, 'blue'),
    item(98, 'herb-garden', 'Herb Garden', 'herbs', 'Food', 3, 'mint'),
    item(99, 'hammock', 'Hammock', 'hammock', 'Bed', 4, 'blue'),
    item(100, 'cardboard-castle', 'Cardboard Castle', 'castle', 'Hideout', 4, 'peach'),
  ],
};
