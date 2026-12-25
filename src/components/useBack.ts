import { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** The state of a page that has none of ours before it. */
export const STARTED_HERE = { startedHere: true };

/**
 * `back` goes to the page before this one, or to `home` if the visit started here. `replace` opens another page in place of
 * this one, and that page still knows whether the visit started here.
 */
export function useBack(home: string) {
  const navigate = useNavigate();
  const { key, state } = useLocation();
  const isLeaving = useRef(false);
  const startedHere = key === 'default' || (state as Partial<typeof STARTED_HERE> | null)?.startedHere === true;
  const replace = (path: string) => void navigate(path, { replace: true, state: startedHere ? STARTED_HERE : null });
  const back = () => {
    if (isLeaving.current) return; // a double tap would go back too far
    isLeaving.current = true;
    if (startedHere) replace(home);
    else void navigate(-1);
  };
  return { back, replace };
}
