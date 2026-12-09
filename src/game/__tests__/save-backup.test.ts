import { backUpIfChanging, backupKey, savedVersion } from '../save-backup';

describe('backing up a save', () => {
  function run(raw: string | null, current = 7) {
    const written = new Map<string, string>();
    const key = backUpIfChanging(raw, 'game', current, (k, v) => void written.set(k, v));
    return { key, written };
  }

  it('reads the version a save was written at', () => {
    expect(savedVersion(JSON.stringify({ state: {}, version: 6 }))).toBe(6);
    expect(savedVersion(JSON.stringify({ state: {} }))).toBe(0);
    expect(savedVersion('{not json')).toBeNull();
    expect(savedVersion('null')).toBeNull();
  });

  it('leaves a current save alone', () => {
    const { key, written } = run(JSON.stringify({ state: {}, version: 7 }));
    expect(key).toBeNull();
    expect(written.size).toBe(0);
  });

  it('has nothing to keep for a new player', () => {
    expect(run(null).key).toBeNull();
  });

  it('keeps an older save before it is upgraded', () => {
    const raw = JSON.stringify({ state: { coins: 12 }, version: 6 });
    const { key, written } = run(raw);
    expect(key).toBe(backupKey('game', 6));
    expect(written.get('game-backup-v6')).toBe(raw);
  });

  it('keeps a save it cannot read, before a new game replaces it', () => {
    const { written } = run('{"state": {"coins": 1');
    expect(written.get('game-backup-unreadable')).toBe('{"state": {"coins": 1');
  });

  it('keeps a save from a newer version too, in case an update is rolled back', () => {
    const { written } = run(JSON.stringify({ state: {}, version: 9 }));
    expect(written.has('game-backup-v9')).toBe(true);
  });
});
