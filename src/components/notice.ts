import { createContext } from 'react';

/** Something that stays true for a while, shown at the top of the page. */
export const Notice = createContext<string | null>(null);
