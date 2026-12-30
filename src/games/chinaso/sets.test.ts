import { describe, expect, it } from 'vitest';
import { c, cs } from '../../test/cards';
import { jokerRank, placements, readAs, readings, type Meld } from './sets';

const read = (names: string) => readings(cs(names));
const meld = (names: string, end: 'low' | 'high' = 'high'): Meld => readAs(cs(names), end)!;
const lows = (names: string) => read(names).map(m => (m.kind === 'straight' ? m.low : null));

describe('three-of-a-kind', () => {
  it('needs three cards of one rank, of any suits', () => {
    expect(read('7H 7S 7C')).toMatchObject([{ kind: 'trio', rank: 7 }]);
    expect(readings([c('7H'), c('7H', 1), c('7C')])).toHaveLength(1);
    expect(read('7H 7S')).toEqual([]);
    expect(read('7H 7S 8C')).toEqual([]);
    expect(read('7H 7S 7C 7D *')).toHaveLength(1);
  });

  it('never counts one physical card twice', () => {
    expect(read('7H 7H 7S')).toEqual([]);
  });
});

describe('straights', () => {
  it('needs three cards of one suit in a row, in any order of tapping', () => {
    expect(read('10H 8H 9H')).toMatchObject([{ kind: 'straight', suit: 'hearts', low: 8, cards: cs('8H 9H 10H') }]);
    expect(read('8H 9H 10S')).toEqual([]);
    expect(read('8H 9H JH')).toEqual([]);
    expect(readings([c('8H'), c('8H', 1), c('9H'), c('10H')])).toEqual([]);
  });

  it('has the ace high or low, but not both', () => {
    expect(lows('AS 2S 3S')).toEqual([1]);
    expect(lows('QS KS AS')).toEqual([12]);
    expect(read('KS AS 2S')).toEqual([]);
    expect(read('KS AS *')).toMatchObject([{ low: 12 }]); // only as the queen
    expect(read('KS AS 2S *')).toEqual([]);
    expect(lows('AS 2S *')).toEqual([1]); // only as the three
    expect(lows('AS 3S *')).toEqual([1]);
    expect(lows('AS QS *')).toEqual([12]);
  });

  it('is at most 13 cards long', () => {
    const all = 'AS 2S 3S 4S 5S 6S 7S 8S 9S 10S JS QS KS';
    expect(lows(all)).toEqual([1]);
    expect(read(`${all} *`)).toEqual([]);
    expect(readings([...cs(all), c('AS', 1)])).toEqual([]);
  });
});

describe('jokers', () => {
  it('allows one in a set', () => {
    expect(read('8H 8S *')).toHaveLength(1);
    expect(read('8H * **')).toEqual([]);
    expect(read('8H 8S 8C * **')).toEqual([]);
    for (const names of ['8H 8S *', '8H 9H *']) expect(placements(meld(names), c('**'))).toEqual([]);
  });

  it('fills a gap, or goes to the end that the player chooses', () => {
    expect(meld('8H 10H *')).toMatchObject({ low: 8, cards: cs('8H * 10H') });
    expect(read('8H JH *')).toEqual([]);
    expect(lows('8H 9H *')).toEqual([8, 7]);
    expect(meld('8H 9H *', 'low')).toMatchObject({ low: 7, cards: cs('* 8H 9H') });
    expect(jokerRank(meld('8H 9H *', 'low'))).toBe(7);
    expect(jokerRank(meld('QH KH *'))).toBe(1);
    expect(jokerRank(meld('8H 9H 10H'))).toBeNull();
  });

  it('can be added to a set without one', () => {
    expect(placements(meld('8H 8S 8C'), c('*'))).toHaveLength(1);
    expect(placements(meld('8H 9H 10H'), c('*')).map(p => p.end)).toEqual(['high', 'low']);
    expect(placements(meld('AH 2H 3H'), c('*')).map(p => p.end)).toEqual(['high']);
    expect(placements(meld('QH KH AH'), c('*')).map(p => p.end)).toEqual(['low']);
  });

  it('is replaced only by the exact card, from any deck, and stays in the set', () => {
    const straight = meld('8H * 10H');
    for (const deck of [0, 1]) {
      const swaps = placements(straight, c('9H', deck));
      expect(swaps).toMatchObject([
        { type: 'swap', end: 'high', meld: { low: 8, cards: [c('8H'), c('9H', deck), c('10H'), c('*')] } },
        { type: 'swap', end: 'low', meld: { low: 7, cards: [c('*'), c('8H'), c('9H', deck), c('10H')] } },
      ]);
    }
    for (const name of ['9S', '8H', '10H', '6H']) expect(placements(straight, c(name, 1))).toEqual([]);
  });

  it('stays put when a card goes to an end', () => {
    expect(placements(meld('8H * 10H'), c('JH'))).toMatchObject([{ type: 'add', meld: { low: 8, cards: cs('8H * 10H JH') } }]);
  });

  it('moves only to an end that is free', () => {
    const toQueen = meld('AH 2H 3H 4H * 6H 7H 8H 9H 10H JH QH');
    expect(placements(toQueen, c('5H'))).toMatchObject([{ type: 'swap', end: 'high', meld: { low: 1 } }]);
    const toAce = meld('3H 4H * QH KH AH 5H 6H 7H 8H 9H 10H');
    expect(toAce).toMatchObject({ low: 3 });
    expect(placements(toAce, c('JH'))).toMatchObject([{ type: 'swap', end: 'low', meld: { low: 2 } }]);
    const full = meld('AH 2H 3H 4H * 6H 7H 8H 9H 10H JH QH KH');
    expect(placements(full, c('5H'))).toEqual([]);
  });

  it('can stand for an ace and be replaced by it', () => {
    expect(placements(meld('QH KH *'), c('AH'))).toMatchObject([{ type: 'swap', end: 'low', meld: { low: 11 } }]);
    expect(placements(meld('2H 3H *', 'low'), c('AH'))).toMatchObject([{ type: 'swap', end: 'high', meld: { low: 1 } }]);
  });

  it('is never replaced in a three-of-a-kind', () => {
    expect(placements(meld('8H 8S *'), c('8C'))).toMatchObject([{ type: 'add', meld: { cards: cs('8H 8S * 8C') } }]);
  });
});

describe('adding cards to a straight', () => {
  it('extends it at its ends only', () => {
    const straight = meld('4H 5H 6H');
    expect(placements(straight, c('3H'))).toMatchObject([{ end: 'low', meld: { low: 3 } }]);
    expect(placements(straight, c('7H'))).toMatchObject([{ end: 'high', meld: { low: 4 } }]);
    for (const name of ['5H', '8H', '7S', 'AH']) expect(placements(straight, c(name, 1))).toEqual([]);
  });

  it('never goes around the ace', () => {
    expect(placements(meld('QH KH AH'), c('2H'))).toEqual([]);
    expect(placements(meld('AH 2H 3H'), c('KH'))).toEqual([]);
  });

  it('takes one ace at either end of 2 to K', () => {
    const long = meld('2H 3H 4H 5H 6H 7H 8H 9H 10H JH QH KH');
    const both = placements(long, c('AH'));
    expect(both.map(p => p.end)).toEqual(['high', 'low']);
    for (const { meld: next } of both) expect(placements(next, c('AH', 1))).toEqual([]);
  });
});
