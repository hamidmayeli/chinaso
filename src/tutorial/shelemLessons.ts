import { cardNamed as c, cardsNamed as cs, type CardId } from '../games/cards';
import { shuffle } from '../games/deal';
import { ownerOf, shelem, type ShelemGame, type ShelemHand } from '../games/shelem/engine';
import { secureRandom } from '../multiplayer/random';
import { ME, pick, type Round } from './round';

/** Clockwise, so the game goes from me to Reza, Mina and Ali. Mina is my partner. */
const SEATS = [ME, 'ali', 'mina', 'reza'];
const DECK = Array.from({ length: 52 }, (_, id) => id);

type Setup = Partial<Pick<ShelemHand, 'stage' | 'bids' | 'middle'>> & { players?: 2 | 4; hands: Record<string, string>; tops?: Record<string, string>; trick?: [place: string, card: string][]; place?: string };

/** Whoever isn't given any cards gets `size` of the others. */
function setUp({ players = 4, hands: given, trick = [], stage = 'play', bids = { [ME]: 100 }, middle = [], place = ME, tops = {} }: Setup, size: number): () => ShelemGame {
  return () => {
    const seats = players === 2 ? [ME, 'ali'] : SEATS;
    const game = shelem.start(seats, { target: 1165 }, { random: secureRandom, now: 0 });
    // the others play by themselves
    game.missed = Object.fromEntries(seats.slice(1).map(seat => [seat, 1]));
    const known = [...Object.values(given), ...Object.values(tops), ...trick.map(([, card]) => card)].flatMap(names => cs(names));
    const rest = shuffle(DECK.filter(card => !known.includes(card)), secureRandom);
    const hands = Object.fromEntries(seats.map(id => [id, given[id] ? cs(given[id]) : rest.splice(-size)]));
    // the first trick is over, so the piles are turned up
    const piles = Object.fromEntries(Object.entries(tops).map(([id, cards]) => [id, cs(cards).map(top => [rest.pop()!, top])]));
    game.hand = {
      ...game.hand, stage, bids, middle, hands, piles, tricks: stage === 'play' ? [0, 1] : game.hand.tricks, bidder: Object.keys(bids)[0], trump: stage === 'play' ? 'spades' : null,
      aside: rest.splice(-4), turn: { id: ++game.counter, seat: ownerOf(place), place }, trick: trick.map(([seat, card]) => ({ seat, card: c(card) })),
    };
    return game;
  };
}

/** Play this one card, and see who takes the trick. */
const playOne = (setup: Setup, card: string): Round<'shelem'> => ({
  start: setUp(setup, 2),
  hint: ({ game: { hand }, picked }) => (hand.tricks[0] > 0 && hand.trick.length === 0 ? null
    : hand.trick.some(play => play.card === c(card)) ? { say: 'watch', tap: [] }
      : pick(picked, [c(card)], 'card', setup.tops ? 'top' : 'card') ?? { say: 'play', tap: ['button:play'] }),
  allow: action => action.type === 'card' && action.card === c(card),
});

const ASIDE = cs('10C 5D 3C 4D');
const isAside = (cards: CardId[]) => cards.length === ASIDE.length && ASIDE.every(card => cards.includes(card));

export const shelemLessons = {
  shelemBid: [{
    start: setUp({ stage: 'bid', bids: { ali: 100 }, hands: { [ME]: 'AS KS QS 10S 5S AH KH 10H 8D 5D 3C 2C' } }, 12),
    hint: ({ game }) => (game.hand.bids[ME] ? null : { say: 'bid', tap: ['button:bid'] }),
    allow: action => action.type === 'bid' && action.bid === 105,
  }],
  shelemAside: [{
    start: setUp({ stage: 'bury', bids: { [ME]: 105 }, middle: cs('10C JS 4D 2H'), hands: { [ME]: 'AS KS QS JS 10S 9S 7S AH KH 10H 2H AD 5D 4D 10C 3C' } }, 12),
    hint: ({ game, picked }) => (game.hand.trump ? null : pick(picked, ASIDE, 'cards') ?? { say: 'name', tap: ['suit:spades', 'button:bury'] }),
    allow: action => action.type === 'bury' && action.suit === 'spades' && isAside(action.cards),
  }],
  shelemTake: [playOne({ trick: [['reza', '5H'], ['mina', '3H'], ['ali', '10H']], hands: { [ME]: 'AH 6H 2C' } }, 'AH')],
  shelemGive: [playOne({ trick: [['reza', '9D'], ['mina', 'AD'], ['ali', '3D']], hands: { [ME]: '10D 4D 7C' } }, '10D')],
  shelemTwo: [playOne({ players: 2, place: `${ME}+`, trick: [[ME, '4C'], ['ali', 'KC']], hands: { [ME]: '9H 6S', ali: '8C QD' }, tops: { [ME]: 'AC 7C JH', ali: '3C 5C 2D' } }, 'AC')],
} satisfies Record<string, Round<'shelem'>[]>;
