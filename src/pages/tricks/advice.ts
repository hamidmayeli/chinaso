import type { CardId, Suit } from '../../games/cards';
import { suitOf, type Play } from '../../games/tricks';
import type { Translate } from '../../i18n/format';

/** What whoever's turn it is may play. */
export function playAdvice(t: Translate, trick: Play[], legal: CardId[], trump: Suit | null) {
  if (trick.length === 0) return t('lead');
  const led = suitOf(trick[0].card);
  if (legal.some(id => suitOf(id) === led)) return t('follow', { suit: t(led) });
  return t(legal.some(id => suitOf(id) === trump) ? 'freeCard' : 'anyCard', { suit: t(led) });
}
