import { useEffect, useState } from 'react';

/**
 * The current time, refreshed every `intervalMs`. Reading Date.now() during
 * render isn't pure; this keeps renders repeatable and still notices a new
 * day (goals, the show) within a minute or so.
 */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
