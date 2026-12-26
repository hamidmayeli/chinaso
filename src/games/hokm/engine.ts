import { SUITS, type CardId, type Suit } from '../../game/cards';
import { shuffle, type Random } from '../../game/deal';
import { isInteger, type Context, type Rules, type Seat, type SystemAction } from '../rules';
import {
  AUTO_AFTER, changeCopy, check, inOrder, isAuto, isReady, leave, log, newTable, nextSeat, sideOf, sidesOf, type TableEvent, type TableState,
} from '../table';
import { noteVoid, type Voids } from '../trickBot';
import { autoCard, bestPlay, bestTrump, COLLECT_AFTER, legalCards, sortTrickCards, strengthOf, suitOf, trickDeck, type Play } from '../tricks';

export type HokmOptions = { target: number };

/** `throw` and `pick` are only for two players. */
export type HokmStage = 'trump' | 'throw' | 'pick' | 'play';

export type HokmHand = {
  number: number;
  hakem: Seat;
  trump: Suit | null;
  stage: HokmStage;
  hands: Record<Seat, CardId[]>;
  stock: CardId[]; // the top card is the last one
  thrown: CardId[]; // nobody may see these again
  /** The same cards by who threw them, for bots to remember their own. */
  thrownBy?: Record<Seat, CardId[]>;
  /** What each of two players picked last; only for their own eyes. */
  picked: Record<Seat, { kept: CardId; thrown: CardId }>;
  turn: { id: number; seat: Seat };
  trick: Play[];
  winner: Seat | null; // of a whole trick, while it still lies on the table
  last: Play[]; // the trick before
  tricks: number[]; // per side
  /** The suits that someone couldn't follow. Everybody saw it, and bots remember. A game saved before there were bots has none. */
  voids?: Voids;
};

export type HokmResult = { hand: number; hakem: Seat; trump: Suit; side: number; tricks: number[]; points: 1 | 2 | 3 };

export type HokmGame = TableState & {
  options: HokmOptions;
  /** The cards turned up until the first ace, which made its player the hakem. */
  cut: Play[];
  hand: HokmHand;
  results: HokmResult[];
};

export type HokmAction =
  | { type: 'trump'; turn: number; suit: Suit }
  | { type: 'throw'; turn: number; cards: CardId[] }
  | { type: 'pick'; turn: number; keep: boolean }
  | { type: 'card'; turn: number; card: CardId }
  | { type: 'ready'; hand: number };

export type HokmView = {
  phase: HokmGame['phase'];
  hand: { number: number; hakem: Seat; trump: Suit | null; stage: HokmStage };
  players: { id: Seat; side: number; cards: number; gone: boolean; auto: boolean; ready: boolean }[];
  sides: { seats: Seat[]; points: number; tricks: number }[];
  cards: CardId[]; // your own
  legal: CardId[]; // what you may play now
  /** The top card of the stock, for whoever picks. */
  offered: CardId | null;
  picked: { kept: CardId; thrown: CardId } | null;
  toThrow: number;
  stock: number;
  trick: Play[];
  winner: Seat | null;
  last: Play[];
  turn: { id: number; seat: Seat };
  cut: Play[]; // only in the first hand
  results: HokmResult[];
  winners: Seat[];
  target: number;
  events: TableEvent[];
};

const FIRST = 5;
const TO_WIN = 7;
const toThrow = ({ hakem, turn }: HokmHand) => (turn.seat === hakem ? 3 : 2);

function start(seats: Seat[], options: HokmOptions, { random }: { random: Random }): HokmGame {
  const table = newTable(seats);
  const pile = shuffle(trickDeck(seats.length), random);
  const order = inOrder(table, seats[random(seats.length)]);
  const ace = pile.findIndex(card => strengthOf(card) === 14);
  const cut = pile.slice(0, ace + 1).map((card, i) => ({ seat: order[i % order.length], card }));
  const game = { ...table, options, cut, results: [] } as unknown as HokmGame;
  deal(game, cut.at(-1)!.seat, random);
  return game;
}

function deal(game: HokmGame, hakem: Seat, random: Random) {
  const stock = shuffle(trickDeck(game.seats.length), random);
  const hands = Object.fromEntries(inOrder(game, hakem).map(seat => [seat, stock.splice(-FIRST)]));
  game.phase = 'playing';
  game.ready = [];
  game.hand = {
    number: game.results.length + 1, hakem, trump: null, stage: 'trump', hands, stock, thrown: [], picked: {},
    turn: { id: ++game.counter, seat: hakem }, trick: [], winner: null, last: [], tricks: sidesOf(game).map(() => 0),
  };
}

const giveTurn = (game: HokmGame, seat: Seat) => { game.hand.turn = { id: ++game.counter, seat }; };

function nameTrump(game: HokmGame, suit: Suit) {
  const { hand } = game;
  hand.trump = suit;
  if (game.seats.length === 2) hand.stage = 'throw';
  else {
    const each = hand.stock.length / game.seats.length;
    for (const seat of inOrder(game, hand.hakem)) hand.hands[seat].push(...hand.stock.splice(-each));
    hand.stage = 'play';
  }
  giveTurn(game, hand.hakem);
}

