import type { Language } from './format';

/** Named as in `cardsNamed`, each with its text. */
export const rightSets = [['trio', '7H 7S 7C'], ['longer', '4C 5C 6C 7C'], ['joker', '5H 6H * 8H'], ['aceHigh', 'QS KS AS']] as const;
export const wrongSets = [['suits', '5H 6S 7H'], ['two', 'JD JS'], ['ace', 'KS AS 2S'], ['jokers', '9H * **']] as const;

const en = {
  trio: 'Same number, any suits',
  longer: 'One suit, in a row. Longer is fine',
  joker: 'The joker is the 7',
  aceHigh: 'The ace can be high, or low before a 2',
  suits: 'Different suits',
  two: 'Only two cards',
  ace: 'The ace can\'t be in the middle',
  jokers: 'Only one joker in a set',
  playsNow: 'Plays now',
  discarded: 'Discarded it',
  discardOrder: 'The current player chooses first. If they draw from the deck, the others may have the card, in this order.',
  swap: 'The 9 takes the joker\'s place, and the joker moves to an end.',
  chinaso: 'In the first hand: all sets at once, and the last card as the discard.',
};

export const exampleTexts: Record<Language, typeof en> = {
  en,
  fa: {
    trio: 'یک عدد، از هر خالی',
    longer: 'یک خال و پشت سر هم. بلندتر هم می‌شود',
    joker: 'جوکر به جای ۷ است',
    aceHigh: 'آس می‌تواند آخر باشد، یا اول و پیش از ۲',
    suits: 'خال‌ها یکی نیست',
    two: 'فقط دو کارت است',
    ace: 'آس نمی‌تواند وسط باشد',
    jokers: 'هر گروه فقط یک جوکر',
    playsNow: 'نوبتش است',
    discarded: 'این را انداخت',
    discardOrder: 'اول کسی که نوبتش است انتخاب می‌کند. اگر از دسته بردارد، بقیه به این ترتیب می‌توانند کارت را بگیرند.',
    swap: '۹ جای جوکر می‌نشیند و جوکر به یک سر ردیف می‌رود.',
    chinaso: 'در دست اول: همهٔ گروه‌ها یک‌جا، و کارت آخر را می‌اندازی.',
  },
};
