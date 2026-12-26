import { describe, expect, it } from 'vitest';
import { SUITS, type Suit } from '../game/cards';
import { cs } from '../test/cards';
import { sortTrickCards, suitOf } from './tricks';

const isRed = (suit: Suit) => suit === 'hearts' || suit === 'diamonds';

describe('the order of a hand', () => {
  it('has trumps first, then the colours in turn, and the strongest cards first', () => {
    expect(sortTrickCards(cs('2S KS 3H AH 9C 5D JD'), 'hearts')).toEqual(cs('AH 3H KS 2S JD 5D 9C'));
    expect(sortTrickCards(cs('2S 3H 9C 5D'), 'clubs')).toEqual(cs('9C 3H 2S 5D'));
    expect(sortTrickCards(cs('2S 3H 9C 5D'), null)).toEqual(cs('2S 3H 9C 5D'));
  });

  it('stays as it is when the last trump is gone', () => {
    for (const trump of SUITS) {
      for (let held = 1; held < 16; held++) {
        const cards = SUITS.filter((suit, i) => suit !== trump && held & (1 << i)).flatMap(suit => cs(`4${suit[0].toUpperCase()}`));
        const [, ...rest] = sortTrickCards([...cards, ...cs(`9${trump[0].toUpperCase()}`)], trump);
        const reds = cards.filter(card => isRed(suitOf(card))).length;
        // with three left, the odd one has to be in the middle, which it already is
        if (reds !== cards.length && reds !== 0) expect(sortTrickCards(cards, trump)).toEqual(rest);
      }
    }
  });

  it('has no two suits of one colour next to each other, unless it can not be helped', () => {
    for (let held = 1; held < 16; held++) {
      const suits = SUITS.filter((_, i) => held & (1 << i));
      const cards = suits.flatMap(suit => cs(`4${suit[0].toUpperCase()} 9${suit[0].toUpperCase()}`));
      for (const trump of [null, ...SUITS]) {
        const sorted = sortTrickCards(cards, trump);
        expect(sorted.toSorted((a, b) => a - b)).toEqual(cards.toSorted((a, b) => a - b));
        const order = sorted.map(suitOf).filter((suit, i, all) => suit !== all[i - 1]);
        expect(order).toHaveLength(suits.length);
        if (trump && suits.includes(trump)) expect(order[0]).toBe(trump);
        const clashes = order.filter((suit, i) => i > 0 && isRed(suit) === isRed(order[i - 1])).length;
        const red = suits.filter(isRed).length;
        const black = suits.length - red;
        // two of the one colour and none of the other, or a trump of the colour that is alone
        const isForced = Math.min(red, black) === 0 ? suits.length === 2
          : suits.length === 3 && trump !== null && suits.includes(trump) && (isRed(trump) ? red : black) === 1;
        expect(clashes, `${suits} with trumps ${trump}`).toBe(isForced ? 1 : 0);
      }
    }
  });
});
