import { useEffect, useState } from 'react';

/** Counts down from `ms` at the time `at`. Null stays null. */
export function useSecondsLeft(at: number, ms: number | null) {
  const [now, setNow] = useState(at);
  useEffect(() => {
    if (ms === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [at, ms]);
  // until the first tick, `now` may still be from an earlier countdown
  return ms === null ? null : Math.max(0, Math.ceil((ms - Math.max(0, now - at)) / 1000));
}
