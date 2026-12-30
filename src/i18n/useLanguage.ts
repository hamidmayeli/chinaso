import { createContext, useContext, useMemo } from 'react';
import type { CardId } from '../games/cards';
import { cardName, formatNumber, listNames, localDigits, rankName, translate, type Language, type Translate } from './format';

export const LanguageContext = createContext<{ language: Language; setLanguage(language: Language): void }>({
  language: 'en', setLanguage: () => {},
});

/** Everything a component needs to speak the player's language. */
export function useLanguage() {
  const { language, setLanguage } = useContext(LanguageContext);
  return useMemo(() => {
    const t: Translate = (key, params) => translate(language, key, params);
    return {
      language, setLanguage, t,
      num: (value: number) => formatNumber(language, value),
      digits: (text: string) => localDigits(language, text),
      card: (id: CardId) => cardName(t, language, id),
      rank: (rank: number) => rankName(t, language, rank),
      list: (names: string[]) => listNames(language, names),
    };
  }, [language, setLanguage]);
}
