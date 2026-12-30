import { describe, expect, it } from 'vitest';
import { c, cs, seeded } from '../../test/cards';
import { allCards, isJoker, sumPoints, type CardId } from '../cards';
import { shuffle } from '../deal';
import { leftover } from './leftover';
import { readings } from './sets';

const pointsOf = (names: string) => leftover(cs(names)).points;
const sorted = (cards: CardId[]) => [...cards].sort((a, b) => a - b);

/** Every card is somewhere once, every set is one that could be laid down, and the points are those of the loose cards. */
function checkSplit(cards: CardId[]) {
  const { sets, loose, points } = leftover(cards);
  expect(sorted([...sets.flat(), ...loose])).toEqual(sorted(cards));
  for (const set of sets) expect(readings(set)).not.toEqual([]);
  expect(points).toBe(sumPoints(loose));
  return points;
}

describe('the cards left at the end of a hand', () => {
  it.each([
    ['2H 2D 2S AH', 20],
    ['2H 2D 2S AH 3H', 4], // the straight saves the ace
    ['2H 3H 4H 5H 6H', 0],
    ['2H 2D 9S', 13],
    ['2H 3H 4D', 9],
    ['QH KH AH', 0],
    ['KH AH 2H', 32],
    ['AH 2H 3H QH KH', 5], // the ace can only be at one end
    ['7H 7S 7C 7D 8D 9D', 0], // the 7 of diamonds goes to the straight
  ])('%s cost %i', (names, points) => {
    expect(pointsOf(names)).toBe(points);
    checkSplit(cs(names));
  });

  it('cost nothing when there are none', () => {
    expect(leftover([])).toEqual({ sets: [], loose: [], points: 0 });
  });

  it('may have a joker in a set, but only one', () => {
    expect(pointsOf('2H 2D *')).toBe(0);
    expect(pointsOf('5H 7H *')).toBe(0);
    expect(pointsOf('KH * **')).toBe(110);
    expect(pointsOf('2H 2D * **')).toBe(50);
    expect(pointsOf('2H 2D 9S 9C * **')).toBe(0);
    expect(pointsOf('2H 3H 4H *')).toBe(0);
    expect(pointsOf('2H 3H 4H 3S * **')).toBe(0); // a joker takes the place of the 3, which is needed elsewhere
    expect(pointsOf('*')).toBe(50);
  });

  it('may have the same card twice in a three-of-a-kind, but not in a straight', () => {
    expect(leftover([...cs('7H 7S'), c('7H', 1)]).points).toBe(0);
    expect(leftover([...cs('7H 8H'), c('7H', 1)]).points).toBe(22);
  });

  it('keep a long straight in one piece', () => {
    expect(leftover(cs('2H 3H 4H 5H 6H 7H')).sets).toHaveLength(1);
    expect(leftover(cs('AH 2H 3H 4H 5H 6H 7H 8H 9H 10H JH QH KH')).sets).toHaveLength(1);
  });

  it('are split as well as trying everything would', () => {
    /** Every way to take sets out, one after the other. */
    const best = (cards: CardId[]): number => {
      if (cards.length === 0) return 0;
      const [first, ...rest] = cards;
      let least = sumPoints([first]) + best(rest);
      for (let mask = 3; mask < 1 << rest.length; mask++) {
        const set = [first, ...rest.filter((_, i) => mask & (1 << i))];
        if (readings(set).length > 0) least = Math.min(least, best(rest.filter((_, i) => !(mask & (1 << i)))));
      }
      return least;
    };
    const random = seeded(5);
    // few ranks and suits, so that sets compete for cards
    const pool = allCards(2).filter(id => isJoker(id) || (id % 54 % 13 < 6 && id % 54 < 39) || id % 54 % 13 > 10);
    let free = 0;
    for (let i = 0; i < 300; i++) {
      const jokers = shuffle(pool.filter(isJoker), random).slice(0, i % 4);
      const cards = [...jokers, ...shuffle(pool.filter(id => !isJoker(id)), random).slice(0, 9 - jokers.length)];
      const points = checkSplit(cards);
      expect(points).toBe(best(cards));
      if (points < sumPoints(cards)) free++;
    }
    expect(free).toBeGreaterThan(100);
  });

  it('are found quickly in a very big hand', () => {
    const random = seeded(3);
    const start = performance.now();
    for (let i = 0; i < 10; i++) checkSplit(shuffle(allCards(4), random).slice(0, 40));
    checkSplit([0, 1, 2, 3].flatMap(deck => cs('AH 2H 3H 4H AS 2S 3S 4S * **', deck)));
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