function throwAway(game: HokmGame, cards: CardId[]) {
  const { hand } = game;
  const { seat } = hand.turn;
  check(cards.length === toThrow(hand) && new Set(cards).size === cards.length, 'badChoice');
  check(cards.every(card => hand.hands[seat].includes(card)), 'notYourCard');
  hand.hands[seat] = hand.hands[seat].filter(card => !cards.includes(card));
  hand.thrown.push(...cards);
  ((hand.thrownBy ??= {})[seat] ??= []).push(...cards);
  if (seat !== hand.hakem) hand.stage = 'pick';
  giveTurn(game, nextSeat(game, seat));
}

/** One of the top two cards is kept: the first, or without a choice the second. */
function pickCard(game: HokmGame, keep: boolean) {
  const { hand } = game;
  const { seat } = hand.turn;
  const first = hand.stock.pop()!;
  const second = hand.stock.pop()!;
  const [kept, thrown] = keep ? [first, second] : [second, first];
  hand.hands[seat].push(kept);
  hand.thrown.push(thrown);
  ((hand.thrownBy ??= {})[seat] ??= []).push(thrown);
  hand.picked[seat] = { kept, thrown };
  if (hand.stock.length === 0) hand.stage = 'play';
  giveTurn(game, hand.stock.length === 0 ? hand.hakem : nextSeat(game, seat));
}

function playCard(game: HokmGame, card: CardId) {
  const { hand } = game;
  const { seat } = hand.turn;
  check(hand.hands[seat].includes(card), 'notYourCard');
  check(legalCards(hand.hands[seat], hand.trick).includes(card), 'followSuit');
  hand.hands[seat] = hand.hands[seat].filter(other => other !== card);
  noteVoid(hand.voids ??= {}, hand.trick, { seat, card });
  hand.trick.push({ seat, card });
  if (hand.trick.length < game.seats.length) return giveTurn(game, nextSeat(game, seat));
  hand.winner = bestPlay(hand.trick, hand.trump).seat;
  hand.tricks[sideOf(game, hand.winner)]++;
}

/** The side that has won the hand, or -1 as long as it is open. */
export function winningSide(tricks: number[], perHand: number): number {
  const best = Math.max(...tricks);
  const leader = tricks.indexOf(best);
  if (tricks.length === 2) return best >= TO_WIN ? leader : -1;
  const left = perHand - tricks.reduce((sum, n) => sum + n, 0);
  if (best === TO_WIN && tricks.every((n, i) => i === leader || n === 0)) return leader;
  if (tricks.every((n, i) => i === leader || n + left < best)) return leader;
  // two are equal at the top, so the third one wins
  return left === 0 ? tricks.findIndex(n => n < best) : -1;
}

function collect(game: HokmGame) {
  const { hand } = game;
  const winner = hand.winner!;
  hand.last = hand.trick;
  hand.trick = [];
  hand.winner = null;
  const side = winningSide(hand.tricks, game.seats.length === 3 ? 17 : 13);
  if (side < 0) return giveTurn(game, winner);
  const isKot = hand.tricks[side] === TO_WIN && hand.tricks.every((n, i) => i === side || n === 0);
  const points = !isKot ? 1 : side === sideOf(game, hand.hakem) ? 2 : 3;
  game.results.push({ hand: hand.number, hakem: hand.hakem, trump: hand.trump!, side, tricks: hand.tricks, points });
  game.phase = totals(game)[side] >= game.options.target ? 'over' : 'scores';
}

export const totals = ({ results, seats }: Pick<HokmGame, 'results' | 'seats'>) =>
  sidesOf({ seats }).map((_, side) => results.reduce((sum, result) => sum + (result.side === side ? result.points : 0), 0));

function nextHand(game: HokmGame, random: Random) {
  const { side, hakem } = game.results.at(-1)!;
  deal(game, side === sideOf(game, hakem) ? hakem : nextSeat(game, hakem), random);
}

/** Plays for someone who isn't there. */
function autoMove(game: HokmGame) {
  const { hand } = game;
  const { seat } = hand.turn;
  const cards = hand.hands[seat];
  if (hand.stage === 'trump') return nameTrump(game, bestTrump(cards));
  const value = (card: CardId) => strengthOf(card) + (suitOf(card) === hand.trump ? 20 : 0);
  if (hand.stage === 'throw') return throwAway(game, [...cards].sort((a, b) => value(a) - value(b)).slice(0, toThrow(hand)));
  if (hand.stage === 'pick') return pickCard(game, value(hand.stock.at(-1)!) >= 10);
  playCard(game, autoCard(cards, hand.trick, hand.trump, other => sideOf(game, other) === sideOf(game, seat)));
}

/** Sets when the game goes on by itself, after every change. */
function wind(game: HokmGame, now: number) {
  const { hand } = game;
  game.due = game.phase !== 'playing' ? null
    : hand.winner !== null ? now + COLLECT_AFTER
      : isAuto(game, hand.turn.seat) ? now + AUTO_AFTER : null;
  return true;
}

