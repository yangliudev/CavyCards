/*
 * A copy of the saved game, kept before the game changes it in a way that
 * could lose it. Loading a save that's from an older version upgrades it,
 * and a save that can't be read at all is replaced by a new game the moment
 * anything is saved. In either case the raw save is copied aside first, so an
 * update that gets an upgrade wrong can still bring a player's collection back.
 */

/** Where backups go: one per save version, so upgrading twice keeps both. */
export function backupKey(saveKey: string, version: number | null): string {
  return `${saveKey}-backup-${version === null ? 'unreadable' : `v${version}`}`;
}

/** The version a raw save says it is, or null if it can't be read. */
export function savedVersion(raw: string): number | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const version = (parsed as { version?: unknown }).version;
    return typeof version === 'number' ? version : 0;
  } catch {
    return null;
  }
}

/**
 * Copies `raw` aside unless it's a readable save of the current version.
 * Returns the backup's key, or null if none was needed.
 */
export function backUpIfChanging(
  raw: string | null,
  saveKey: string,
  currentVersion: number,
  write: (key: string, value: string) => void,
): string | null {
  if (raw === null) return null;
  const version = savedVersion(raw);
  if (version === currentVersion) return null;
  const key = backupKey(saveKey, version);
  write(key, raw);
  return key;
}
