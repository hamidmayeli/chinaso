import { expect, it } from 'vitest';
import { c, cs } from '../../test/cards';
import { addGroup, emptyLayout, follow, groupMeld, loadLayout, looseCards, moveCard, removeGroup, saveLayout, sortLayout } from './layout';

const start = follow(emptyLayout, cs('KD 7H * 2C 7S KS 7C'));

it('sorts by number or by suit, with jokers last', () => {
  expect(start.order).toEqual(cs('2C 7S 7H 7C KS KD *'));
  expect(sortLayout(start, 'suit').order).toEqual(cs('7S KS 7H 2C 7C KD *'));
  expect(start.fresh).toEqual([]);
});

it('puts new cards in their place and marks them', () => {
  const next = follow(start, [...start.order, c('9H')]);
  expect(next.order).toEqual(cs('2C 7S 7H 7C 9H KS KD *'));
  expect(next.fresh).toEqual([c('9H')]);
  expect(follow(next, next.order)).toBe(next);
  const own = moveCard(start, c('KD'), -1);
  expect(own.order).toEqual(cs('2C 7S 7H 7C KD KS *'));
  expect(follow(own, [...own.order, c('9H')]).order.at(-1)).toBe(c('9H'));
});

it('keeps groups until one of their cards is gone', () => {
  const grouped = addGroup(start, cs('7S 7H 7C'), 'high');
  expect(looseCards(grouped)).toEqual(cs('2C KS KD *'));
  expect(groupMeld(grouped.groups[0])).toMatchObject({ kind: 'trio', rank: 7 });
  expect(follow(grouped, [...grouped.order, c('9H')]).groups).toHaveLength(1);
  const without = follow(grouped, cs('2C 7S 7H KS KD *'));
  expect(without.groups).toEqual([]);
  expect(looseCards(without)).toHaveLength(6);
  expect(removeGroup(grouped, grouped.groups[0]).groups).toEqual([]);
});

it('moves a card past grouped ones', () => {
  const grouped = addGroup(start, cs('7S 7H 7C'), 'high');
  expect(looseCards(moveCard(grouped, c('KS'), -1))).toEqual(cs('KS 2C KD *'));
  expect(moveCard(grouped, c('2C'), -1)).toBe(grouped);
});

it('survives a reload, but is not used for another seat', () => {
  const grouped = addGroup(start, cs('7S 7H 7C'), 'high');
  saveLayout('me', grouped);
  expect(loadLayout('me')).toEqual(grouped);
  expect(loadLayout('someone else')).toEqual(emptyLayout);
  localStorage.setItem('chinaso.hand', '{"seat":"me","order":[1],"groups":[{}]}');
  expect(loadLayout('me')).toEqual(emptyLayout);
});

it('starts a new hand sorted, also after cards were moved', () => {
  const before = addGroup(moveCard(start, c('KD'), -1), cs('7S 7H 7C'), 'high');
  // some of the same cards may be dealt again
  const next = follow(before, cs('KD 7S 7H 7C 3S'), 2);
  expect(next).toEqual({ hand: 2, sort: 'rank', order: cs('3S 7S 7H 7C KD'), groups: [], fresh: [] });
  expect(follow(next, next.order, 2)).toBe(next);
  expect(follow(sortLayout(before, 'suit'), cs('2C 3S'), 2)).toMatchObject({ sort: 'suit', order: cs('3S 2C') });
});

it('keeps what is left of a big group', () => {
  const grouped = addGroup(follow(emptyLayout, cs('7S 7H 7C 7D 2C')), cs('7S 7H 7C 7D'), 'high');
  expect(follow(grouped, cs('7S 7H 7C 2C')).groups).toEqual([{ cards: cs('7S 7H 7C'), end: 'high' }]);
});
