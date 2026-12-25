import type { Context, Seat } from './rules';

/** What Hokm, Shelem and Pasur have in common. They go anticlockwise, and with four players those opposite each other are a team. */

class Refused extends Error {
  readonly reason: string;
  constructor(reason: string) {
    super(reason);
    this.reason = reason;
  }
}
export function check(condition: boolean, reason: TableRefusal): asserts condition {
  if (!condition) throw new Refused(reason);
}
export const tableRefusals = ['stale', 'notYourTurn', 'notYourCard', 'followSuit', 'trumpFirst', 'mustTake', 'badChoice'] as const;
export type TableRefusal = (typeof tableRefusals)[number];

export type TableEvent = { id: number; seat: Seat; type: 'skipped' | 'left' };

/** The part of a game that is the same in all of them. */
export type TableState = {
  seats: Seat[]; // clockwise
  gone: Seat[]; // left for good: the app plays for them
  phase: 'playing' | 'scores' | 'over';
  ready: Seat[];
  missed: Record<Seat, number>; // offline when it was their turn: the app plays for them until they are back
  events: TableEvent[];
  counter: number; // gives every turn and event its own number
  due: number | null; // when the game goes on by itself
};

export const AUTO_AFTER = 1_200;
const EVENTS_KEPT = 4;

export const newTable = (seats: Seat[]): TableState =>
  ({ seats, gone: [], phase: 'playing', ready: [], missed: {}, events: [], counter: 0, due: null });

export const nextSeat = ({ seats }: Pick<TableState, 'seats'>, seat: Seat): Seat =>
  seats[(seats.indexOf(seat) + seats.length - 1) % seats.length];

/** Everyone in the order they play, from `first` on. */
export function inOrder(table: Pick<TableState, 'seats'>, first: Seat): Seat[] {
  const order = [first];
  while (order.length < table.seats.length) order.push(nextSeat(table, order.at(-1)!));
  return order;
}

/** A side is a team of two, or a player alone. */
export const sidesOf = ({ seats }: Pick<TableState, 'seats'>): Seat[][] =>
  (seats.length === 4 ? [[seats[0], seats[2]], [seats[1], seats[3]]] : seats.map(seat => [seat]));
export const sideOf = (table: Pick<TableState, 'seats'>, seat: Seat) => sidesOf(table).findIndex(side => side.includes(seat));

export const isAuto = ({ gone, missed }: TableState, seat: Seat) => gone.includes(seat) || (missed[seat] ?? 0) > 0;

export const log = (table: TableState, type: TableEvent['type'], seat: Seat) => {
  table.events = [...table.events, { id: ++table.counter, seat, type }].slice(-EVENTS_KEPT);
};

/** Runs a change on a copy. `change` returns false if there was nothing to do. */
export function changeCopy<G>(game: G, change: (draft: G) => boolean): G | string {
  const draft = structuredClone(game);
  try {
    return change(draft) ? draft : game;
  } catch (error) {
    if (error instanceof Refused) return error.reason;
    throw error;
  }
}

/** Someone wants the next hand. True once everybody who is here does. */
export function isReady(table: TableState, { online }: Pick<Context, 'online'>) {
  const here = table.seats.filter(seat => !table.gone.includes(seat));
  return here.some(seat => table.ready.includes(seat)) && here.every(seat => table.ready.includes(seat) || !online(seat));
}

/** For good. The game is over when nobody is left to play against. */
export function leave(table: TableState, seat: Seat): boolean {
  if (table.phase === 'over' || !table.seats.includes(seat) || table.gone.includes(seat)) return false;
  table.gone.push(seat);
  delete table.missed[seat];
  log(table, 'left', seat);
  if (table.seats.length - table.gone.length < 2) {
    table.phase = 'over';
    table.due = null;
  }
  return true;
}
