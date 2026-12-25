// Phones that are connected without a network.
import type { GuestHandlers, HostHandlers, NetError, OpenGuest, OpenHost, Room } from '../multiplayer/transport';

/** Lets everything that was sent arrive. */
export const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

const copy = (data: unknown): unknown => JSON.parse(JSON.stringify(data));

type Link = { toGuest(data: unknown): void; closedByHost(): void };

export function createFakeNetwork() {
  let host: { roomId: string; handlers: HostHandlers } | undefined;
  let nextConn = 0;
  let hostError: NetError | undefined;
  let guestError: NetError | 'hangs' | undefined;
  const links = new Map<string, Link>();
  const rooms: Room[] = []; // every attempt to open one

  const openHost: OpenHost = (room, handlers) => {
    const { roomId } = room;
    rooms.push(room);
    let over = false;
    queueMicrotask(() => {
      if (over) return;
      if (hostError) {
        over = true;
        return handlers.onError(hostError);
      }
      host = { roomId, handlers };
      handlers.onReady();
    });
    const close = (connId: string) => {
      const link = links.get(connId);
      links.delete(connId);
      link?.closedByHost();
    };
    return {
      send: (connId, message) => links.get(connId)?.toGuest(copy(message)),
      close,
      destroy() {
        over = true;
        if (host?.handlers !== handlers) return;
        host = undefined;
        [...links.keys()].forEach(close);
      },
    };
  };

  const attach = (link: Link) => {
    const connId = `conn-${++nextConn}`;
    links.set(connId, link);
    return {
      connId,
      send: (data: unknown) => { if (links.has(connId)) host?.handlers.onMessage(connId, copy(data)); },
      drop: () => { if (links.delete(connId)) host?.handlers.onClose(connId); },
    };
  };

  /** A connection that a test controls directly. */
  const connect = () => {
    const received: Record<string, unknown>[] = [];
    const state = { closed: false };
    const line = attach({
      toGuest: data => received.push(data as Record<string, unknown>),
      closedByHost: () => { state.closed = true; },
    });
    return { ...line, received, state, last: () => received[received.length - 1] };
  };

  const guests = new Set<{ lose(): void }>();
  const attempts: number[] = [];
  const openGuest: OpenGuest = (roomId: string, handlers: GuestHandlers) => {
    attempts.push(Date.now());
    let over = false;
    let line: ReturnType<typeof attach> | undefined;
    const entry = {
      lose() {
        if (over) return;
        over = true;
        guests.delete(entry);
        line?.drop();
        handlers.onClose();
      },
    };
    queueMicrotask(() => {
      if (over || guestError === 'hangs') return;
      if (guestError || host?.roomId !== roomId) {
        over = true;
        return handlers.onError(guestError ?? 'not-found');
      }
      line = attach({
        toGuest: data => { if (!over) handlers.onMessage(data); },
        closedByHost: () => entry.lose(),
      });
      guests.add(entry);
      handlers.onOpen();
    });
    return {
      send: message => { if (!over) line?.send(message); },
      close() {
        if (over) return;
        over = true;
        guests.delete(entry);
        line?.drop();
      },
    };
  };

  return {
    openHost, openGuest, connect, rooms, attempts,
    failHost: (error?: NetError) => { hostError = error; },
    /** `hangs`: there is no answer at all. */
    failGuests: (error?: NetError | 'hangs') => { guestError = error; },
    /** Every guest loses its connection, as when WiFi drops. */
    loseGuests: () => [...guests].forEach(guest => guest.lose()),
  };
}
