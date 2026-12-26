import type { CardId } from '../../game/cards';
import { shuffle, type Random } from '../../game/deal';
import { isInteger, type Context, type Rules, type Seat, type SystemAction } from '../rules';
import {
  AUTO_AFTER, changeCopy, check, isAuto, isReady, leave, log, newTable, nextSeat, sideOf, sidesOf, type TableEvent, type TableState,
} from '../table';
import { COLLECT_AFTER, suitOf } from '../tricks';

export type PasurOptions = { target: 51 | 62 | 104 };

/** A card that takes others. They all stay on the table for a moment, so that everyone sees it. */
export type Taking = { seat: Seat; card: CardId; took: CardId[]; surs: number };

export type PasurHand = {
  number: number;
  first: Seat; // begins every deal
  deal: number; // from 1
  hands: Record<Seat, CardId[]>;
  stock: CardId[];
  table: CardId[];
  taking: Taking | null;
  placed: { seat: Seat; card: CardId } | null; // the last card that took nothing
  lastTaker: Seat | null; // gets what is left at the end
  won: CardId[][]; // per side
  surs: number[]; // per side. A new one first cancels one of another side, so only one side ever has any.
  turn: { id: number; seat: Seat };
};

/** The points of one side in a hand. */
export type Count = { clubs: number; clubPoints: number; tenOfDiamonds: number; twoOfClubs: number; aces: number; jacks: number; surs: number; total: number };
export type PasurResult = { hand: number; counts: Count[] };

export type PasurGame = TableState & { options: PasurOptions; hand: PasurHand; results: PasurResult[] };

export type PasurAction =
  | { type: 'card'; turn: number; card: CardId; take: CardId[] }
  | { type: 'ready'; hand: number };

export type PasurView = {
  phase: PasurGame['phase'];
  hand: { number: number; deal: number; deals: number };
  players: { id: Seat; side: number; cards: number; gone: boolean; auto: boolean; ready: boolean }[];
  /** `won` counts the cards, and `clubs` the clubs among them. Everybody saw them being taken. */
  sides: { seats: Seat[]; points: number; won: number; clubs: number; surs: number }[];
  cards: CardId[]; // your own
  table: CardId[];
  taking: Taking | null;
  placed: PasurHand['placed'];
  lastTaker: Seat | null;
  turn: { id: number; seat: Seat };
  results: PasurResult[];
  winners: Seat[];
  target: number;
  events: TableEvent[];
};

const EACH = 4;
export const rankOf = (id: CardId) => (id % 13) + 1;
const [JACK, QUEEN, KING] = [11, 12, 13];
const TEN_OF_DIAMONDS = 48;
const TWO_OF_CLUBS = 27;
const TO_MAKE = 11;
const SUR = 5;
const MOST = 3; // cards that a number can take at once
const dealsFor = (players: number) => 48 / EACH / players;

/** Every choice of cards that a card can take. If there is any, one must be taken. */
export function choices(card: CardId, table: CardId[]): CardId[][] {
  const rank = rankOf(card);
  if (rank === JACK) {
    const all = table.filter(other => rankOf(other) <= JACK);
    return all.length > 0 ? [all] : [];
  }
  if (rank > JACK) return table.filter(other => rankOf(other) === rank).map(other => [other]);
  const numbers = table.filter(other => rankOf(other) < JACK);
  const found: CardId[][] = [];
  const search = (from: number, left: number, taken: CardId[]) => {
    if (left === 0) found.push(taken);
    for (let i = from; left > 0 && taken.length < MOST && i < numbers.length; i++) {
      if (rankOf(numbers[i]) <= left) search(i + 1, left - rankOf(numbers[i]), [...taken, numbers[i]]);
    }
  };
  search(0, TO_MAKE - rank, []);
  return found;
}

function start(seats: Seat[], options: PasurOptions, { random }: { random: Random }): PasurGame {
  const game = { ...newTable(seats), options, results: [] } as unknown as PasurGame;
  newHand(game, seats[random(seats.length)], random);
  return game;
}

/** Four cards for the table, without a jack, and not three queens or kings. */
function openTable(random: Random): { table: CardId[]; stock: CardId[] } {
  for (;;) {
    const stock = shuffle(Array.from({ length: 52 }, (_, id) => id), random);
    const table = stock.splice(-EACH);
    const jacks = table.filter(card => rankOf(card) === JACK);
    if (jacks.length === 1) {
      // it goes back into the pack, and another card takes its place
      const other = stock.findLastIndex(card => rankOf(card) !== JACK);
      table[table.indexOf(jacks[0])] = stock.splice(other, 1)[0];
      stock.splice(random(stock.length + 1), 0, jacks[0]);
    }
    if (jacks.length < 2 && [QUEEN, KING].every(rank => table.filter(card => rankOf(card) === rank).length < 3)) return { table, stock };
  }
}

function newHand(game: PasurGame, first: Seat, random: Random) {
  game.phase = 'playing';
  game.ready = [];
  game.hand = {
    number: game.results.length + 1, first, deal: 0, hands: {}, ...openTable(random), taking: null, placed: null, lastTaker: null,
    won: sidesOf(game).map(() => []), surs: sidesOf(game).map(() => 0), turn: { id: 0, seat: first },
  };
  dealCards(game);
}

