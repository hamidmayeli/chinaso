import { expect, it } from 'vitest';
import { c } from '../test/cards';
import { en } from './en';
import { fa } from './fa';
import { listNames, cardName, handNeed, translate, type Translate } from './format';

const t: Translate = (key, params) => translate('en', key, params);
const tf: Translate = (key, params) => translate('fa', key, params);

it('fills in numbers, plurals and names', () => {
  expect(t('yourCards', { n: 1 })).toBe('Your 1 card');
  expect(t('yourCards', { n: 12 })).toBe('Your 12 cards');
  expect(tf('yourCards', { n: 12 })).toBe('۱۲ کارت تو');
  expect(t('playing', { name: 'Ali' })).toBe('Ali is playing.');
  expect(listNames('en', ['علی', 'Reza'])).toBe('\u2068علی\u2069 and Reza');
  expect(listNames('fa', ['علی', 'Reza'])).toBe('علی و \u2068Reza\u2069');
  expect(t('playing', { name: 'علی' })).toBe('\u2068علی\u2069 is playing.');
});

it('names cards and what a hand needs', () => {
  expect(cardName(t, 'en', c('KH'))).toBe('king of hearts');
  expect(cardName(tf, 'fa', c('7C'))).toBe('۷ گشنیز');
  expect(cardName(t, 'en', c('*'))).toBe('joker');
  expect(handNeed(t, { trios: 1, straights: 2 })).toBe('1 three-of-a-kind and 2 straights');
  expect(handNeed(tf, { trios: 4, straights: 0 })).toBe('۴ سه‌تایی');
});

it('uses the same placeholders in both languages', () => {
  const names = (text: string) => [...new Set([...text.matchAll(/\{(\w+)/g)].map(match => match[1]))].sort();
  for (const key of Object.keys(en) as (keyof typeof en)[]) expect([key, names(fa[key])]).toEqual([key, names(en[key])]);
});
