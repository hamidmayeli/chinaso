import { decksFor, sumPoints, type CardId } from './cards';
import { deal, shuffle, type Random } from './deal';
import { HANDS, schedule } from './hands';
import { placements, readAs, type End, type Meld } from './sets';

/** A player's ID. */
export type Seat = string;

export type Options = {
  express: boolean;
  /** How long others may think about a discard once the current player has drawn. Null: no limit. */
  claimSeconds: number | null;
};

export type TableSet = { id: number; owner: Seat; meld: Meld };

/** The newest discard, while players other than the current one may still ask for it. */
export type Offer = {
  id: number;
  card: CardId;
  by: Seat | null; // null: turned up after the deal
  answers: Record<Seat, boolean>;
  passed: boolean; // the current player drew from the deck instead
  deadline: number | null;
};

export type Turn = {
  id: number;
  step: number; // goes up with everything the player does
  seat: Seat;
  drawn: { card: CardId; from: 'deck' | 'discard' } | null;
  laidDown: boolean; // for the first time, in this very turn
};

export type Hand = {
  number: number; // 1 to 7
  dealer: Seat;
  decks: number;
  draw: CardId[]; // the top card is the last one
  discard: CardId[]; // likewise
  hands: Record<Seat, CardId[]>;
  aside: CardId[]; // hands of players who left
  table: TableSet[];
  down: Seat[];
  turn: Turn;
  offer: Offer | null;
  dryTurns: number; // turns in a row without a card to draw
};

export type Result = { hand: number; winner: Seat | null; chinaso: boolean; points: Record<Seat, number> };

/** Something everybody at the table saw. */
export type GameEvent = { id: number; seat: Seat | null } & (
  | { type: 'dealt' | 'cutJoker' | 'drew' | 'laidDown' | 'reshuffled' | 'skipped' | 'left' }
  | { type: 'took' | 'claimed' | 'discarded' | 'added' | 'swapped'; card: CardId }
);
type NewEvent = GameEvent extends infer E ? (E extends unknown ? Omit<E, 'id'> : never) : never;

export type Game = {
  seats: Seat[]; // clockwise; players who left keep their place here
  gone: Seat[];
  options: Options;
  phase: 'playing' | 'scores' | 'over';
  hand: Hand;
  results: Result[];
  ready: Seat[];
  missed: Record<Seat, number>; // turns skipped in a row
  events: GameEvent[];
  counter: number; // gives every turn, offer and event its own number
};

export type PlayerAction =
  | { type: 'draw'; turn: number; step: number; from: 'deck' | 'discard' }
  | { type: 'layDown'; turn: number; step: number; sets: { cards: CardId[]; end: End }[] }
  | { type: 'play'; turn: number; step: number; card: CardId; set: number; end: End }
  | { type: 'discard'; turn: number; step: number; card: CardId }
  | { type: 'claim'; offer: number; want: boolean }
  | { type: 'ready'; hand: number };

/** Things that only the host's phone does. */
export type SystemAction =
  | { type: 'tick' }
  | { type: 'skip'; turn: number }
  | { type: 'remove'; seat: Seat }
  | { type: 'back'; seat: Seat }
  | { type: 'restartClaim' }
  | { type: 'nextHand' };

export const refusals = [
  'stale', 'notYourTurn', 'drawFirst', 'alreadyDrew', 'mustTake', 'noDiscard', 'notYourCard', 'badSet', 'wrongSets',
  'notDown', 'doesNotFit', 'sameCard', 'waitForClaims', 'cannotClaim', 'ownDiscard',
] as const;
export type Refusal = (typeof refusals)[number];

export type Context = { now: number; random: Random; online(seat: Seat): boolean };

export const MISSED_LIMIT = 3;
const EVENTS_KEPT = 12;

class Refused extends Error {
  readonly reason: Refusal;
  constructor(reason: Refusal) {
    super(reason);
    this.reason = reason;
  }
}
function check(condition: boolean, reason: Refusal): asserts condition {
  if (!condition) throw new Refused(reason);
}