function dealCards(game: PasurGame) {
  const { hand } = game;
  hand.deal++;
  for (const seat of game.seats) hand.hands[seat] = hand.stock.splice(-EACH);
  giveTurn(game, hand.first);
}

const giveTurn = (game: PasurGame, seat: Seat) => { game.hand.turn = { id: ++game.counter, seat }; };

function playCard(game: PasurGame, card: CardId, take: CardId[]) {
  const { hand } = game;
  const { seat } = hand.turn;
  check(hand.hands[seat].includes(card), 'notYourCard');
  const possible = choices(card, hand.table);
  if (possible.length > 0) check(take.length > 0, 'mustTake');
  const took = possible.find(choice => choice.length === take.length && choice.every(other => take.includes(other)));
  check(possible.length === 0 ? take.length === 0 : took !== undefined, 'badChoice');
  hand.hands[seat] = hand.hands[seat].filter(other => other !== card);
  if (took) {
    const isClear = took.length === hand.table.length && hand.deal < dealsFor(game.seats.length);
    hand.taking = { seat, card, took, surs: isClear ? sursFor(card, took) : 0 };
    return;
  }
  hand.table.push(card);
  hand.placed = { seat, card };
  goOn(game);
}

/** A jack takes too easily to count, except when it takes nothing but a jack. That is worth two. */
export const sursFor = (card: CardId, took: CardId[]) => (rankOf(card) !== JACK ? 1 : took.length === 1 && rankOf(took[0]) === JACK ? 2 : 0);

/** The cards that were taken leave the table. */
function collect(game: PasurGame) {
  const { hand } = game;
  const { seat, card, took, surs } = hand.taking!;
  const side = sideOf(game, seat);
  hand.table = hand.table.filter(other => !took.includes(other));
  hand.won[side].push(card, ...took);
  hand.lastTaker = seat;
  hand.taking = null;
  for (let i = 0; i < surs; i++) {
    const other = hand.surs.findIndex((n, at) => at !== side && n > 0);
    if (other >= 0) hand.surs[other]--;
    else hand.surs[side]++;
  }
  goOn(game);
}

function goOn(game: PasurGame) {
  const { hand } = game;
  if (game.seats.some(seat => hand.hands[seat].length > 0)) return giveTurn(game, nextSeat(game, hand.turn.seat));
  if (hand.deal < dealsFor(game.seats.length)) return dealCards(game);
  hand.won[sideOf(game, hand.lastTaker ?? hand.turn.seat)].push(...hand.table.splice(0));
  game.results.push({ hand: hand.number, counts: count(hand) });
  const points = totals(game);
  const best = Math.max(...points);
  game.phase = best >= game.options.target && points.filter(n => n === best).length === 1 ? 'over' : 'scores';
}

const clubsIn = (cards: CardId[]) => cards.filter(card => suitOf(card) === 'clubs').length;

/** Most clubs win, but if two are equal at the top, it is the third. */
function clubWinner(clubs: number[]): number {
  const best = Math.max(...clubs);
  return clubs.filter(n => n === best).length === 1 ? clubs.indexOf(best) : clubs.findIndex(n => n < best);
}

function count({ won, surs }: PasurHand): Count[] {
  const clubs = won.map(clubsIn);
  const winner = clubWinner(clubs);
  return won.map((cards, side) => {
    const ofRank = (rank: number) => cards.filter(card => rankOf(card) === rank).length;
    const points = {
      clubPoints: side === winner ? 7 : 0, tenOfDiamonds: cards.includes(TEN_OF_DIAMONDS) ? 3 : 0, twoOfClubs: cards.includes(TWO_OF_CLUBS) ? 2 : 0,
      aces: ofRank(1), jacks: ofRank(JACK), surs: surs[side] * SUR,
    };
    return { clubs: clubs[side], ...points, total: Object.values(points).reduce((sum, n) => sum + n, 0) };
  });
}

export const totals = ({ results, seats }: Pick<PasurGame, 'results' | 'seats'>) =>
  sidesOf({ seats }).map((_, side) => results.reduce((sum, { counts }) => sum + counts[side].total, 0));

const nextHand = (game: PasurGame, random: Random) => newHand(game, nextSeat(game, game.hand.first), random);

/** Plays for someone who isn't there: takes what is worth most, or puts down what is worth least. */
function autoMove(game: PasurGame) {
  const { hand } = game;
  const value = (card: CardId) => 1 + (suitOf(card) === 'clubs' ? 3 : 0) + (card === TEN_OF_DIAMONDS ? 9 : card === TWO_OF_CLUBS ? 6 : 0)
    + (rankOf(card) === 1 || rankOf(card) === JACK ? 3 : 0);
  const sum = (cards: CardId[]) => cards.reduce((total, card) => total + value(card), 0);
  const moves = hand.hands[hand.turn.seat].flatMap(card => {
    const possible = choices(card, hand.table);
    return possible.length === 0 ? [{ card, take: [] as CardId[], worth: -value(card) }]
      : possible.map(take => ({ card, take, worth: sum([card, ...take]) + (take.length === hand.table.length ? 10 : 0) }));
  });
  const best = moves.reduce((a, b) => (b.worth > a.worth ? b : a));
  playCard(game, best.card, best.take);
}

