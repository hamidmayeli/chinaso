import { cardOf, SUITS, type CardId, type Suit } from '../../game/cards';
import { shuffle, type Random } from '../../game/deal';
import { isInteger, type Context, type Rules, type Seat, type SystemAction } from '../rules';
import {
  AUTO_AFTER, changeCopy, check, inOrder, isAuto, isReady, leave, log, newTable, nextSeat, sideOf, sidesOf, type TableEvent, type TableState,
} from '../table';
import { noteVoid, type Voids } from '../trickBot';
import { autoCard, bestPlay, bestTrump, COLLECT_AFTER, legalCards, sortTrickCards, strengthOf, suitOf, trickDeck, type Play } from '../tricks';

export type ShelemOptions = { target: 1165 | 505 };
/** `shelem` is the promise to take every trick. */
export type Bid = number | 'shelem';
export type ShelemStage = 'bid' | 'bury' | 'play';

/**
 * A place at the table: a player's seat. With two players each also has three piles in front of them, which play the part
 * of the partner. Their place is the player's own seat with a plus. So the game is always the one for four, with the same
 * cards and points.
 */
export type Place = string;
export const groundOf = (seat: Seat): Place => `${seat}+`;
export const ownerOf = (place: Place): Seat => place.replace(/\+$/, '');
const isGround = (place: Place) => place !== ownerOf(place);
export const placesOf = (seats: Seat[]): Place[] => (seats.length === 2 ? [...seats, ...seats.map(groundOf)] : seats);

export type ShelemHand = {
  number: number;
  first: Seat; // whoever bids first
  stage: ShelemStage;
  bids: Partial<Record<Seat, Bid | 'pass'>>;
  bidder: Seat | null; // the highest one so far
  trump: Suit | null;
  hands: Record<Seat, CardId[]>;
  /** With two players: everyone's three piles of four. The last card of each is on top, the only one that can be played. */
  piles: Record<Seat, CardId[][]>;
  /** The cards in the middle, and later the ones that the bidder put aside. Only the bidder ever sees them. */
  aside: CardId[];
  middle: CardId[]; // what the bidder just took
  turn: { id: number; seat: Seat; place: Place };
  trick: Play[]; // the seats are places
  winner: Place | null; // of a whole trick, while it still lies on the table
  last: Play[];
  tricks: number[]; // per side
  taken: number[]; // points in those tricks, per side, without the cards put aside
  /** The suits that someone couldn't follow. Everybody saw it, and bots remember. A game saved before there were bots has none. */
  voids?: Voids;
};

export type ShelemOutcome = 'made' | 'allTricks' | 'failed' | 'failedDouble' | 'shelem' | 'shelemFailed';
export type ShelemResult = {
  hand: number; bidder: Seat; bid: Bid; trump: Suit; side: number; outcome: ShelemOutcome;
  taken: number[]; // per side, the bidder's with the cards put aside
  points: number[]; // what each side gets
};

export type ShelemGame = TableState & {
  options: ShelemOptions;
  hand: ShelemHand;
  redeals: number; // times in a row that everybody passed
  results: ShelemResult[];
};

export type ShelemAction =
  | { type: 'bid'; turn: number; bid: Bid | 'pass' }
  | { type: 'bury'; turn: number; suit: Suit; cards: CardId[] }
  | { type: 'card'; turn: number; card: CardId }
  | { type: 'ready'; hand: number };

export type ShelemView = {
  phase: ShelemGame['phase'];
  hand: { number: number; stage: ShelemStage; bidder: Seat | null; bid: Bid | null; trump: Suit | null };
  players: { id: Seat; side: number; gone: boolean; auto: boolean; ready: boolean; bid: Bid | 'pass' | null }[];
  places: { id: Place; cards: number }[];
  /** With two players: what lies in front of each. The top cards are null until they are turned up, or when a pile is empty. */
  grounds: { seat: Seat; piles: { top: CardId | null; count: number }[] }[];
  sides: { seats: Seat[]; points: number; tricks: number; taken: number }[];
  cards: CardId[]; // your own, for the bidder with the ones from the middle until some are put aside
  /** The ones among your cards that were in the middle, until some are put aside. */
  middle: CardId[];
  legal: CardId[]; // what you may play now, from the hand or the piles, whichever has the turn
  /** The lowest you may bid now, or null when only a shelem is higher or it isn't your turn. */
  lowest: number | null;
  highest: number; // possible points in a hand, and so the highest bid
  toBury: number;
  trick: Play[];
  winner: Place | null;
  last: Play[];
  turn: ShelemHand['turn'];
  redeals: number;
  results: ShelemResult[];
  winners: Seat[];
  target: number;
  events: TableEvent[];
};

