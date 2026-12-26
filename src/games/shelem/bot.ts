import { SUITS, type CardId, type Suit } from '../../game/cards';
import { bestOnAverage, quickRandom, shareOut, type Bot } from '../bot';
import type { Seat } from '../rules';
import { nextSeat, sideOf, sidesOf } from '../table';
import { mayHave, playOut, type Imagined, type TrickRules } from '../trickBot';
import { bestTrump, strengthOf, suitOf, trickDeck } from '../tricks';
import { groundOf, ownerOf, placesOf, pointsIn, pointsOf, shelem, type Place, type ShelemAction, type ShelemGame } from './engine';

const PLAYOUTS = 1_000;
const AUCTION_DEALS = 40;
const STEP = 5;
/** It bids what it would take in this part of the deals. The others also defend better than in its head. */
const SURE = 0.65;
const SHELEM_SURE = 0.95;
/** Partners don't outbid each other for nothing. */
const OVER_PARTNER = 20;

type Deal = Imagined & { aside: CardId[] };
const worthOf = (cards: CardId[]) => cards.reduce((sum, card) => sum + pointsOf(card), 0);

/** Ways to put cards aside: always the trumps and aces last. */
function burials(cards: CardId[], trump: Suit, size: number): CardId[][] {
  const length = (card: CardId) => cards.filter(other => suitOf(other) === suitOf(card)).length;
  const last = (card: CardId) => (suitOf(card) === trump ? 1000 : strengthOf(card) === 14 ? 500 : 0) + strengthOf(card) / 100;
  const ways: ((card: CardId) => number)[] = [
    card => strengthOf(card), // the weakest
    card => -pointsOf(card) * 4 + strengthOf(card), // points that could be lost
    card => length(card) * 20 + strengthOf(card), // a whole suit, to trump it later
    card => length(card) * 5 - pointsOf(card) * 2 + (strengthOf(card) === 13 ? 25 : 0),
  ];
  const found = ways.map(way => [...cards].sort((a, b) => last(a) + way(a) - last(b) - way(b)).slice(0, size));
  return found.filter((some, i) => !found.slice(0, i).some(other => other.every(card => some.includes(card))));
}