function runSystem(game: HokmGame, action: SystemAction, context: Context): boolean {
  const { hand } = game;
  switch (action.type) {
    case 'tick':
      if (game.phase === 'scores') {
        if (!isReady(game, context)) return false;
        nextHand(game, context.random);
      } else {
        if (game.due === null || context.now < game.due) return false;
        if (hand.winner !== null) collect(game);
        else autoMove(game);
      }
      return wind(game, context.now);
    case 'restartClock':
      return game.due !== null && wind(game, context.now);
    case 'skip':
      if (game.phase !== 'playing' || hand.winner !== null || hand.turn.id !== action.turn) return false;
      game.missed[hand.turn.seat] = (game.missed[hand.turn.seat] ?? 0) + 1;
      log(game, 'skipped', hand.turn.seat);
      autoMove(game);
      return wind(game, context.now);
    case 'back':
      return action.seat in game.missed && delete game.missed[action.seat] && wind(game, context.now);
    case 'remove': {
      if (!leave(game, action.seat)) return false;
      if (game.phase === 'scores' && isReady(game, context)) nextHand(game, context.random);
      // a trick on the table keeps its time
      return game.due !== null || wind(game, context.now);
    }
    case 'nextHand':
      if (game.phase !== 'scores') return false;
      nextHand(game, context.random);
      return wind(game, context.now);
  }
}

function runPlayer(game: HokmGame, seat: Seat, action: HokmAction, context: Context): boolean {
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
  if (action.type === 'trump') nameTrump(game, action.suit);
  else if (action.type === 'throw') throwAway(game, action.cards);
  else if (action.type === 'pick') pickCard(game, action.keep);
  else playCard(game, action.card);
  delete game.missed[seat];
  return wind(game, context.now);
}

function viewFor(game: HokmGame, you: Seat): HokmView {
  const { hand, phase } = game;
  const points = totals(game);
  const isTurn = phase === 'playing' && hand.winner === null && hand.turn.seat === you;
  // only the hakem sees any cards before the trumps are known, or partners could give hints
  const cards = hand.stage === 'trump' && you !== hand.hakem ? [] : hand.hands[you];
  return {
    phase,
    hand: { number: hand.number, hakem: hand.hakem, trump: hand.trump, stage: hand.stage },
    players: game.seats.map(id => ({
      id, side: sideOf(game, id), cards: hand.hands[id].length, gone: game.gone.includes(id), auto: isAuto(game, id), ready: game.ready.includes(id),
    })),
    sides: sidesOf(game).map((seats, i) => ({ seats, points: points[i], tricks: hand.tricks[i] })),
    cards: sortTrickCards(cards, hand.trump),
    legal: isTurn && hand.stage === 'play' ? legalCards(cards, hand.trick) : [],
    offered: isTurn && hand.stage === 'pick' ? hand.stock.at(-1)! : null,
    picked: hand.stage === 'pick' || (hand.stage === 'play' && hand.last.length + hand.trick.length === 0) ? hand.picked[you] ?? null : null,
    toThrow: hand.stage === 'throw' ? toThrow(hand) : 0,
    stock: game.seats.length === 2 ? hand.stock.length : 0,
    trick: hand.trick, winner: hand.winner, last: hand.last, turn: hand.turn,
    cut: hand.number === 1 ? game.cut : [],
    results: game.results,
    winners: phase === 'over' ? sidesOf(game).filter((_, i) => points[i] >= game.options.target).flat() : [],
    target: game.options.target,
    events: game.events,
  };
}

function parse({ type, turn, suit, cards, card, keep, hand }: Record<string, unknown>): HokmAction | null {
  if (type === 'ready') return isInteger(hand) ? { type, hand } : null;
  if (!isInteger(turn)) return null;
  switch (type) {
    case 'trump': {
      const known = SUITS.find(other => other === suit);
      return known ? { type, turn, suit: known } : null;
    }
    case 'throw': return Array.isArray(cards) && cards.length <= 3 && cards.every(isInteger) ? { type, turn, cards: [...cards] } : null;
    case 'pick': return typeof keep === 'boolean' ? { type, turn, keep } : null;
    case 'card': return isInteger(card) ? { type, turn, card } : null;
    default: return null;
  }
}

function apply(game: HokmGame, action: SystemAction, context: Context): HokmGame;
function apply(game: HokmGame, action: HokmAction, context: Context, seat: Seat): HokmGame | string;
function apply(game: HokmGame, action: HokmAction | SystemAction, context: Context, seat?: Seat): HokmGame | string {
  return changeCopy(game, draft => (seat === undefined
    ? runSystem(draft, action as SystemAction, context) : runPlayer(draft, seat, action as HokmAction, context)));
}

export const hokm: Rules<HokmGame, HokmOptions, HokmAction, HokmView> = {
  players: { min: 2, max: 4 },
  defaultOptions: { target: 7 },
  start, apply, viewFor, parse,
  turn: ({ phase, hand, ...table }) =>
    (phase !== 'playing' || hand.winner !== null || isAuto({ phase, ...table } as TableState, hand.turn.seat) ? null : hand.turn),
  deadline: ({ due }) => due,
};