export const activeSeats = (game: Game) => game.seats.filter(seat => !game.gone.includes(seat));

/** Seats still in the game, clockwise from the one after `seat`, which itself comes last. */
export function seatsAfter(game: Game, seat: Seat): Seat[] {
  const at = game.seats.indexOf(seat);
  return [...game.seats.slice(at + 1), ...game.seats.slice(0, at + 1)].filter(other => !game.gone.includes(other));
}

/**
 * Discarding the card that was just taken from the discard pile would be a hidden pass, so it must stay for this turn.
 * As the very last card it may go, or the player could neither discard nor go out.
 */
export const mustKeep = ({ turn, hands }: Hand) =>
  (turn.drawn?.from === 'discard' && hands[turn.seat].length > 1 ? turn.drawn.card : null);

export const canDrawFromDeck = ({ draw, discard }: Hand) => draw.length > 0 || discard.length > 1;

/**
 * Nobody may take back their own discard, which could come around when everyone in between is skipped. The exception
 * is when there is nothing else to draw.
 */
export const canTakeDiscard = (hand: Hand) =>
  hand.discard.length > 0 && (hand.offer?.by !== hand.turn.seat || !canDrawFromDeck(hand));

/** Whether this player could take the discard on offer outside their turn. */
export const mayClaim = (game: Game, seat: Seat) => {
  const { offer, turn, down } = game.hand;
  return game.phase === 'playing' && offer !== null && seat !== turn.seat && seat !== offer.by
    && !down.includes(seat) && !game.gone.includes(seat);
};

export function totals(game: Game): Record<Seat, number> {
  return Object.fromEntries(game.seats.map(seat =>
    [seat, game.results.reduce((sum, { points }) => sum + (points[seat] ?? 0), 0)]));
}

/** Everyone with the lowest total, or nobody before the end. */
export function winners(game: Game): Seat[] {
  if (game.phase !== 'over') return [];
  const total = totals(game);
  const active = activeSeats(game);
  const best = Math.min(...active.map(seat => total[seat]));
  return active.filter(seat => total[seat] === best);
}

export function startGame(seats: Seat[], options: Options, { random }: Pick<Context, 'random'>): Game {
  const game = {
    seats, gone: [], options, phase: 'playing', results: [], ready: [], missed: {}, events: [], counter: 0,
  } as unknown as Game;
  dealHand(game, seats[random(seats.length)], random);
  return game;
}

/** The new state, the same object if nothing changed, or why it isn't allowed. The given state is left untouched. */
export function apply(game: Game, action: SystemAction, context: Context): Game;
export function apply(game: Game, action: PlayerAction, context: Context, seat: Seat): Game | Refusal;
export function apply(game: Game, action: PlayerAction | SystemAction, context: Context, seat?: Seat): Game | Refusal {
  const draft = structuredClone(game);
  try {
    const changed = seat === undefined
      ? runSystem(draft, action as SystemAction, context)
      : runPlayer(draft, seat, action as PlayerAction, context);
    return changed ? draft : game;
  } catch (error) {
    if (error instanceof Refused) return error.reason;
    throw error;
  }
}

function runPlayer(game: Game, seat: Seat, action: PlayerAction, context: Context): boolean {
  const { hand } = game;
  if (action.type === 'ready') {
    check(game.phase === 'scores' && action.hand === hand.number && !game.gone.includes(seat), 'stale');
    if (game.ready.includes(seat)) return false;
    game.ready.push(seat);
    startIfReady(game, context);
    return true;
  }
  check(game.phase === 'playing', 'stale');
  if (action.type === 'claim') {
    check(hand.offer?.id === action.offer, 'stale');
    check(mayClaim(game, seat), 'cannotClaim');
    // too late, even if this phone hasn't noticed the time yet
    if (isLate(hand.offer, context.now)) return settle(game, context);
    hand.offer.answers[seat] = action.want;
    settle(game, context);
    return true;
  }

  const { turn } = hand;
  check(turn.seat === seat, 'notYourTurn');
  check(turn.id === action.turn && turn.step === action.step, 'stale');
  if (action.type === 'draw') drawCard(game, action.from, context);
  else {
    check(turn.drawn !== null, 'drawFirst');
    if (action.type === 'layDown') layDown(game, action.sets);
    else if (action.type === 'play') playCard(game, action);
    else {
      check(hand.hands[seat].includes(action.card), 'notYourCard');
      check(mustKeep(hand) !== action.card, 'sameCard');
      check(hand.offer === null, 'waitForClaims');
      discard(game, action.card);
    }
  }
  turn.step++;
  delete game.missed[seat];
  return true;
}