const STEP = 5;
const TRICK = 5;
const PILES = 3;
/** Per number of places: the cards in the middle, how many tricks those count for, and the lowest bid. */
const sizes = { 3: { aside: 6, asideTricks: 2, lowest: 110 }, 4: { aside: 4, asideTricks: 1, lowest: 100 } } as const;
const sizeOf = (seats: Seat[]) => sizes[seats.length === 3 ? 3 : 4];
const tricksIn = (seats: Seat[]) => (seats.length === 3 ? 15 : 12);
/** All points of a hand: 165, or 185 with three players. */
export const pointsIn = (seats: Seat[]) => 100 + (tricksIn(seats) + sizeOf(seats).asideTricks) * TRICK;

export function pointsOf(id: CardId) {
  const card = cardOf(id);
  if (card.joker) return 0;
  return card.rank === 1 || card.rank === 10 ? 10 : card.rank === 5 ? 5 : 0;
}
const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);
const board = ({ seats }: Pick<TableState, 'seats'>) => ({ seats: placesOf(seats) });
const highBid = ({ bidder, bids }: ShelemHand): Bid | null => (bidder === null ? null : bids[bidder] as Bid);

function start(seats: Seat[], options: ShelemOptions, { random }: { random: Random }): ShelemGame {
  const game = { ...newTable(seats), options, redeals: 0, results: [] } as unknown as ShelemGame;
  deal(game, seats[random(seats.length)], random);
  return game;
}

function deal(game: ShelemGame, first: Seat, random: Random) {
  const pile = shuffle(trickDeck(game.seats.length), random);
  const aside = pile.splice(-sizeOf(game.seats).aside);
  const each = tricksIn(game.seats);
  game.phase = 'playing';
  game.ready = [];
  game.hand = {
    number: game.results.length + 1, first, stage: 'bid', bids: {}, bidder: null, trump: null,
    hands: Object.fromEntries(game.seats.map(seat => [seat, pile.splice(-each)])), aside, middle: [],
    piles: game.seats.length === 2 ? Object.fromEntries(game.seats.map(seat => [seat, Array.from({ length: PILES }, () => pile.splice(-each / PILES))])) : {},
    turn: { id: 0, seat: first, place: first }, trick: [], winner: null, last: [],
    tricks: sidesOf(game).map(() => 0), taken: sidesOf(game).map(() => 0),
  };
  giveTurn(game, first);
}

const giveTurn = (game: ShelemGame, place: Place) => { game.hand.turn = { id: ++game.counter, seat: ownerOf(place), place }; };

const lowestBid = (game: ShelemGame): number | null => {
  const high = highBid(game.hand);
  const lowest = high === null ? sizeOf(game.seats).lowest : high === 'shelem' ? Infinity : high + STEP;
  return lowest <= pointsIn(game.seats) ? lowest : null;
};

function makeBid(game: ShelemGame, bid: Bid | 'pass', random: Random) {
  const { hand } = game;
  const { seat } = hand.turn;
  if (typeof bid === 'number') {
    const lowest = lowestBid(game);
    check(lowest !== null && bid >= lowest && bid <= pointsIn(game.seats) && bid % STEP === 0, 'badChoice');
  }
  hand.bids[seat] = bid;
  if (bid !== 'pass') hand.bidder = seat;
  const open = inOrder(game, seat).slice(1).filter(other => other !== hand.bidder && hand.bids[other] !== 'pass');
  if (bid === 'shelem' || (hand.bidder !== null && open.length === 0)) {
    hand.stage = 'bury';
    game.redeals = 0;
    hand.middle = hand.aside.splice(0);
    hand.hands[hand.bidder!].push(...hand.middle);
    return giveTurn(game, hand.bidder!);
  }
  if (open.length > 0) {
    // the highest bidder waits until someone goes over it
    return giveTurn(game, inOrder(game, seat).slice(1).find(other => open.includes(other))!);
  }
  game.redeals++;
  deal(game, nextSeat(game, hand.first), random);
}

