import type { CardId } from '../../game/cards';
import { bestOnAverage, quickRandom, shareOut, type Bot } from '../bot';
import type { Seat } from '../rules';
import { nextSeat, sideOf } from '../table';
import { suitOf } from '../tricks';
import { choices, pasur, rankOf, sursFor, type PasurAction, type PasurGame } from './engine';

const PLAYOUTS = 300;
const SUR = 5;
const DECK = Array.from({ length: 52 }, (_, id) => id);
const [ACE, JACK] = [1, 11];

type Move = { card: CardId; take: CardId[] };

export const pasurBot: Bot<PasurGame, PasurAction> = (game, you, random) => {
  const view = pasur.viewFor(game, you, 0);
  const { hand, turn, cards, table } = view;
  if (view.phase === 'scores') return view.players.find(player => player.id === you)!.ready ? null : { type: 'ready', hand: hand.number };
  if (view.phase !== 'playing' || turn.seat !== you || view.taking) return null;

  const mine = sideOf(game, you);
  const isLast = hand.deal === hand.deals;
  // with seven clubs the race for them is over
  const isDecided = view.sides.some(side => side.clubs >= 7);
  const worth = DECK.map(card => 0.03 + (suitOf(card) === 'clubs' && !isDecided ? 0.9 : 0)
    + (card === 48 ? 3 : card === 27 ? 2 : rankOf(card) === ACE || rankOf(card) === JACK ? 1 : 0));
  const gain = ({ card, take }: Move, open: number) => (take.length === 0 ? 0
    : take.reduce((sum, other) => sum + worth[other], worth[card]) + (take.length === open && !isLast ? SUR * sursFor(card, take) : 0));
  const movesWith = (held: CardId[], open: CardId[]): Move[] => held.flatMap(card => {
    const possible = choices(card, open);
    return possible.length > 0 ? possible.map(take => ({ card, take })) : [{ card, take: [] }];
  });
  /** What looks best at once. Jacks are kept for later, and nothing valuable is put down. */
  const appeal = (move: Move, open: number) => gain(move, open) - (move.take.length === 0 ? worth[move.card] : 0) - (rankOf(move.card) === JACK ? 1.5 : 0);

  // everything that was taken lay open once
  const seen = new Set([...game.hand.won.flat(), ...table, ...cards]);
  const unknown = DECK.filter(card => !seen.has(card));
  const quick = quickRandom(random);
  const others = view.players.filter(player => player.id !== you);
  const sides = Object.fromEntries(game.seats.map(seat => [seat, sideOf(game, seat)]));
  const imagine = (): Record<Seat, CardId[]> => {
    const { shares } = shareOut(unknown, others.map(player => ({ size: player.cards })), quick);
    return { [you]: cards, ...Object.fromEntries(others.map(({ id }, i) => [id, shares[i]])) };
  };
  /** How much more my side gets than the others until the next cards are dealt. */
  const rate = (first: Move, deal: Record<Seat, CardId[]>) => {
    const hands = { ...deal };
    let open = table;
    let seat = you;
    let taker = view.lastTaker;
    let total = 0;
    for (let move = first; ; ) {
      const { card, take } = move;
      total += gain(move, open.length) * (sides[seat] === mine ? 1 : -1);
      hands[seat] = hands[seat].filter(other => other !== card);
      if (take.length > 0) {
        open = open.filter(other => !take.includes(other));
        taker = seat;
      } else open = [...open, card];
      seat = nextSeat(game, seat);
      if (hands[seat].length === 0) break;
      const size = open.length;
      const possible = movesWith(hands[seat], open);
      move = possible[0];
      let top = appeal(move, size);
      for (const other of possible) {
        const now = appeal(other, size);
        if (now > top) [move, top] = [other, now];
      }
    }
    // the rest goes to whoever took last
    if (isLast && taker !== null) total += open.reduce((sum, card) => sum + worth[card], 0) * (sides[taker] === mine ? 1 : -1);
    return total;
  };
  const moves = movesWith(cards, table).sort((a, b) => appeal(b, table.length) - appeal(a, table.length));
  const { card, take } = bestOnAverage(moves, PLAYOUTS, imagine, rate);
  return { type: 'card', turn: turn.id, card, take };
};
