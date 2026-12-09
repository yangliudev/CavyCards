import { binderTip, herdTip, packsTip, type Seen } from '../tips';

describe('the Packs tab tip', () => {
  const fresh = { seen: {} as Seen, packsOpened: 0, herdSize: 0, freePacksReady: 2, remindersAsked: false };

  it('welcomes a new player until the first pack', () => {
    expect(packsTip(fresh)).toBe('welcome');
    expect(packsTip({ ...fresh, seen: { welcome: true } })).toBeNull();
  });

  it('then points to the herd until the player has been there', () => {
    const opened = { ...fresh, packsOpened: 1, herdSize: 3, freePacksReady: 1 };
    expect(packsTip(opened)).toBe('meetHerd');
    expect(packsTip({ ...opened, seen: { visitedHerd: true } })).toBeNull();
  });

  it('offers reminders once the free packs are used up, once', () => {
    const spent = { ...fresh, packsOpened: 2, herdSize: 3, freePacksReady: 0, seen: { visitedHerd: true } as Seen };
    expect(packsTip(spent)).toBe('reminders');
    expect(packsTip({ ...spent, remindersAsked: true })).toBe('goals');
    expect(packsTip({ ...spent, remindersAsked: true, seen: { visitedHerd: true, goals: true } })).toBeNull();
  });
});

describe('the Herd tab tip', () => {
  const herd = { seen: {} as Seen, herdSize: 3, ownsItem: false, itemsPlaced: 0, someoneReadyToEvolve: false };

  it('says nothing over an empty pen', () => {
    expect(herdTip({ ...herd, herdSize: 0 })).toBeNull();
  });

  it('introduces the herd first', () => {
    expect(herdTip({ ...herd, ownsItem: true, someoneReadyToEvolve: true })).toBe('herdIntro');
  });

  it('suggests decorating while the pen is bare and the player has an item', () => {
    const seen: Seen = { herdIntro: true };
    expect(herdTip({ ...herd, seen, ownsItem: true })).toBe('decorate');
    expect(herdTip({ ...herd, seen, ownsItem: true, itemsPlaced: 1 })).toBeNull();
  });

  it('explains evolving the first time someone is ready', () => {
    expect(herdTip({ ...herd, seen: { herdIntro: true }, someoneReadyToEvolve: true })).toBe('evolve');
    expect(herdTip({ ...herd, seen: { herdIntro: true, evolve: true }, someoneReadyToEvolve: true })).toBeNull();
  });
});

describe('the Binder tab tip', () => {
  it('shows once the player has a card, until dismissed', () => {
    expect(binderTip({ seen: {}, cardsOwned: 0 })).toBeNull();
    expect(binderTip({ seen: {}, cardsOwned: 5 })).toBe('binder');
    expect(binderTip({ seen: { binder: true }, cardsOwned: 5 })).toBeNull();
  });
});