function bury(game: ShelemGame, suit: Suit, cards: CardId[]) {
  const { hand } = game;
  const { seat } = hand.turn;
  check(cards.length === sizeOf(game.seats).aside && new Set(cards).size === cards.length, 'badChoice');
  check(cards.every(card => hand.hands[seat].includes(card)), 'notYourCard');
  hand.hands[seat] = hand.hands[seat].filter(card => !cards.includes(card));
  hand.aside = cards;
  hand.trump = suit;
  hand.stage = 'play';
  giveTurn(game, seat);
}

/** The cards that a place can choose from: a hand, or the top of each pile. */
const cardsAt = ({ hands, piles }: ShelemHand, place: Place): CardId[] =>
  (isGround(place) ? piles[ownerOf(place)].flatMap(pile => pile.slice(-1)) : hands[place]);

function legalNow({ seats, hand }: ShelemGame): CardId[] {
  const cards = cardsAt(hand, hand.turn.place);
  // two players start with a trump, if the bidder has one
  const trumps = seats.length === 2 && isFirstTrick(hand) && hand.trick.length === 0 ? cards.filter(card => suitOf(card) === hand.trump) : [];
  return trumps.length > 0 ? trumps : legalCards(cards, hand.trick);
}
const isFirstTrick = ({ tricks, winner }: ShelemHand) => sum(tricks) - (winner === null ? 0 : 1) === 0;

/** With two players from the leader's hand to the other hand, then to the leader's piles and the other piles. */
function nextPlace({ seats, hand: { trick, turn } }: ShelemGame): Place {
  if (seats.length !== 2) return nextSeat({ seats }, turn.place);
  const leader = trick[0].seat;
  return [leader, nextSeat({ seats }, leader), groundOf(leader), groundOf(nextSeat({ seats }, leader))][trick.length];
}

function playCard(game: ShelemGame, card: CardId) {
  const { hand } = game;
  const { place, seat } = hand.turn;
  check(cardsAt(hand, place).includes(card), 'notYourCard');
  check(legalNow(game).includes(card), hand.trick.length === 0 ? 'trumpFirst' : 'followSuit');
  const without = (cards: CardId[]) => cards.filter(other => other !== card);
  if (isGround(place)) hand.piles[seat] = hand.piles[seat].map(without);
  else hand.hands[seat] = without(hand.hands[seat]);
  // the piles are open, so there is nothing to remember about them
  if (!isGround(place)) noteVoid(hand.voids ??= {}, hand.trick, { seat, card });
  hand.trick.push({ seat: place, card });
  if (hand.trick.length < placesOf(game.seats).length) return giveTurn(game, nextPlace(game));
  hand.winner = bestPlay(hand.trick, hand.trump).seat;
  const side = sideOf(board(game), hand.winner);
  hand.tricks[side]++;
  hand.taken[side] += TRICK + sum(hand.trick.map(play => pointsOf(play.card)));
}

const asidePoints = ({ seats, hand }: ShelemGame) => sizeOf(seats).asideTricks * TRICK + sum(hand.aside.map(pointsOf));

function collect(game: ShelemGame) {
  const { hand } = game;
  const winner = hand.winner!;
  hand.last = hand.trick;
  hand.trick = [];
  hand.winner = null;
  const side = sideOf(game, hand.bidder!);
  // a shelem is lost with the first trick for someone else
  const isLost = highBid(hand) === 'shelem' && hand.tricks.some((n, i) => i !== side && n > 0);
  // the piles never lead
  if (!isLost && hand.hands[ownerOf(winner)].length > 0) return giveTurn(game, ownerOf(winner));
  game.results.push(settle(game, side));
  const points = totals(game);
  const best = Math.max(...points);
  const isEnd = points.some(n => Math.abs(n) >= game.options.target) && points.filter(n => n === best).length === 1;
  game.phase = isEnd ? 'over' : 'scores';
}

