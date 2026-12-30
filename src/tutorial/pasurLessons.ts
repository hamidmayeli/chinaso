import { cardNamed as c, cardsNamed as cs } from '../games/cards';
import { shuffle } from '../games/deal';
import { pasur, type PasurGame } from '../games/pasur/engine';
import { secureRandom } from '../multiplayer/random';
import { ME, pick, type Round } from './round';

const DECK = Array.from({ length: 52 }, (_, id) => id);

/** Play this one card. `choice` is for tapping what it should take, where there is more than one way. */
function playOne({ table, hand, card, take = '', choice, say = ['card', 'take'] }: { table: string; hand: string; card: string; take?: string; choice?: string; say?: [card: string, button: string] }): Round<'pasur'> {
  const wanted = take ? cs(take) : [];
  return {
    start: () => {
      const game: PasurGame = pasur.start([ME, 'ali'], { target: 62 }, { random: secureRandom, now: 0 });
      const known = [...cs(table), ...cs(hand)];
      const rest = shuffle(DECK.filter(id => !known.includes(id)), secureRandom);
      const hands = { [ME]: cs(hand), ali: rest.splice(-4) };
      game.missed = { ali: 1 }; // plays by themselves
      game.hand = { ...game.hand, first: ME, deal: 2, table: cs(table), hands, stock: rest.splice(-32), turn: { ...game.hand.turn, seat: ME } };
      return game;
    },
    hint: ({ game: { hand }, picked }) => {
      if (hand.taking?.seat === ME) return { say: 'yours', tap: [] };
      if (!hand.hands[ME].includes(c(card))) return null;
      const tapped = picked.slice(1);
      return pick(picked.slice(0, 1), [c(card)], say[0])
        ?? (choice && !tapped.some(id => wanted.includes(id)) ? { say: choice, tap: wanted.map(id => `trick:${id}`) } : { say: say[1], tap: ['button:play'] });
    },
    allow: action => action.type === 'card' && action.card === c(card) && action.take.length === wanted.length && wanted.every(id => action.take.includes(id)),
  };
}

export const pasurLessons = {
  pasurEleven: [
    playOne({ table: '4H KS 8D', hand: '7S 2D QH', card: '7S', take: '4H' }),
    playOne({ table: 'KS 8D 6C', hand: '9D 5C 3H', card: '9D', say: ['down', 'put'] }),
  ],
  pasurChoose: [playOne({ table: '6H 4C 2C QD', hand: '5S 10S KD', card: '5S', take: '4C 2C', choice: 'table' })],
  pasurKing: [playOne({ table: 'KH QS 7D', hand: 'KC 3S 9H', card: 'KC', take: 'KH' })],
  pasurJack: [playOne({ table: '10D AS 7C QH 6S 9C', hand: 'JH 3D 8S', card: 'JH', take: '10D AS 7C 6S 9C' })],
  pasurSur: [playOne({ table: '2H AC', hand: '8D 5H QC', card: '8D', take: '2H AC' })],
} satisfies Record<string, Round<'pasur'>[]>;
