import { useEffect, useState } from 'react';

/**
 * `on`, but staying true for `ms` after it turns false. For something costly
 * to set up that is often wanted back soon, like a tab's screen when a player
 * flicks between tabs.
 */
export function useLingering(on: boolean, ms: number): boolean {
  const [wasOn, setWasOn] = useState(on);
  const [lingering, setLingering] = useState(false);
  // Adjusting state while rendering, when `on` changes, as React suggests
  // over doing it in an effect.
  if (on !== wasOn) {
    setWasOn(on);
    setLingering(!on);
  }
  useEffect(() => {
    if (!lingering) return;
    const timer = setTimeout(() => setLingering(false), ms);
    return () => clearTimeout(timer);
  }, [lingering, ms]);
  return on || lingering;
}
