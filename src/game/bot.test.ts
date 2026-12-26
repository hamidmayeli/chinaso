import { describe, expect, it } from 'vitest';
import { c, cs } from '../test/cards';
import { setsFrom } from './bot';
import { isJoker } from './cards';
import { readings } from './sets';

const kinds = (sets: number[][] | null) => sets?.map(set => readings(set)[0]?.kind);

describe('the sets a bot lays down', () => {
  it('may be two of the same rank', () => {
    const sevens = [...cs('7S 7H 7C'), c('7S', 1), c('7H', 1), c('7D', 1)];
    const sets = setsFrom([...sevens, ...cs('KS 2H')], { trios: 2, straights: 0 });
    expect(kinds(sets)).toEqual(['trio', 'trio']);
    expect(sets!.flat().sort()).toEqual([...sevens].sort());
  });

  it('take one joker each', () => {
    const cards = [...cs('5S 5H 8D 9D * KC'), c('*', 1)];
    const sets = setsFrom(cards, { trios: 1, straights: 1 });
    expect(kinds(sets)!.sort()).toEqual(['straight', 'trio']);
    expect(sets!.map(set => set.filter(isJoker).length)).toEqual([1, 1]);
    expect(setsFrom(cs('5S 5H 8D 9D * KC'), { trios: 1, straights: 1 })).toBeNull();
  });

  it('get everything else that fits', () => {
    expect(setsFrom(cs('4S 4H 4C 4D 2H'), { trios: 1, straights: 0 })!.map(set => set.length)).toEqual([4]);
  });
});
