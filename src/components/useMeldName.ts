import { cardOf } from '../game/cards';
import { jokerRank, type Meld } from '../game/sets';
import { useLanguage } from '../i18n/useLanguage';

/** Reads a set out loud, for screen readers. */
export function useMeldName() {
  const { t, card, rank, list } = useLanguage();
  return (meld: Meld) => {
    const joker = jokerRank(meld);
    return list(meld.cards.map(id => (cardOf(id).joker && joker ? t('jokerAs', { rank: rank(joker) }) : card(id))));
  };
}
