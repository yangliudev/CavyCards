/*
 * The first-run guide: a short tip at a time, shown where it's useful, the
 * first time it's useful. Together they walk a new player through the loop
 * (open a pack, meet the herd, collect coins, buy packs) and introduce each
 * extra (reminders, goals, decorating, evolving, the binder) when it comes up.
 * The herd's status line already coaches feeding, petting and popcorn, so
 * there's no tip for those.
 *
 * Which tip shows is worked out here from plain facts about the game, so it
 * can be tested; the screens only gather the facts and show the tip.
 */

/** A tip, or a moment the guide remembers (`visitedHerd`). */
export type GuideMark =
  | 'welcome'
  | 'meetHerd'
  | 'visitedHerd'
  | 'goals'
  | 'herdIntro'
  | 'decorate'
  | 'evolve'
  | 'binder';

export type Seen = Readonly<Partial<Record<GuideMark, true>>>;

export interface Tip {
  title: string;
  body: string;
  /** A button that takes the player where the tip points. */
  action?: { label: string; href: '/herd' };
}

export const TIPS: Record<Exclude<GuideMark, 'visitedHerd'>, Tip> = {
  welcome: {
    title: 'Welcome to Cavy Cards!',
    body: 'Every card is a guinea pig, or something for their pen. Your first free packs are waiting: tap the pack to open one!',
  },
  meetHerd: {
    title: 'Your guinea pigs moved in!',
    body: 'New guinea pigs join your herd, where they earn coins for more packs. Go and say hello!',
    action: { label: 'Go to your herd', href: '/herd' },
  },
  goals: {
    title: 'Daily goals',
    body: 'Tap Goals at the top for three small things to do each day. Each one pays coins!',
  },
  herdIntro: {
    title: 'This is your herd',
    body: 'Your guinea pigs earn coins, even while the game is closed. Tap Collect to gather them, then spend them on packs.',
  },
  decorate: {
    title: 'You found an item!',
    body: 'Tap Decorate to put it in the pen. Comfy pens earn more, and an area with hay, water, food and a hideout counts double.',
  },
  evolve: {
    title: 'Ready to evolve!',
    body: 'Guinea pigs grow while they live in your herd. Tap one with ✨ to evolve it into a rarer card. You keep the old one too!',
  },
  binder: {
    title: 'Your binder',
    body: 'Every card you find goes here. Tap one to see it up close. Empty slots are cards still to find.',
  },
};

/** The Packs tab's tip. `reminders` asks whether to turn reminders on. */
export function packsTip(facts: {
  seen: Seen;
  packsOpened: number;
  herdSize: number;
  freePacksReady: number;
  remindersAsked: boolean;
}): 'welcome' | 'meetHerd' | 'reminders' | 'goals' | null {
  const { seen } = facts;
  if (facts.packsOpened === 0) return seen.welcome ? null : 'welcome';
  if (facts.herdSize > 0 && !seen.visitedHerd && !seen.meetHerd) return 'meetHerd';
  // Once the free packs are used up, a reminder for the next one is useful.
  if (facts.freePacksReady === 0 && !facts.remindersAsked) return 'reminders';
  if (facts.packsOpened >= 2 && seen.visitedHerd && !seen.goals) return 'goals';
  return null;
}

/** The Herd tab's tip. */
export function herdTip(facts: {
  seen: Seen;
  herdSize: number;
  ownsItem: boolean;
  itemsPlaced: number;
  someoneReadyToEvolve: boolean;
}): 'herdIntro' | 'decorate' | 'evolve' | null {
  const { seen } = facts;
  if (facts.herdSize === 0) return null;
  if (!seen.herdIntro) return 'herdIntro';
  if (facts.ownsItem && facts.itemsPlaced === 0 && !seen.decorate) return 'decorate';
  if (facts.someoneReadyToEvolve && !seen.evolve) return 'evolve';
  return null;
}

/** The Binder tab's tip. */
export function binderTip(facts: { seen: Seen; cardsOwned: number }): 'binder' | null {
  return facts.cardsOwned > 0 && !facts.seen.binder ? 'binder' : null;
}
