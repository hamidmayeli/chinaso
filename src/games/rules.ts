import type { Random } from '../game/deal';

/** A player's ID. */
export type Seat = string;

/** What the room needs to know of any game. */
export type BaseGame = {
  seats: Seat[]; // clockwise
  gone: Seat[]; // left for good
  phase: 'playing' | 'scores' | 'over';
  hand: { number: number };
  missed: Record<Seat, number>;
};

/** Things that only the host's phone does. */
export type SystemAction =
  | { type: 'tick' }
  | { type: 'skip'; turn: number }
  | { type: 'remove'; seat: Seat }
  | { type: 'back'; seat: Seat }
  | { type: 'restartClock' } // after a time in which nobody could play
  | { type: 'nextHand' };

export type Context = { now: number; random: Random; online(seat: Seat): boolean };

/** A game that can be played in a room. Every function is pure, and `apply` leaves the given state untouched. */
export interface Rules<G extends BaseGame, O, A, V> {
  players: { min: number; max: number };
  defaultOptions: O;
  start(seats: Seat[], options: O, context: Pick<Context, 'random' | 'now'>): G;
  /** The new state, the same object if nothing changed, or why it isn't allowed. */
  apply(game: G, action: SystemAction, context: Context): G;
  apply(game: G, action: A, context: Context, seat: Seat): G | string;
  /** Everything one player may know. This is all that ever leaves the host's phone. */
  viewFor(game: G, you: Seat, now: number): V;
  /** Whom everyone waits for, if the room should watch whether they are online. */
  turn(game: G): { id: number; seat: Seat } | null;
  /** When a `tick` is due. */
  deadline(game: G): number | null;
  /** Who could still ask to undo what they did last, if bots should leave them some time for it. */
  undoable?(game: G): Seat | null;
  /** A guest's message as an action, without any extra fields. Null if it isn't one. */
  parse(data: Record<string, unknown>): A | null;
}

export const isInteger = (value: unknown): value is number => Number.isSafeInteger(value);