function runSystem(game: Game, action: SystemAction, context: Context): boolean {
  const { hand } = game;
  switch (action.type) {
    case 'tick':
      return game.phase === 'scores' ? startIfReady(game, context) : settle(game, context);
    case 'restartClaim':
      if (hand.offer?.deadline == null) return false;
      hand.offer.deadline = claimDeadline(game, context);
      return true;
    case 'back':
      return action.seat in game.missed && delete game.missed[action.seat];
    case 'nextHand':
      if (game.phase !== 'scores') return false;
      startNextHand(game, context);
      return true;
    case 'skip': {
      if (game.phase !== 'playing' || hand.turn.id !== action.turn) return false;
      const { seat } = hand.turn;
      const missed = (game.missed[seat] ?? 0) + 1;
      if (missed >= MISSED_LIMIT) return remove(game, seat, context);
      game.missed[seat] = missed;
      log(game, { type: 'skipped', seat });
      skipTurn(game, context);
      return true;
    }
    case 'remove':
      return remove(game, action.seat, context);
  }
}

function log(game: Game, event: NewEvent) {
  game.events = [...game.events, { ...event, id: ++game.counter } as GameEvent].slice(-EVENTS_KEPT);
}

const claimDeadline = (game: Game, { now }: Context) =>
  (game.options.claimSeconds === null ? null : now + game.options.claimSeconds * 1000);

const makeOffer = (game: Game, card: CardId, by: Seat | null): Offer =>
  ({ id: ++game.counter, card, by, answers: {}, passed: false, deadline: null });

const makeTurn = (game: Game, seat: Seat): Turn =>
  ({ id: ++game.counter, step: 0, seat, drawn: null, laidDown: false });

function dealHand(game: Game, dealer: Seat, random: Random) {
  const number = schedule(game.options.express)[game.results.length];
  const order = seatsAfter(game, dealer);
  const decks = decksFor(order.length);
  const { hands, draw, firstDiscard, cutJoker } = deal(order, HANDS[number - 1].cards, decks, random);
  game.phase = 'playing';
  game.ready = [];
  log(game, { type: 'dealt', seat: dealer });
  if (cutJoker) log(game, { type: 'cutJoker', seat: cutJoker });
  game.hand = {
    number, dealer, decks, draw, hands,
    discard: [firstDiscard], aside: [], table: [], down: [], dryTurns: 0,
    turn: makeTurn(game, order[0]),
    offer: makeOffer(game, firstDiscard, null),
  };
}

function startNextHand(game: Game, { random }: Context) {
  dealHand(game, seatsAfter(game, game.hand.dealer)[0], random);
}

function startIfReady(game: Game, context: Context): boolean {
  const active = activeSeats(game);
  const waiting = active.some(seat => !game.ready.includes(seat) && context.online(seat));
  if (waiting || !active.some(seat => game.ready.includes(seat))) return false;
  startNextHand(game, context);
  return true;
}

