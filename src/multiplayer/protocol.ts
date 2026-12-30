import { refusals } from '../games/chinaso/engine';
import { rulesOf, type AnyAction, type GameKind, type Games } from '../games/registry';
import { isInteger, type Seat } from '../games/rules';
import { tableRefusals } from '../games/table';

/** Raise this when phones with different versions of the game could no longer understand each other. */
export const PROTOCOL = 4;

export type PublicPlayer = { id: Seat; name: string; online: boolean; isHost: boolean; isBot?: boolean };

/** Everything one player may know. This is all that is ever sent to their phone. */
export type RoomView<K extends GameKind = GameKind> = { [Kind in K]: ViewOf<Kind> }[K];
type ViewOf<K extends GameKind> = {
  kind: K; // which game this room plays
  you: Seat;
  players: PublicPlayer[]; // clockwise
  options: Games[K]['options'];
  game: Games[K]['view'] | null; // null in the lobby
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
  | AnyAction;

// replaced: the same player joined from another tab; declined: the host didn't give them the seat they asked for
const rejectReasons = ['version', 'full', 'started', 'removed', 'replaced', 'declined'] as const;
export type RejectReason = (typeof rejectReasons)[number];

const actionRefusals = [...refusals, ...tableRefusals, 'paused'] as const;
export type ActionRefusal = (typeof actionRefusals)[number];

export type HostMessage =
  | { type: 'view'; v: number; view: RoomView }
  | { type: 'refused'; reason: ActionRefusal }
  | { type: 'seats'; v: number; seats: OpenSeat[] } // the game has started: which player are you?
  | { type: 'rejected'; reason: RejectReason }
  | { type: 'ended' };

type Fields = Record<string, unknown>;
const isObject = (data: unknown): data is Fields => typeof data === 'object' && data !== null && !Array.isArray(data);
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max;

/** Guests may send anything at all. Only well-formed messages get through, without any extra fields. */
export function parseClientMessage(data: unknown, kind: GameKind = 'chinaso'): ClientMessage | null {
  if (!isObject(data)) return null;
  const { type, v, token, name, seat } = data;
  switch (type) {
    case 'hello': return isInteger(v) && isText(token, 64) && isText(name, 200) ? { type, v, token, name } : null;
    case 'askSeat': return isText(seat, 64) ? { type, seat } : null;
    case 'leave': return { type };
    default: return rulesOf(kind).parse(data) as AnyAction | null;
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
