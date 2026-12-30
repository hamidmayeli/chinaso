import type { Suit } from '../games/cards';
import type { GameKind } from '../games/registry';
import type { TextKey } from '../i18n/en';
import type { Translate } from '../i18n/format';

// the same letters in both languages, as on real cards
const letters: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
export const letterOf = (rank: number) => letters[rank] ?? String(rank);

export const isRed = (suit: Suit) => suit === 'hearts' || suit === 'diamonds';

export const capital = (kind: GameKind) => kind[0].toUpperCase() + kind.slice(1);
export const kindName = (t: Translate, kind: GameKind) => t(`kind${capital(kind)}` as TextKey);

const BOT_NAMES = ['bot1', 'bot2', 'bot3', 'bot4', 'bot5', 'bot6', 'bot7', 'bot8', 'bot9'] as const;
/** Names for new bots, that nobody has yet. */
export function newBots(t: Translate, taken: string[], count: number) {
  const names = BOT_NAMES.map(key => t(key));
  const free = names.filter(name => !taken.some(other => other.toLowerCase() === name.toLowerCase()));
  return [...free, ...names].slice(0, count);
}
