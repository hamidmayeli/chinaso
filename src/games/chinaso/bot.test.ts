import { describe, expect, it } from 'vitest';
import { c, cs, seeded } from '../../test/cards';
import { newGame, now } from '../../test/games';
import { chinasoBot, setsFrom } from './bot';
import { isJoker } from '../cards';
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

describe('the discard of a bot', () => {
  it('leaves sets alone that would be free at the end, even if this hand does not require them', () => {
    const game = newGame(3);
    const { seat } = game.hand.turn;
    game.hand = { ...game.hand, number: 2, offer: null, turn: { ...game.hand.turn, drawn: { card: c('9C'), from: 'deck' } } };
    game.hand.hands[seat] = cs('2S 3S 4S 6H 7H KC KH KD 9C');
    expect(chinasoBot(game, seat, seeded(1))).toEqual({ type: 'discard', ...now(game), card: c('9C') });
  });
});