function drawCard(game: Game, from: 'deck' | 'discard', context: Context) {
  const { hand } = game;
  const { turn } = hand;
  check(turn.drawn === null, 'alreadyDrew');
  let card: CardId;
  if (from === 'discard') {
    check(hand.discard.length > 0, 'noDiscard');
    check(canTakeDiscard(hand), 'ownDiscard');
    card = hand.discard.pop()!;
    hand.offer = null;
    log(game, { type: 'took', seat: turn.seat, card });
  } else {
    check(canDrawFromDeck(hand), 'mustTake');
    if (hand.draw.length === 0) {
      const top = hand.discard.pop()!;
      hand.draw = shuffle(hand.discard, context.random);
      hand.discard = [top];
      log(game, { type: 'reshuffled', seat: null });
    }
    card = hand.draw.pop()!;
    log(game, { type: 'drew', seat: turn.seat });
    if (hand.offer) {
      hand.offer.passed = true;
      hand.offer.deadline = claimDeadline(game, context);
    }
  }
  hand.hands[turn.seat].push(card);
  turn.drawn = { card, from };
  settle(game, context);
}

const isLate = ({ deadline }: Offer, now: number) => deadline !== null && now >= deadline;

/**
 * Gives the discard to the first player clockwise from the current one who wants it, as soon as nobody before them
 * can still ask for it. Players who are offline don't hold this up.
 */
function settle(game: Game, { now, online }: Context): boolean {
  const { hand } = game;
  const { offer, turn } = hand;
  if (game.phase !== 'playing' || !offer?.passed) return false;
  const late = isLate(offer, now);
  for (const seat of seatsAfter(game, turn.seat)) {
    if (!mayClaim(game, seat)) continue;
    const answer = offer.answers[seat];
    if (answer) {
      hand.discard.pop();
      hand.hands[seat].push(offer.card);
      hand.offer = null;
      log(game, { type: 'claimed', seat, card: offer.card });
      return true;
    }
    if (answer === undefined && !late && online(seat)) return false;
  }
  hand.offer = null;
  return true;
}

function layDown(game: Game, sets: { cards: CardId[]; end: End }[]) {
  const { hand } = game;
  const { turn, down } = hand;
  const cards = sets.flatMap(set => set.cards);
  check(new Set(cards).size === cards.length && cards.every(card => hand.hands[turn.seat].includes(card)), 'notYourCard');
  const melds = sets.map(set => {
    const meld = readAs(set.cards, set.end);
    check(meld !== undefined, 'badSet');
    return meld;
  });
  const isFirst = !down.includes(turn.seat);
  check(melds.length > 0 && (!isFirst || hasRequiredSets(hand.number, melds)), 'wrongSets');
  const left = hand.hands[turn.seat].filter(card => !cards.includes(card));
  check(left.length > 0 || hand.offer === null, 'waitForClaims');

  hand.hands[turn.seat] = left;
  for (const meld of melds) hand.table.push({ id: hand.table.length + 1, owner: turn.seat, meld });
  if (isFirst) {
    down.push(turn.seat);
    turn.laidDown = true;
  }
  log(game, { type: 'laidDown', seat: turn.seat });
  if (left.length === 0) goOut(game);
}

/** The sets that a player still needs before laying down for the first time. More sets than required are fine. */
export function missingSets(number: number, melds: Meld[]) {
  const { trios, straights } = HANDS[number - 1];
  const count = (kind: Meld['kind']) => melds.filter(meld => meld.kind === kind).length;
  return { trios: Math.max(0, trios - count('trio')), straights: Math.max(0, straights - count('straight')) };
}
export function hasRequiredSets(number: number, melds: Meld[]) {
  const { trios, straights } = missingSets(number, melds);
  return trios + straights === 0;
}

function playCard(game: Game, { card, set: setId, end }: { card: CardId; set: number; end: End }) {
  const { hand } = game;
  const { seat } = hand.turn;
  check(hand.down.includes(seat), 'notDown');
  check(hand.hands[seat].includes(card), 'notYourCard');
  const set = hand.table.find(other => other.id === setId);
  const fits = set ? placements(set.meld, card) : [];
  const placement = fits.find(fit => fit.end === end) ?? (fits.length === 1 ? fits[0] : undefined);
  check(set !== undefined && placement !== undefined, 'doesNotFit');
  check(hand.hands[seat].length > 1 || hand.offer === null, 'waitForClaims');

  set.meld = placement.meld;
  hand.hands[seat] = hand.hands[seat].filter(other => other !== card);
  log(game, { type: placement.type === 'swap' ? 'swapped' : 'added', seat, card });
  if (hand.hands[seat].length === 0) goOut(game);
}

