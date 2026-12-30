import { describe, expect, it } from 'vitest';
import { secureRandom } from '../multiplayer/random';
import { c, cs, seeded } from '../test/cards';
import { allCards, cardOf, decksFor, isJoker, points, sumPoints } from './cards';
import { cut, deal, shuffle } from './deal';

describe('cards', () => {
  it('gives every physical card its own ID', () => {
    const cards = allCards(3);
    expect(new Set(cards).size).toBe(162);
    expect(cards.filter(isJoker)).toHaveLength(6);
    expect(cards.filter(id => { const card = cardOf(id); return !card.joker && card.suit === 'hearts' && card.rank === 7; })).toHaveLength(3);
    expect(c('7H')).not.toBe(c('7H', 1));
    expect(cardOf(c('7H', 1))).toEqual({ joker: false, suit: 'hearts', rank: 7 });
  });

  it('uses more decks for more players', () => {
    expect([2, 5, 6, 8, 9, 10].map(decksFor)).toEqual([2, 2, 3, 3, 4, 4]);
  });

  it('scores cards as on the rules page', () => {
    expect(cs('2S 10H JD QC KS AH *').map(points)).toEqual([2, 10, 10, 10, 10, 20, 50]);
    expect(sumPoints(cs('9H AS *'))).toBe(79);
  });
});

describe('shuffling and dealing', () => {
  it('keeps every card and is even', () => {
    const counts = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    for (let i = 0; i < 20_000; i++) shuffle([0, 1, 2, 3], secureRandom).forEach((card, at) => counts[at][card]++);
    counts.flat().forEach(count => expect(Math.abs(count - 5000)).toBeLessThan(400)); // over 6 standard deviations
    expect(shuffle(allCards(2), seeded(1)).sort((a, b) => a - b)).toEqual(allCards(2));
  });

  it('gives the cutter a joker from the bottom two cards of the packet', () => {
    const pile = [c('2S'), c('*'), c('3S'), c('4S')];
    expect(cut(pile, 2)).toEqual({ joker: c('*'), pile: [c('3S'), c('4S'), c('2S')] });
    expect(cut(pile, 3)).toEqual({ joker: c('*'), pile: [c('4S'), c('2S'), c('3S')] });
    expect(cut([...pile, c('5S')], 4)).toEqual({ joker: null, pile: [c('5S'), ...pile] });
    // two jokers: only the bottom one
    expect(cut([c('*'), c('**'), c('4S')], 2)).toEqual({ joker: c('**'), pile: [c('4S'), c('*')] });
  });

  it.each([2, 3, 5, 8, 10])('deals the same number of cards to %i players, whoever cuts a joker', count => {
    const order = Array.from({ length: count }, (_, i) => `p${i}`);
    const decks = decksFor(count);
    let jokersCut = 0;
    for (let seed = 0; seed < 150; seed++) {
      const { hands, draw, firstDiscard, cutJoker } = deal(order, 12, decks, seeded(seed));
      order.forEach(seat => expect(hands[seat]).toHaveLength(12));
      const all = [...Object.values(hands).flat(), ...draw, firstDiscard];
      expect(all.toSorted((a, b) => a - b)).toEqual(allCards(decks));
      if (cutJoker) {
        jokersCut++;
        expect(cutJoker).toBe(order.at(-2)); // the dealer is last, so this is the dealer's right
        expect(isJoker(hands[cutJoker][0])).toBe(true);
      }
    }
    expect(jokersCut).toBeGreaterThan(0);
  });
});