function settle(game: ShelemGame, side: number): ShelemResult {
  const { hand } = game;
  const all = pointsIn(game.seats);
  const bid = highBid(hand)!;
  const taken = hand.taken.map((n, i) => (i === side ? n + asidePoints(game) : n));
  const tookAll = hand.tricks.every((n, i) => i === side || n === 0);
  const result = (outcome: ShelemOutcome, own: number, others: (i: number) => number): ShelemResult => ({
    hand: hand.number, bidder: hand.bidder!, bid, trump: hand.trump!, side, outcome, taken,
    points: taken.map((_, i) => (i === side ? own : others(i))),
  });
  if (bid === 'shelem') return tookAll ? result('shelem', 2 * all, () => -2 * all) : result('shelemFailed', -all, () => all);
  if (tookAll) return result('allTricks', bid, () => -all);
  if (taken[side] >= bid) return result('made', bid, i => taken[i]);
  const isDouble = (all - taken[side]) * 2 > all;
  return result(isDouble ? 'failedDouble' : 'failed', isDouble ? -2 * bid : -bid, i => taken[i]);
}

export const totals = ({ results, seats }: Pick<ShelemGame, 'results' | 'seats'>) =>
  sidesOf({ seats }).map((_, side) => sum(results.map(result => result.points[side])));

const nextHand = (game: ShelemGame, random: Random) => deal(game, nextSeat(game, game.hand.first), random);

/** Plays for someone who isn't there. It never bids. */
function autoMove(game: ShelemGame, random: Random) {
  const { hand } = game;
  const { seat, place } = hand.turn;
  const cards = cardsAt(hand, place);
  if (hand.stage === 'bid') return makeBid(game, 'pass', random);
  if (hand.stage === 'bury') {
    const trump = bestTrump(cards);
    const value = (card: CardId) => strengthOf(card) + (suitOf(card) === trump ? 20 : 0);
    return bury(game, trump, [...cards].sort((a, b) => value(a) - value(b)).slice(0, sizeOf(game.seats).aside));
  }
  const table = board(game);
  playCard(game, autoCard(legalNow(game), hand.trick, hand.trump, other => sideOf(table, other) === sideOf(game, seat)));
}

/** Sets when the game goes on by itself, after every change. */
function wind(game: ShelemGame, now: number) {
  const { hand } = game;
  game.due = game.phase !== 'playing' ? null
    : hand.winner !== null ? now + COLLECT_AFTER
      : isAuto(game, hand.turn.seat) ? now + AUTO_AFTER : null;
  return true;
}

function runSystem(game: ShelemGame, action: SystemAction, context: Context): boolean {
  const { hand } = game;
  switch (action.type) {
    case 'tick':
      if (game.phase === 'scores') {
        if (!isReady(game, context)) return false;
        nextHand(game, context.random);
      } else {
        if (game.due === null || context.now < game.due) return false;
        if (hand.winner !== null) collect(game);
        else autoMove(game, context.random);
      }
      return wind(game, context.now);
    case 'restartClock':
      return game.due !== null && wind(game, context.now);
    case 'skip':
      if (game.phase !== 'playing' || hand.winner !== null || hand.turn.id !== action.turn) return false;
      game.missed[hand.turn.seat] = (game.missed[hand.turn.seat] ?? 0) + 1;
      log(game, 'skipped', hand.turn.seat);
      autoMove(game, context.random);
      return wind(game, context.now);
    case 'back':
      return action.seat in game.missed && delete game.missed[action.seat] && wind(game, context.now);
    case 'remove':
      if (!leave(game, action.seat)) return false;
      if (game.phase === 'scores' && isReady(game, context)) nextHand(game, context.random);
      // a trick on the table keeps its time
      return game.due !== null || wind(game, context.now);
    case 'nextHand':
      if (game.phase !== 'scores') return false;
      nextHand(game, context.random);
      return wind(game, context.now);
  }
}

function runPlayer(game: ShelemGame, seat: Seat, action: ShelemAction, context: Context): boolean {
  const { hand } = game;
  if (action.type === 'ready') {
    check(game.phase === 'scores' && action.hand === hand.number, 'stale');
    if (game.ready.includes(seat)) return false;
    game.ready.push(seat);
    if (isReady(game, context)) nextHand(game, context.random);
    return wind(game, context.now);
  }
  check(game.phase === 'playing' && hand.winner === null, 'stale');
  check(hand.turn.seat === seat, 'notYourTurn');
  check(hand.turn.id === action.turn && action.type === (hand.stage === 'play' ? 'card' : hand.stage), 'stale');
  if (action.type === 'bid') makeBid(game, action.bid, context.random);
  else if (action.type === 'bury') bury(game, action.suit, action.cards);
  else playCard(game, action.card);
  delete game.missed[seat];
  return wind(game, context.now);
}

