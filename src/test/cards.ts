import { SUITS, type CardId } from '../game/cards';
import type { Random } from '../game/deal';

/** `c('7H')`, or `c('7H', 1)` for the same card of the second deck. `c('*')` and `c('**')` are a deck's jokers. */
export function c(name: string, deck = 0): CardId {
  if (name.startsWith('*')) return deck * 54 + 51 + name.length;
  const rank = { A: 1, J: 11, Q: 12, K: 13 }[name.slice(0, -1)] ?? Number(name.slice(0, -1));
  return deck * 54 + SUITS.findIndex(suit => suit[0].toUpperCase() === name.at(-1)) * 13 + rank - 1;
}
export const cs = (names: string, deck = 0) => names.split(' ').map(name => c(name, deck));

/** The same "random" numbers every time. */
export function seeded(seed: number): Random {
  let state = seed >>> 0;
  return below => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % below;
  };
}
