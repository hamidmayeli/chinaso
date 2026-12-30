import { cardOf, type CardId } from '../games/cards';
import { en, type TextKey } from './en';
import { fa } from './fa';

export type Language = 'en' | 'fa';
export type Params = Record<string, string | number>;
export type Translate = (key: TextKey, params?: Params) => string;

const texts = { en, fa };
const RTL = /[\u0590-\u08ff]/;
/** Keeps a name in the other direction from mixing up the words around it. */
const isolate = (language: Language, text: string) => (RTL.test(text) === (language === 'fa') ? text : `\u2068${text}\u2069`);

export const formatNumber = (language: Language, value: number) =>
  value.toLocaleString(language === 'fa' ? 'fa-IR' : 'en-US', { useGrouping: false });

/** Puts digits in a text, such as a room code, into the language's own digits. */
export const localDigits = (language: Language, text: string) =>
  (language === 'fa' ? text.replace(/\d/g, digit => String.fromCharCode(0x06f0 + Number(digit))) : text);

export function translate(language: Language, key: TextKey, params: Params = {}): string {
  return texts[language][key].replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, name: string, one?: string, many?: string) => {
    const value = params[name];
    if (one !== undefined && many !== undefined) return value === 1 ? one : many;
    if (typeof value === 'number') return formatNumber(language, value);
    const text = value ?? '';
    // a name in the other direction must not reorder the text around it
    return isolate(language, text);
  });
}

export function rankName(t: Translate, language: Language, rank: number) {
  if (rank === 1 || rank > 10) return t(`rank${rank}` as TextKey);
  return formatNumber(language, rank);
}

export function cardName(t: Translate, language: Language, id: CardId) {
  const card = cardOf(id);
  return card.joker ? t('joker') : t('cardName', { rank: rankName(t, language, card.rank), suit: t(card.suit) });
}

/** What a hand requires, such as "2 three-of-a-kinds and 1 straight". */
export function handNeed(t: Translate, { trios, straights }: { trios: number; straights: number }) {
  const parts = [trios && t('trios', { n: trios }), straights && t('straights', { n: straights })].filter(Boolean) as string[];
  return parts.length === 2 ? t('and', { a: parts[0], b: parts[1] }) : parts[0];
}

export const listNames = (language: Language, names: string[]) => new Intl.ListFormat(language).format(names.map(name => isolate(language, name)));