function discard(game: Game, card: CardId) {
  const { hand } = game;
  const { seat } = hand.turn;
  hand.hands[seat] = hand.hands[seat].filter(other => other !== card);
  hand.discard.push(card);
  log(game, { type: 'discarded', seat, card });
  if (hand.hands[seat].length === 0) return goOut(game);
  hand.offer = makeOffer(game, card, seat);
  beginTurn(game, seatsAfter(game, seat)[0]);
}

function beginTurn(game: Game, seat: Seat) {
  const { hand } = game;
  hand.turn = makeTurn(game, seat);
  hand.dryTurns = canDrawFromDeck(hand) ? 0 : hand.dryTurns + 1;
  // after a whole round without a card to draw, nobody can get any further
  if (hand.discard.length + hand.draw.length === 0 || hand.dryTurns > activeSeats(game).length) endHand(game, null, false);
}

function goOut(game: Game) {
  const { turn, down } = game.hand;
  // everything in one go, before anyone else had laid down
  endHand(game, turn.seat, turn.laidDown && down.length === 1);
}

function endHand(game: Game, winner: Seat | null, chinaso: boolean) {
  const { hand } = game;
  hand.offer = null;
  const points = Object.fromEntries(activeSeats(game).map(seat =>
    [seat, seat === winner ? 0 : sumPoints(hand.hands[seat]) * (chinaso ? 2 : 1)]));
  game.results.push({ hand: hand.number, winner, chinaso, points });
  game.ready = [];
  game.phase = game.results.length === schedule(game.options.express).length ? 'over' : 'scores';
}

/** Moves on without the current player. Before drawing, the next player simply gets the choice of the same discard. */
function skipTurn(game: Game, context: Context) {
  const { hand } = game;
  const { seat, drawn } = hand.turn;
  if (!drawn) return beginTurn(game, seatsAfter(game, seat)[0]);
  // the player isn't there to end the turn, so nobody can wait for an answer any longer
  settleNow(game, context);
  const mine = hand.hands[seat];
  const worst = [...mine].sort((a, b) => autoDiscardValue(b) - autoDiscardValue(a))[0];
  discard(game, mine.includes(drawn.card) ? drawn.card : worst);
}
const settleNow = (game: Game, context: Context) => settle(game, { ...context, now: Infinity, online: () => false });
const autoDiscardValue = (card: CardId) => {
  const value = sumPoints([card]);
  return value === 50 ? 0 : value; // jokers go last
};

/** The player's sets stay on the table, and their hand is put aside until the next deal. */
function remove(game: Game, seat: Seat, context: Context): boolean {
  if (game.phase === 'over' || !game.seats.includes(seat) || game.gone.includes(seat)) return false;
  if (game.phase === 'playing' && game.hand.turn.seat === seat && game.hand.turn.drawn) {
    // leaving must not win the hand by discarding the last card
    if (game.hand.hands[seat].length > 1) skipTurn(game, context);
    else settleNow(game, context);
  }
  const { hand } = game;
  const next = seatsAfter(game, seat)[0];
  game.gone.push(seat);
  delete game.missed[seat];
  log(game, { type: 'left', seat });
  hand.aside.push(...(hand.hands[seat] ?? []));
  hand.hands[seat] = [];
  if (activeSeats(game).length < 2) {
    game.phase = 'over';
    hand.offer = null;
  } else if (game.phase === 'playing') {
    if (hand.turn.seat === seat) beginTurn(game, next);
    else settle(game, context);
  } else if (game.phase === 'scores') startIfReady(game, context);
  return true;
}
