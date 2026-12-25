import type { AnyAction } from '../games/registry';
import type { Seat } from '../games/rules';
import { parseHostMessage, PROTOCOL, type ActionRefusal, type ClientMessage, type OpenSeat, type RejectReason, type RoomView } from './protocol';
import { randomId } from './random';
import type { GuestTransport, NetError, OpenGuest } from './transport';

/**
 * `choosing`: the game has started, and this phone isn't known; `asking`: the host has to agree to the chosen seat;
 * `lost`: gave up reconnecting; `left`: by choice.
 */
export type GuestStatus =
  | 'connecting' | 'joined' | 'reconnecting' | 'choosing' | 'asking' | 'lost' | 'left' | 'ended' | RejectReason | NetError;

export type GuestSnapshot = {
  status: GuestStatus;
  view: RoomView | null; // the last one stays while reconnecting
  seats: OpenSeat[];
  /** Why the last action was not allowed. A new object each time. */
  refusal: { reason: ActionRefusal } | null;
};

export interface GuestSession {
  subscribe(listener: () => void): () => void;
  /** The same object until something changes. */
  getSnapshot(): GuestSnapshot;
  /** Connects. Also works again after `close`. */
  start(): void;
  act(action: AnyAction): void;
  askSeat(seat: Seat): void;
  retry(): void;
  /** Gives up the seat. */
  leave(): void;
  /** Disconnects but keeps the seat, for when the page goes away. */
  close(): void;
}

const PREFIX = 'chinaso.room.';
const MAX_ROOMS = 5;
const DELAYS = [1_000, 2_000, 4_000, 8_000, 15_000];
const GIVE_UP_AFTER = 120_000;
const LONG_LOCK = 10_000; // the host drops a silent phone after 15 s

type Identity = { token: string; name: string; at: number };

function read(key: string): Identity | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Identity> | null;
    return typeof saved?.token === 'string' && typeof saved.name === 'string'
      ? { token: saved.token, name: saved.name, at: Number(saved.at) || 0 }
      : null;
  } catch {
    return null; // blocked or damaged
  }
}

/** The room that this phone was in most recently, if that was today or so. */
export function lastRoom(): { roomId: string; at: number } | null {
  try {
    const rooms = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
      .filter(key => key.startsWith(PREFIX))
      .map(key => ({ roomId: key.slice(PREFIX.length), at: read(key)?.at ?? 0 }))
      .sort((a, b) => b.at - a.at);
    return rooms.length > 0 && Date.now() - rooms[0].at < 24 * 3_600_000 ? rooms[0] : null;
  } catch {
    return null;
  }
}

/** After leaving, or when the room is gone. */
export function forgetRoom(roomId: string) {
  try {
    localStorage.removeItem(PREFIX + roomId);
  } catch {
    // nothing was kept
  }
}

export const savedName = (roomId: string) => read(PREFIX + roomId)?.name ?? null;

function remember(roomId: string, identity: Identity) {
  try {
    localStorage.setItem(PREFIX + roomId, JSON.stringify(identity));
    Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
      .filter(key => key.startsWith(PREFIX))
      .sort((a, b) => (read(b)?.at ?? 0) - (read(a)?.at ?? 0))
      .slice(MAX_ROOMS)
      .forEach(key => localStorage.removeItem(key));
  } catch {
    // the seat is only kept until this page closes
  }
}

export function createGuestSession({ roomId, name, open }: { roomId: string; name: string; open: OpenGuest }): GuestSession {
  const saved = read(PREFIX + roomId);
  const token = saved?.token ?? randomId(32);
  let hasJoined = saved !== null; // now or before

  let snapshot: GuestSnapshot = { status: 'connecting', view: null, seats: [], refusal: null };
  let transport: GuestTransport | null = null; // null between attempts
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;
  let giveUpAt = 0;
  let hiddenAt = Infinity;
  const listeners = new Set<() => void>();

  const set = (changes: Partial<GuestSnapshot>) => {
    snapshot = { ...snapshot, ...changes };
    listeners.forEach(listener => listener());
  };
  const send = (message: ClientMessage) => transport?.send(message);

  const stop = () => {
    clearTimeout(retryTimer);
    const old = transport;
    transport = null;
    old?.close();
  };
  const finish = (status: GuestStatus) => {
    stop();
    set({ status });
  };

  const connect = () => {
    clearTimeout(retryTimer);
    let current: GuestTransport | null = null;
    // a connection that was replaced or closed has nothing more to say
    const isCurrent = () => current !== null && transport === current;

    current = open(roomId, {
      onOpen() {
        if (isCurrent()) send({ type: 'hello', v: PROTOCOL, token, name });
      },
      onMessage(data) {
        const message = isCurrent() ? parseHostMessage(data) : null;
        switch (message?.type) {
          case 'view':
            if (message.v !== PROTOCOL) return finish('version');
            if (snapshot.status !== 'joined') remember(roomId, { token, name, at: Date.now() });
            hasJoined = true;
            return set({ status: 'joined', view: { ...message.view, at: Date.now() } });
          case 'seats':
            if (message.v !== PROTOCOL) return finish('version');
            hasJoined = true; // the room exists, so keep trying if the connection drops
            return set({ status: 'choosing', seats: message.seats });
          case 'refused': return set({ refusal: { reason: message.reason } });
          case 'rejected':
            // with a new token they can join again, if the host agrees
            if (message.reason === 'removed') forgetRoom(roomId);
            return finish(message.reason);
          case 'ended':
            forgetRoom(roomId);
            return finish('ended');
        }
      },
      onClose() {
        if (isCurrent()) reconnect();
      },
      onError(error) {
        if (!isCurrent()) return;
        // the room did exist, so the host may only be away for a moment
        if (hasJoined && error !== 'unsupported') reconnect();
        else finish(error);
      },
    });
    transport = current;
  };

  const reconnect = () => {
    transport = null;
    const now = Date.now();
    if (snapshot.status !== 'reconnecting') {
      attempt = 0;
      giveUpAt = now + GIVE_UP_AFTER;
      set({ status: 'reconnecting' });
    }
    const delay = DELAYS[Math.min(attempt++, DELAYS.length - 1)];
    if (now + delay > giveUpAt) set({ status: 'lost' });
    else retryTimer = setTimeout(connect, delay);
  };

  const start = () => {
    stop();
    attempt = 0;
    giveUpAt = Date.now() + GIVE_UP_AFTER;
    set({ status: snapshot.view ? 'reconnecting' : 'connecting' });
    connect();
  };

  // A locked phone's timers stand still and its connection dies unnoticed, so start afresh when it is unlocked
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      return;
    }
    const longLock = Date.now() - hiddenAt > LONG_LOCK;
    hiddenAt = Infinity;
    const { status } = snapshot;
    const waiting = status === 'reconnecting' || status === 'lost'; // an attempt under way may well hang
    const inUse = status === 'joined' || status === 'connecting' || status === 'reconnecting' || status === 'choosing' || status === 'asking';
    if (waiting || (inUse && longLock)) start();
  };

  // no need to sit out a long wait when the network is back
  const onOnline = () => {
    if (snapshot.status === 'reconnecting' || snapshot.status === 'lost') start();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => snapshot,
    start() {
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('online', onOnline);
      start();
    },
    act: action => send(action),
    askSeat(seat) {
      send({ type: 'askSeat', seat });
      set({ status: 'asking' });
    },
    retry: start,
    leave() {
      send({ type: 'leave' });
      forgetRoom(roomId);
      finish('left');
    },
    close() {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      stop();
    },
  };
}
