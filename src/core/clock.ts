import { useEffect, useState } from 'react';
import { toISO, type ISODate } from './dates';

/** Current time, refreshed every minute and when the app comes back to the foreground. */
export function useMinute(): number {
  const [t, setT] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const tick = () => setT(Math.floor(Date.now() / 60_000));
    const iv = setInterval(tick, 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return t;
}

/** Today's date, refreshed when the day rolls over. */
export function useToday(): ISODate {
  const t = useMinute();
  return toISO(new Date(t * 60_000));
}