export const shelemBot: Bot<ShelemGame, ShelemAction> = (game, you, random) => {
  const view = shelem.viewFor(game, you, 0);
  const { hand, turn, cards } = view;
  if (view.phase === 'scores') return view.players.find(player => player.id === you)!.ready ? null : { type: 'ready', hand: hand.number };
  if (view.phase !== 'playing' || turn.seat !== you || view.winner !== null) return null;
  const at = { turn: turn.id };
  const { seats } = game;
  const quick = quickRandom(random);
  const isTwo = seats.length === 2;
  const isPlaying = hand.stage === 'play';
  const all = pointsIn(seats);
  const places = placesOf(seats);
  const sides = Object.fromEntries(places.map(place => [place, sideOf(game, ownerOf(place))]));
  const mine = sides[you];
  const asideTricks = seats.length === 3 ? 2 : 1;

  // everything that lies hidden somewhere, seen from here
  const own = isPlaying && hand.bidder === you ? game.hand.aside : [];
  const tops = view.grounds.flatMap(ground => ground.piles.flatMap(pile => (pile.top === null ? [] : [pile.top])));
  const { hands, piles, aside } = game.hand;
  const hidden = new Set([...Object.values(hands).flat(), ...Object.values(piles).flat(2), ...aside]);
  const unknown = trickDeck(seats.length).filter(card => hidden.has(card) && !cards.includes(card) && !own.includes(card) && !tops.includes(card));
  const others = seats.filter(seat => seat !== you);
  const below = view.grounds.flatMap(({ seat, piles: list }) => list.map(({ top, count }) => ({ seat, top, size: count - (top === null ? 0 : 1) })));
  const sizeAt = (place: Place) => view.places.find(({ id }) => id === place)!.cards;

  /** What isn't shared out lies in the middle, or was put aside. */
  const imagine = (): Deal => {
    const { shares, rest } = shareOut(unknown, [
      ...others.map(seat => ({ size: sizeAt(seat), canHave: mayHave(game.hand.voids ?? {}, seat) })), ...below.map(({ size }) => ({ size })),
    ], quick);
    const imagined: Record<Seat, CardId[][]> = {};
    below.forEach(({ seat, top }, i) => { (imagined[groundOf(seat)] ??= []).push([...shares[others.length + i], ...(top === null ? [] : [top])]); });
    return {
      hands: Object.fromEntries([[you, cards], ...others.map((seat, i): [Seat, CardId[]] => [seat, shares[i]])]),
      piles: isTwo ? imagined : undefined, trick: view.trick, turn: turn.place, aside: own.length > 0 ? own : rest,
    };
  };
  const nexts = Object.fromEntries(seats.map(seat => [seat, nextSeat(game, seat)]));
  const worth = Array.from({ length: 52 }, (_, card) => pointsOf(card));
  const rulesWith = (trump: Suit): TrickRules => ({
    trump, size: places.length, sideOf: place => sides[place], worth: card => worth[card], leads: ownerOf,
    next: (trick, place) => {
      if (!isTwo) return nexts[place];
      const leader = trick[0].seat;
      const other = nexts[leader];
      return [leader, other, groundOf(leader), groundOf(other)][trick.length];
    },
  });
  /** The points each side takes, with those put aside for the bidder's. */
  const finish = (deal: Deal, trump: Suit, first: CardId | null, bidder: number) => {
    const taken = isPlaying ? [...game.hand.taken] : sidesOf(game).map(() => 0);
    const tricks = isPlaying ? view.sides.map(side => side.tricks) : sidesOf(game).map(() => 0);
    playOut(deal, rulesWith(trump), first, (by, trick) => {
      tricks[by]++;
      taken[by] += STEP + worthOf(trick.map(play => play.card));
      return isPlaying && hand.bid === 'shelem' && by !== bidder;
    });
    taken[bidder] += asideTricks * STEP + worthOf(deal.aside);
    return { taken, tookAll: tricks.every((n, i) => i === bidder || n === 0) };
  };
  /** How much better than the others my side does, in points of the game. */
  const rate = ({ taken, tookAll }: ReturnType<typeof finish>, bidder: number) => {
    const bid = hand.bid!;
    const got = taken.map((n, i) => {
      if (bid === 'shelem') return (tookAll ? 2 : -1) * (i === bidder ? all : -all);
      if (i === bidder) return tookAll || n >= bid ? bid : (all - n) * 2 > all ? -2 * bid : -bid;
      return tookAll ? -all : n;
    });
    const rest = got.filter((_, i) => i !== mine);
    return got[mine] - rest.reduce((sum, n) => sum + n, 0) / rest.length + taken[mine] / 10;
  };

  if (hand.stage === 'bid') {
    const results = Array.from({ length: AUCTION_DEALS }, () => {
      const deal = imagine();
      const held = [...cards, ...deal.aside];
      const trump = bestTrump(held);
      const [, put] = burials(held, trump, view.toBury);
      const aside = put ?? burials(held, trump, view.toBury)[0];
      return finish({ ...deal, hands: { ...deal.hands, [you]: held.filter(card => !aside.includes(card)) }, aside, mustTrump: isTwo }, trump, null, mine);
    });
    if (results.filter(result => result.tookAll).length >= SHELEM_SURE * AUCTION_DEALS) return { type: 'bid', ...at, bid: 'shelem' };
    const sorted = results.map(({ taken }) => taken[mine]).sort((a, b) => b - a);
    const isPartner = hand.bidder !== null && sides[hand.bidder] === mine;
    const most = sorted[Math.floor(AUCTION_DEALS * SURE)] - (isPartner ? OVER_PARTNER : 0) + Math.min(view.redeals, 3) * STEP;
    return { type: 'bid', ...at, bid: view.lowest !== null && view.lowest <= most ? view.lowest : 'pass' };
  }

  if (hand.stage === 'bury') {
    const strongest = [bestTrump(cards)];
    strongest.push(bestTrump(cards.filter(card => suitOf(card) !== strongest[0])));
    const moves = SUITS.filter(suit => strongest.includes(suit)).flatMap(suit => burials(cards, suit, view.toBury).map(put => ({ suit, put })));
    const { suit, put } = bestOnAverage(moves, PLAYOUTS, imagine, (move, deal) => rate(finish({
      ...deal, hands: { ...deal.hands, [you]: cards.filter(card => !move.put.includes(card)) }, aside: move.put, mustTrump: isTwo,
    }, move.suit, null, mine), mine));
    return { type: 'bury', ...at, suit, cards: put };
  }

  const bidder = sides[hand.bidder!];
  const cost = (card: CardId) => strengthOf(card) + pointsOf(card) + (suitOf(card) === hand.trump ? 20 : 0);
  const moves = [...view.legal].sort((a, b) => cost(a) - cost(b));
  return { type: 'card', ...at, card: bestOnAverage(moves, PLAYOUTS, imagine, (card, deal) => rate(finish(deal, hand.trump!, card, bidder), bidder)) };
};