/** Sets when the game goes on by itself, after every change. */
function wind(game: PasurGame, now: number) {
  const { hand } = game;
  game.due = game.phase !== 'playing' ? null
    : hand.taking ? now + COLLECT_AFTER
      : isAuto(game, hand.turn.seat) ? now + AUTO_AFTER : null;
  return true;
}

function runSystem(game: PasurGame, action: SystemAction, context: Context): boolean {
  const { hand } = game;
  switch (action.type) {
    case 'tick':
      if (game.phase === 'scores') {
        if (!isReady(game, context)) return false;
        nextHand(game, context.random);
      } else {
        if (game.due === null || context.now < game.due) return false;
        if (hand.taking) collect(game);
        else autoMove(game);
      }
      return wind(game, context.now);
    case 'restartClock':
      return game.due !== null && wind(game, context.now);
    case 'skip':
      if (game.phase !== 'playing' || hand.taking || hand.turn.id !== action.turn) return false;
      game.missed[hand.turn.seat] = (game.missed[hand.turn.seat] ?? 0) + 1;
      log(game, 'skipped', hand.turn.seat);
      autoMove(game);
      return wind(game, context.now);
    case 'back':
      return action.seat in game.missed && delete game.missed[action.seat] && wind(game, context.now);
    case 'remove':
      if (!leave(game, action.seat)) return false;
      if (game.phase === 'scores' && isReady(game, context)) nextHand(game, context.random);
      // what is being taken keeps its time
      return game.due !== null || wind(game, context.now);
    case 'nextHand':
      if (game.phase !== 'scores') return false;
      nextHand(game, context.random);
      return wind(game, context.now);
  }
}

function runPlayer(game: PasurGame, seat: Seat, action: PasurAction, context: Context): boolean {
  const { hand } = game;
  if (action.type === 'ready') {
    check(game.phase === 'scores' && action.hand === hand.number, 'stale');
    if (game.ready.includes(seat)) return false;
    game.ready.push(seat);
    if (isReady(game, context)) nextHand(game, context.random);
    return wind(game, context.now);
  }
  check(game.phase === 'playing' && !hand.taking, 'stale');
  check(hand.turn.seat === seat, 'notYourTurn');
  check(hand.turn.id === action.turn, 'stale');
  playCard(game, action.card, action.take);
  delete game.missed[seat];
  return wind(game, context.now);
}

function viewFor(game: PasurGame, you: Seat): PasurView {
  const { hand, phase, seats } = game;
  const points = totals(game);
  return {
    phase,
    hand: { number: hand.number, deal: hand.deal, deals: dealsFor(seats.length) },
    players: seats.map(id => ({
      id, side: sideOf(game, id), cards: hand.hands[id].length, gone: game.gone.includes(id), auto: isAuto(game, id), ready: game.ready.includes(id),
    })),
    sides: sidesOf(game).map((side, i) => ({ seats: side, points: points[i], won: hand.won[i].length, clubs: clubsIn(hand.won[i]), surs: hand.surs[i] })),
    cards: hand.hands[you],
    table: hand.table, taking: hand.taking, placed: hand.placed, lastTaker: hand.lastTaker, turn: hand.turn,
    results: game.results,
    winners: phase === 'over' ? sidesOf(game).filter((_, i) => points[i] >= game.options.target && points[i] === Math.max(...points)).flat() : [],
    target: game.options.target,
    events: game.events,
  };
}

function parse({ type, turn, card, take, hand }: Record<string, unknown>): PasurAction | null {
  if (type === 'ready') return isInteger(hand) ? { type, hand } : null;
  return type === 'card' && isInteger(turn) && isInteger(card) && Array.isArray(take) && take.length <= 52 && take.every(isInteger)
    ? { type, turn, card, take: [...take] } : null;
}

function apply(game: PasurGame, action: SystemAction, context: Context): PasurGame;
function apply(game: PasurGame, action: PasurAction, context: Context, seat: Seat): PasurGame | string;
function apply(game: PasurGame, action: PasurAction | SystemAction, context: Context, seat?: Seat): PasurGame | string {
  return changeCopy(game, draft => (seat === undefined
    ? runSystem(draft, action as SystemAction, context) : runPlayer(draft, seat, action as PasurAction, context)));
}

export const pasur: Rules<PasurGame, PasurOptions, PasurAction, PasurView> = {
  players: { min: 2, max: 4 },
  defaultOptions: { target: 62 },
  start, apply, viewFor, parse,
  turn: ({ phase, hand, ...table }) =>
    (phase !== 'playing' || hand.taking || isAuto({ phase, ...table } as TableState, hand.turn.seat) ? null : hand.turn),
  deadline: ({ due }) => due,
};
