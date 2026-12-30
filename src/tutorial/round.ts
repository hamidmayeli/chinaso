import type { CardId } from '../games/cards';
import type { GameKind, Games } from '../games/registry';
import type { Seat } from '../games/rules';

export const ME = 'me';

/** What the player sees and has done so far. */
export type Progress<K extends GameKind> = { game: Games[K]['game']; picked: CardId[]; groups: CardId[][] };
/** What to do next: which text, and the `data-spot` of everything that may be tapped. */
export type Hint = { say: string; tap: string[] };
/** One situation of a lesson. */
export type Round<K extends GameKind> = {
  start: () => Games[K]['game'];
  /** Null when the round is done. */
  hint: (progress: Progress<K>) => Hint | null;
  /** Whether this move belongs to the lesson. */
  allow: (action: Games[K]['action'], game: Games[K]['game']) => boolean;
  /** What another player does by themselves. */
  reply?: (game: Games[K]['game']) => { seat: Seat; action: Games[K]['action'] } | null;
};

/** Leads to exactly these picked cards. */
export function pick(picked: CardId[], wanted: CardId[], say: string, where: 'card' | 'top' | 'trick' = 'card'): Hint | null {
  const spot = (card: CardId) => `${where}:${card}`;
  const wrong = picked.filter(card => !wanted.includes(card));
  if (wrong.length > 0) return { say: 'unpick', tap: wrong.map(spot) };
  const missing = wanted.filter(card => !picked.includes(card));
  return missing.length > 0 ? { say, tap: missing.map(spot) } : null;
}
