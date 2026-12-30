import { cardNamed as c, cardsNamed as cs, type Suit } from '../games/cards';
import { shuffle } from '../games/deal';
import { hokm, type HokmGame, type HokmStage } from '../games/hokm/engine';
import { secureRandom } from '../multiplayer/random';
import { ME, pick, type Round } from './round';

/** Clockwise, so the game goes from me to Reza, Mina and Ali. Mina is my partner. */
const SEATS = [ME, 'ali', 'mina', 'reza'];

const DECK = Array.from({ length: 52 }, (_, id) => id);

type Setup = { hand: string; trump?: Suit; stage?: HokmStage; trick?: [seat: string, card: string][]; ali?: string; mina?: string; reza?: string; stock?: string; players?: 2 | 4 };

function setUp({ hand, trump, stage = 'play', trick = [], ali = '8D 9D', mina = '8S 9S', reza = '6D 7D', stock = '', players = 4 }: Setup): () => HokmGame {
  return () => {
    const seats = players === 2 ? [ME, 'ali'] : SEATS;
    const game = hokm.start(seats, { target: 7 }, { random: secureRandom, now: 0 });
    game.cut = [];
    // the others play by themselves
    game.missed = Object.fromEntries(seats.slice(1).map(seat => [seat, 1]));
    const hands = Object.fromEntries(Object.entries({ [ME]: hand, ali, mina, reza }).filter(([seat]) => seats.includes(seat)).map(([seat, cards]) => [seat, cs(cards)]));
    const known = [...Object.values(hands).flat(), ...cs(stock)];
    const rest = shuffle(DECK.filter(card => !known.includes(card)), secureRandom);
    game.hand = {
      ...game.hand, hakem: ME, trump: trump ?? null, stage, hands, turn: { id: ++game.counter, seat: ME },
      stock: stage === 'trump' ? rest : stage === 'pick' ? [...rest.slice(0, 20), ...cs(stock).reverse()] : [],
      trick: trick.map(([seat, card]) => ({ seat, card: c(card) })),
    };
    return game;
  };
}

/** Play this one card, and see who takes the trick. */
const playOne = (setup: Setup, card: string): Round<'hokm'> => ({
  start: setUp(setup),
  hint: ({ game, picked }) => (!game.hand.hands[ME].includes(c(card)) ? (game.hand.trick.length > 0 ? { say: 'watch', tap: [] } : null)
    : pick(picked, [c(card)], 'card') ?? { say: 'play', tap: ['button:play'] }),
  allow: action => action.type === 'card' && action.card === c(card),
});

const pickOne = (offered: string, keep: boolean): Round<'hokm'> => ({
  start: setUp({ players: 2, stage: 'pick', trump: 'clubs', hand: 'KC 9C AH', ali: '3D 4D', stock: `${offered} 7H` }),
  hint: ({ game }) => (game.hand.picked[ME] ? null : { say: keep ? 'keep' : 'no', tap: [keep ? 'button:keep' : 'button:no'] }),
  allow: action => action.type === 'pick' && action.keep === keep,
});

export const hokmLessons = {
  hokmTrumps: [{
    start: setUp({ hand: 'AS KS 9S QD 4C', ali: '2H 7H JH 5D 9C', mina: '8S QH 3D 6C KC', reza: '4S JS 10H AD 7C', stage: 'trump' }),
    hint: ({ game }) => (game.hand.trump ? null : { say: 'name', tap: ['suit:spades'] }),
    allow: action => action.type === 'trump' && action.suit === 'spades',
  }],
  hokmFollow: [playOne({ trump: 'clubs', trick: [['reza', '10H'], ['mina', '3H'], ['ali', 'KH']], hand: 'AH 6H AS 2C' }, 'AH')],
  hokmCut: [playOne({ trump: 'clubs', trick: [['reza', 'KD'], ['mina', '4D'], ['ali', 'AD']], hand: '5C KS 10S' }, '5C')],
  hokmPartner: [playOne({ trump: 'clubs', trick: [['reza', '9S'], ['mina', 'AS'], ['ali', '3S']], mina: '8H 9H', hand: 'KS 4S 8C' }, '4S')],
  hokmPick: [pickOne('AC', true), pickOne('2D', false)],
} satisfies Record<string, Round<'hokm'>[]>;