function viewFor(game: ShelemGame, you: Seat): ShelemView {
  const { hand, phase, seats } = game;
  const points = totals(game);
  const isTurn = phase === 'playing' && hand.winner === null && hand.turn.seat === you;
  const isBidder = hand.bidder === you;
  // both hands play before anyone sees the piles
  const isTurnedUp = !isFirstTrick(hand) || hand.trick.length >= 2;
  return {
    phase,
    hand: { number: hand.number, stage: hand.stage, bidder: hand.bidder, bid: highBid(hand), trump: hand.trump },
    players: seats.map(id => ({
      id, side: sideOf(game, id), gone: game.gone.includes(id), auto: isAuto(game, id), ready: game.ready.includes(id), bid: hand.bids[id] ?? null,
    })),
    places: placesOf(seats).map(id => ({ id, cards: isGround(id) ? hand.piles[ownerOf(id)].flat().length : hand.hands[id].length })),
    grounds: Object.entries(hand.piles).map(([seat, piles]) => ({
      seat, piles: piles.map(pile => ({ top: isTurnedUp ? pile.at(-1) ?? null : null, count: pile.length })),
    })),
    sides: sidesOf(game).map((side, i) => ({
      seats: side, points: points[i], tricks: hand.tricks[i],
      // what lies aside is the bidder's secret, also from their partner
      taken: hand.taken[i] + (isBidder && hand.stage === 'play' && side.includes(you) ? asidePoints(game) : 0),
    })),
    cards: sortTrickCards(hand.hands[you], hand.trump),
    middle: isBidder && hand.stage === 'bury' ? hand.middle : [],
    legal: isTurn && hand.stage === 'play' ? legalNow(game) : [],
    lowest: isTurn && hand.stage === 'bid' ? lowestBid(game) : null,
    highest: pointsIn(seats),
    toBury: sizeOf(seats).aside,
    trick: hand.trick, winner: hand.winner, last: hand.last, turn: hand.turn, redeals: game.redeals,
    results: game.results,
    winners: phase === 'over' ? sidesOf(game).filter((_, i) => points[i] === Math.max(...points)).flat() : [],
    target: game.options.target,
    events: game.events,
  };
}

function parse({ type, turn, bid, suit, cards, card, hand }: Record<string, unknown>): ShelemAction | null {
  if (type === 'ready') return isInteger(hand) ? { type, hand } : null;
  if (!isInteger(turn)) return null;
  switch (type) {
    case 'bid': return isInteger(bid) || bid === 'shelem' || bid === 'pass' ? { type, turn, bid } : null;
    case 'bury': {
      const known = SUITS.find(other => other === suit);
      return known && Array.isArray(cards) && cards.length <= 6 && cards.every(isInteger) ? { type, turn, suit: known, cards: [...cards] } : null;
    }
    case 'card': return isInteger(card) ? { type, turn, card } : null;
    default: return null;
  }
}

function apply(game: ShelemGame, action: SystemAction, context: Context): ShelemGame;
function apply(game: ShelemGame, action: ShelemAction, context: Context, seat: Seat): ShelemGame | string;
function apply(game: ShelemGame, action: ShelemAction | SystemAction, context: Context, seat?: Seat): ShelemGame | string {
  return changeCopy(game, draft => (seat === undefined
    ? runSystem(draft, action as SystemAction, context) : runPlayer(draft, seat, action as ShelemAction, context)));
}

export const shelem: Rules<ShelemGame, ShelemOptions, ShelemAction, ShelemView> = {
  players: { min: 2, max: 4 },
  defaultOptions: { target: 1165 },
  start, apply, viewFor, parse,
  turn: ({ phase, hand, ...table }) =>
    (phase !== 'playing' || hand.winner !== null || isAuto({ phase, ...table } as TableState, hand.turn.seat) ? null : hand.turn),
  deadline: ({ due }) => due,
};
