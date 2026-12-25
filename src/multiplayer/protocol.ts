import { refusals, type Options, type PlayerAction, type Refusal, type Seat } from '../game/engine';
import type { End } from '../game/sets';
import type { GameView } from '../game/view';

/** Raise this when phones with different versions of the game could no longer understand each other. */
export const PROTOCOL = 2;

export type PublicPlayer = { id: Seat; name: string; online: boolean; isHost: boolean };

/** Everything one player may know. This is all that is ever sent to their phone. */
export type RoomView = {
  you: Seat;
  players: PublicPlayer[]; // clockwise
  options: Options;
  game: GameView | null; // null in the lobby
  paused: boolean; // the host came back, and the players are still gathering
  /** The current player is offline. `skipInMs` is null while the host chooses to wait. */
  away: { seat: Seat; skipInMs: number | null; missed: number } | null;
  /** When this was true, by this phone's own clock. Phones' clocks differ, so a guest replaces it on arrival. */
  at: number;
};

export type OpenSeat = { id: Seat; name: string };

export type ClientMessage =
  | { type: 'hello'; v: number; token: string; name: string }
  | { type: 'askSeat'; seat: Seat }
  | { type: 'leave' }
  | PlayerAction;

// replaced: the same player joined from another tab; declined: the host didn't give them the seat they asked for
const rejectReasons = ['version', 'full', 'started', 'removed', 'replaced', 'declined'] as const;
export type RejectReason = (typeof rejectReasons)[number];

const actionRefusals = [...refusals, 'paused'] as const;
export type ActionRefusal = Refusal | 'paused';

export type HostMessage =
  | { type: 'view'; v: number; view: RoomView }
  | { type: 'refused'; reason: ActionRefusal }
  | { type: 'seats'; v: number; seats: OpenSeat[] } // the game has started: which player are you?
  | { type: 'rejected'; reason: RejectReason }
  | { type: 'ended' };

const MAX_SETS = 20; // players may lay down more sets than the hand requires
const MAX_CARDS = 60;

type Fields = Record<string, unknown>;
const isObject = (data: unknown): data is Fields => typeof data === 'object' && data !== null && !Array.isArray(data);
const isInteger = (value: unknown): value is number => Number.isSafeInteger(value);
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max;
const isEnd = (value: unknown): value is End => value === 'low' || value === 'high';

function parseSets(sets: unknown) {
  if (!Array.isArray(sets) || sets.length > MAX_SETS) return null;
  const parsed: { cards: number[]; end: End }[] = [];
  for (const set of sets as unknown[]) {
    if (!isObject(set) || !isEnd(set.end) || !Array.isArray(set.cards)) return null;
    if (set.cards.length > MAX_CARDS || !set.cards.every(isInteger)) return null;
    parsed.push({ cards: [...set.cards], end: set.end });
  }
  return parsed;
}

/** Guests may send anything at all. Only well-formed messages get through, without any extra fields. */
export function parseClientMessage(data: unknown): ClientMessage | null {
  if (!isObject(data)) return null;
  const { type, v, token, name, seat, turn, step, from, sets, card, set, end, offer, want, hand } = data;
  switch (type) {
    case 'hello': return isInteger(v) && isText(token, 64) && isText(name, 200) ? { type, v, token, name } : null;
    case 'askSeat': return isText(seat, 64) ? { type, seat } : null;
    case 'leave': return { type };
    case 'claim': return isInteger(offer) && typeof want === 'boolean' ? { type, offer, want } : null;
    case 'ready': return isInteger(hand) ? { type, hand } : null;
  }
  if (!isInteger(turn) || !isInteger(step)) return null;
  switch (type) {
    case 'draw': return from === 'deck' || from === 'discard' ? { type, turn, step, from } : null;
    case 'discard': return isInteger(card) ? { type, turn, step, card } : null;
    case 'play': return isInteger(card) && isInteger(set) && isEnd(end) ? { type, turn, step, card, set, end } : null;
    case 'layDown': {
      const parsed = parseSets(sets);
      return parsed && { type, turn, step, sets: parsed };
    }
    default: return null;
  }
}

/** The host is trusted to send well-formed views of its version; the guest checks `v`. */
export function parseHostMessage(data: unknown): HostMessage | null {
  if (!isObject(data)) return null;
  const { type, v, view, reason, seats } = data;
  switch (type) {
    case 'view': return isInteger(v) && isObject(view) ? { type, v, view: view as RoomView } : null;
    case 'seats': return isInteger(v) && Array.isArray(seats) ? { type, v, seats: seats as OpenSeat[] } : null;
    case 'refused': {
      const known = actionRefusals.find(r => r === reason);
      return known ? { type, reason: known } : null;
    }
    case 'rejected': {
      const known = rejectReasons.find(r => r === reason);
      return known ? { type, reason: known } : null;
    }
    case 'ended': return { type };
    default: return null;
  }
}
