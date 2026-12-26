import { SUITS, type CardId } from '../../game/cards';
import { bestOnAverage, quickRandom, shareOut, type Bot } from '../bot';
import type { Seat } from '../rules';
import { nextSeat, sideOf, sidesOf } from '../table';
import { mayHave, playOut, type Imagined, type TrickRules } from '../trickBot';
import { bestTrump, strengthOf, suitOf, trickDeck } from '../tricks';
import { hokm, winningSide, type HokmAction, type HokmGame } from './engine';

const PLAYOUTS = 2_000;
/** With two players: from a jack on, or a trump, it is better than an unknown card. */
const WORTH_KEEPING = 11;

export const hokmBot: Bot<HokmGame, HokmAction> = (game, you, random) => {
  const view = hokm.viewFor(game, you, 0);
  const { hand, turn, cards } = view;
  if (view.phase === 'scores') return view.players.find(player => player.id === you)!.ready ? null : { type: 'ready', hand: hand.number };
  if (view.phase !== 'playing' || turn.seat !== you || view.winner !== null) return null;
  const at = { turn: turn.id };
  const value = (card: CardId) => strengthOf(card) + (suitOf(card) === hand.trump ? 20 : 0);
  if (hand.stage === 'throw') return { type: 'throw', ...at, cards: [...cards].sort((a, b) => value(a) - value(b)).slice(0, view.toThrow) };

  const quick = quickRandom(random);
  // everything that nobody has played yet, and that isn't mine
  const { hands, stock, thrown, thrownBy } = game.hand;
  const mine = [...cards, ...(thrownBy?.[you] ?? [])];
  const hidden = new Set([...Object.values(hands).flat(), ...stock, ...thrown]);
  const unknown = trickDeck(game.seats.length).filter(card => hidden.has(card) && !mine.includes(card));
  if (hand.stage === 'pick') return { type: 'pick', ...at, keep: value(view.offered!) >= WORTH_KEEPING };

  const perHand = game.seats.length === 3 ? 17 : 13;
  const isNaming = hand.stage === 'trump';
  if (isNaming && game.seats.length === 2) return { type: 'trump', ...at, suit: bestTrump(cards) };
  const others = view.players.filter(player => player.id !== you);
  const imagine = (): Imagined => {
    const { shares } = shareOut(unknown, [
      ...others.map(({ id, cards: size }) => ({ size: isNaming ? perHand : size, canHave: mayHave(game.hand.voids ?? {}, id) })),
      ...(isNaming ? [{ size: perHand - cards.length }] : []),
    ], quick);
    return {
      hands: Object.fromEntries([[you, [...cards, ...(isNaming ? shares.at(-1)! : [])]], ...others.map(({ id }, i): [Seat, CardId[]] => [id, shares[i]])]),
      trick: view.trick, turn: you,
    };
  };
  const side = sideOf(game, you);
  const isHakem = side === sideOf(game, hand.hakem);
  const sides = Object.fromEntries(game.seats.map(seat => [seat, sideOf(game, seat)]));
  const nexts = Object.fromEntries(game.seats.map(seat => [seat, nextSeat(game, seat)]));
  const rate = (deal: Imagined, trump: TrickRules['trump'], first: CardId | null) => {
    const tricks = isNaming ? sidesOf(game).map(() => 0) : view.sides.map(one => one.tricks);
    let winner = -1;
    playOut(deal, {
      trump, size: game.seats.length, next: (_, seat) => nexts[seat], leads: seat => seat, sideOf: seat => sides[seat], worth: () => 0,
    }, first, by => {
      tricks[by]++;
      winner = winningSide(tricks, perHand);
      return winner >= 0;
    });
    const isKot = tricks.every((n, i) => i === winner || n === 0);
    // a point for the hand, more for a kot, and a little for every trick
    const won = winner === side ? 1 + (isKot ? (isHakem ? 1 : 2) : 0) : -1 - (isKot ? (isHakem ? 2 : 1) : 0);
    return won + 0.1 * tricks[side];
  };
  if (isNaming) return { type: 'trump', ...at, suit: bestOnAverage([...SUITS], PLAYOUTS, imagine, (suit, deal) => rate(deal, suit, null)) };
  const moves = [...view.legal].sort((a, b) => value(a) - value(b)); // the cheapest of equals
  return { type: 'card', ...at, card: bestOnAverage(moves, PLAYOUTS * (game.seats.length === 2 ? 2 : 1), imagine, (card, deal) => rate(deal, hand.trump!, card)) };
};
