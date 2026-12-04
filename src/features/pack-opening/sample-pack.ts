import type { CardDef } from '@/features/cards/types';

/**
 * Placeholder cards for the renderer test. Not a set design: names, numbers
 * and rarities are stand-ins, and every test pack is rigged to contain one
 * gold-frame and one holo card so each opening exercises every finish.
 */
const POOL: CardDef[] = [
  {
    id: 'biscuit',
    number: 3,
    name: 'Biscuit',
    subtitle: 'American · Self',
    look: { breed: 'american', pattern: 'self', base: '#e2a65c', accent: '#c98a3e', seed: 3 },
    background: ['#fdebd9', '#f8d3b4'],
    rarity: 1,
    finish: 'plain',
  },
  {
    id: 'oreo',
    number: 7,
    name: 'Oreo',
    subtitle: 'American · Dutch',
    look: { breed: 'american', pattern: 'dutch', base: '#fff8f0', accent: '#3a2c27', seed: 7 },
    background: ['#e4f2fb', '#c7def3'],
    rarity: 1,
    finish: 'plain',
  },
  {
    id: 'clover',
    number: 12,
    name: 'Clover',
    subtitle: 'American · Tort & White',
    look: { breed: 'american', pattern: 'tortAndWhite', base: '#fff8f0', accent: '#d9822b', accent2: '#3a2c27', seed: 12 },
    background: ['#e6f5ea', '#c9e9d3'],
    rarity: 1,
    finish: 'plain',
  },
  {
    id: 'nutmeg',
    number: 18,
    name: 'Nutmeg',
    subtitle: 'Abyssinian · Tortoiseshell',
    look: { breed: 'abyssinian', pattern: 'tortoiseshell', base: '#c8743b', accent: '#3a2a22', seed: 18 },
    background: ['#fff3d6', '#fbe0a6'],
    rarity: 2,
    finish: 'plain',
  },
  {
    id: 'pepper',
    number: 24,
    name: 'Pepper',
    subtitle: 'Abyssinian · Roan',
    look: { breed: 'abyssinian', pattern: 'roan', base: '#6b5a55', accent: '#ffffff', seed: 24 },
    background: ['#eee6fa', '#d9cbf2'],
    rarity: 2,
    finish: 'plain',
  },
  {
    id: 'marble',
    number: 29,
    name: 'Marble',
    subtitle: 'Teddy · Dalmatian',
    look: { breed: 'teddy', pattern: 'dalmatian', base: '#fff8f0', accent: '#3a2c27', seed: 29 },
    background: ['#fde6ec', '#f6c9d5'],
    rarity: 2,
    finish: 'plain',
  },
  {
    id: 'hazel',
    number: 35,
    name: 'Hazel',
    subtitle: 'Peruvian · Agouti',
    look: { breed: 'peruvian', pattern: 'agouti', base: '#9a6b43', accent: '#d2ad84', seed: 35 },
    background: ['#e6f5ea', '#c2e4cd'],
    rarity: 3,
    finish: 'goldFrame',
  },
  {
    id: 'waffles',
    number: 41,
    name: 'Waffles',
    subtitle: 'Peruvian · Dutch',
    look: { breed: 'peruvian', pattern: 'dutch', base: '#fff8f0', accent: '#b5651d', seed: 41 },
    background: ['#fdebd9', '#f6cfae'],
    rarity: 3,
    finish: 'goldFrame',
  },
  {
    id: 'mochi',
    number: 52,
    name: 'Mochi',
    subtitle: 'Teddy · Himalayan',
    look: { breed: 'teddy', pattern: 'himalayan', base: '#fff6ea', accent: '#4a3a35', seed: 52 },
    background: ['#e4eefb', '#c5d8f4'],
    rarity: 4,
    finish: 'holo',
  },
  {
    id: 'pip',
    number: 57,
    name: 'Pip',
    subtitle: 'Skinny pig',
    look: { breed: 'skinny', pattern: 'self', base: '#e9b7a1', accent: '#8a5a44', seed: 57 },
    background: ['#fff3d6', '#f9dc9c'],
    rarity: 4,
    finish: 'holo',
  },
];

function pick<T>(items: T[], count: number): T[] {
  const copy = [...items];
  const out: T[] = [];
  while (out.length < count && copy.length > 0) {
    out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  }
  return out;
}

/** Five cards: three commons, then a gold frame, then a holo last for the big reveal. */
export function drawTestPack(): CardDef[] {
  return [
    ...pick(POOL.filter((c) => c.rarity <= 2), 3),
    ...pick(POOL.filter((c) => c.rarity === 3), 1),
    ...pick(POOL.filter((c) => c.rarity === 4), 1),
  ];
}

export const PACK_SIZE = 5;
