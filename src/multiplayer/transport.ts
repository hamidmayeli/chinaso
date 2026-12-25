import type { DataConnection, Peer } from 'peerjs';
import { randomId } from './random';

/**
 * `service`: the matchmaker can't be reached; `not-found`: nobody hosts this room; `taken`: the room code is in use;
 * `unsupported`: no WebRTC.
 */
export type NetError = 'service' | 'not-found' | 'taken' | 'unsupported';

export interface HostTransport {
  send(connId: string, message: unknown): void;
  /** Closes shortly after, so that final messages get out. */
  close(connId: string): void;
  destroy(): void;
}

export interface HostHandlers {
  onReady(): void;
  onMessage(connId: string, data: unknown): void;
  onClose(connId: string): void;
  /** Whether new players can find the room. Those who are connected don't need the matchmaker. */
  onService(ok: boolean): void;
  /** The room could not be opened. Nothing else is called after this. */
  onError(error: NetError): void;
}

/** `token` is the secret that the room code was first opened with. `reopen`: keep trying to get the same code back. */
export type Room = { roomId: string; token: string; reopen: boolean };
export type OpenHost = (room: Room, handlers: HostHandlers) => HostTransport;

export interface GuestTransport {
  send(message: unknown): void;
  close(): void;
}

export interface GuestHandlers {
  onOpen(): void;
  onMessage(data: unknown): void;
  onClose(): void;
  /** The connection was never made. Nothing else is called after this. */
  onError(error: NetError): void;
}

export type OpenGuest = (roomId: string, handlers: GuestHandlers) => GuestTransport;

// The matchmaker is shared with other apps
const toPeerId = (roomId: string) => `chinaso-${roomId}`;

const PING_EVERY = 5_000;
const SILENCE_LIMIT = 15_000;
const SLEEP_LIMIT = 10_000;
const OPEN_TIMEOUT = 15_000;
/**
 * The service refuses an address that connects too often (429), and everyone in the room has the same one. So each
 * attempt in a row waits longer.
 */
const RETRY_DELAYS = [2_000, 4_000, 8_000, 15_000, 30_000];
const MAX_REOPEN_DELAY = 15_000;
const retryDelay = (attempt: number) => RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)];
const RECONNECT_TIMEOUT = 10_000;
const FLUSH_TIME = 500;
/**
 * While the service still holds the connection from before a reload, it accepts our token without ever saying "open".
 * Hanging up makes it let go of the code, so give up on such an attempt soon and try again. A connection that died
 * silently is only cleared after 90 seconds.
 */
const REOPEN_TIMEOUT = 5_000;
const REOPEN_FOR = 110_000;

const PING = { type: 'ping' };
const isPing = (data: unknown) =>
  typeof data === 'object' && data !== null && (data as { type?: unknown }).type === 'ping';

/** A check that comes late means this phone was asleep, so the silence says nothing about the other one. */
const wasAsleep = (previousCheck: number, now: number) => now - previousCheck > SLEEP_LIMIT;

export function isStale(lastSeen: number, previousCheck: number, now: number) {
  return !wasAsleep(previousCheck, now) && now - lastSeen > SILENCE_LIMIT;
}

/** A query on the home page works on any static hosting. */
export function joinUrl(roomId: string) {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin);
  url.searchParams.set('join', roomId);
  return url.href;
}

function toNetError(type: string): NetError {
  if (type === 'peer-unavailable') return 'not-found';
  if (type === 'browser-incompatible') return 'unsupported';
  if (type === 'unavailable-id') return 'taken';
  return 'service';
}

/** Browsers don't reliably notice that the other phone is gone, so both sides ping and watch for silence. */
function watch(connection: DataConnection, onSilent: () => void) {
  let lastSeen = Date.now();
  let previousCheck = lastSeen;
  const id = setInterval(() => {
    const now = Date.now();
    if (wasAsleep(previousCheck, now)) lastSeen = now;
    const stale = isStale(lastSeen, previousCheck, now);
    previousCheck = now;
    if (stale) onSilent();
    else if (connection.open) void connection.send(PING);
  }, PING_EVERY);
  return {
    seen: () => { lastSeen = Date.now(); },
    stop: () => clearInterval(id),
  };
}

export const openHost: OpenHost = ({ roomId, token, reopen }, handlers) => {
  const connections = new Map<string, { connection: DataConnection; stop: () => void }>();
  const giveUpAt = Date.now() + (reopen ? REOPEN_FOR : 0);
  let peer: Peer | undefined;
  let over = false;
  let ready = false;
  let timer: ReturnType<typeof setTimeout> | undefined; // for opening, and later for reconnecting
  let hiddenAt = Infinity;
  let attempt = 0; // failed ones in a row
  let reconnectLater: (() => void) | undefined;

  const stop = () => {
    over = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('online', reconnectSoon);
  };
  /** There is reason to think that it works again, so don't sit out a long wait. */
  const reconnectSoon = () => {
    if (over || !ready || !peer || peer.destroyed) return;
    attempt = 0;
    if (peer.disconnected) reconnectLater?.();
    else peer.disconnect(); // also a connection that hangs, or that died with the old network; this leads to reconnectLater
  };
  const fail = (error: NetError) => {
    if (over) return;
    stop();
    peer?.destroy();
    handlers.onError(error);
  };

  // The connection to the service may have died unnoticed while the phone was asleep, and then nobody could rejoin
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else {
      if (ready && Date.now() - hiddenAt > SLEEP_LIMIT && peer && !peer.disconnected && !peer.destroyed) {
        attempt = 0;
        peer.disconnect();
      }
      else if (!peer?.open) reconnectSoon();
      hiddenAt = Infinity;
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('online', reconnectSoon);

  const drop = (connId: string) => {
    const entry = connections.get(connId);
    if (!entry) return;
    connections.delete(connId);
    entry.stop();
    entry.connection.close();
    if (!over) handlers.onClose(connId);
  };

  const accept = (connection: DataConnection) => {
    const connId = connection.connectionId;
    connection.on('open', () => {
      if (over) return connection.close();
      const watcher = watch(connection, () => drop(connId));
      connections.set(connId, { connection, stop: watcher.stop });
      connection.on('data', data => {
        watcher.seen();
        if (!over && connections.has(connId) && !isPing(data)) handlers.onMessage(connId, data);
      });
    });
    connection.on('close', () => drop(connId));
    connection.on('error', () => drop(connId));
  };

  const start = (PeerClass: typeof Peer) => {
    if (over) return;
    const current = new PeerClass(toPeerId(roomId), { token });
    peer = current;
    let done = false; // this attempt has failed

    const failed = (error: NetError) => {
      if (over || ready || done) return;
      done = true;
      clearTimeout(timer);
      current.destroy();
      const delay = Math.min(retryDelay(attempt++), MAX_REOPEN_DELAY);
      if (error === 'unsupported' || Date.now() + delay >= giveUpAt) return fail(error);
      timer = setTimeout(() => start(PeerClass), delay);
    };
    timer = setTimeout(() => failed('service'), reopen ? REOPEN_TIMEOUT : OPEN_TIMEOUT);

    current.on('open', () => {
      if (over || done) return;
      clearTimeout(timer);
      attempt = 0;
      if (ready) return handlers.onService(true); // reconnected
      ready = true;
      handlers.onReady();
    });
    current.on('connection', accept);
    // once open, players stay connected without the matchmaker
    current.on('error', error => failed(toNetError(error.type)));
    current.on('disconnected', () => {
      if (over || !ready) return;
      handlers.onService(false);
      reconnectLater?.();
    });
    reconnectLater = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (over || !current.disconnected || current.destroyed) return;
        current.reconnect();
        // without an answer, hang up, which leads back here
        timer = setTimeout(() => { if (!over) current.disconnect(); }, RECONNECT_TIMEOUT);
      }, retryDelay(attempt++));
    };
  };

  import('peerjs').then(({ Peer: PeerClass }) => start(PeerClass)).catch(() => fail('service'));

  return {
    send(connId, message) {
      const connection = connections.get(connId)?.connection;
      if (!over && connection?.open) void connection.send(message);
    },
    close(connId) {
      const entry = connections.get(connId);
      if (!entry) return;
      connections.delete(connId);
      entry.stop();
      setTimeout(() => entry.connection.close(), FLUSH_TIME);
    },
    destroy() {
      if (over) return;
      stop();
      connections.forEach(entry => entry.stop());
      if (ready) setTimeout(() => peer?.destroy(), FLUSH_TIME);
      else peer?.destroy();
    },
  };
};

export const openGuest: OpenGuest = (roomId, handlers) => {
  let peer: Peer | undefined;
  let connection: DataConnection | undefined;
  let watcher: ReturnType<typeof watch> | undefined;
  let opened = false;
  let over = false;

  /** Runs `notify` unless this connection is already over. */
  const finish = (notify?: () => void, delay = 0) => {
    if (over) return;
    over = true;
    clearTimeout(openTimer);
    watcher?.stop();
    if (delay) setTimeout(() => peer?.destroy(), delay);
    else peer?.destroy();
    notify?.();
  };
  const openTimer = setTimeout(() => finish(() => handlers.onError('service')), OPEN_TIMEOUT);

  import('peerjs').then(({ Peer: PeerClass }) => {
    if (over) return;
    const current = new PeerClass(randomId(32)); // without an ID, PeerJS would ask the service for one first
    peer = current;

    current.on('open', () => {
      if (over || connection) return;
      const conn = current.connect(toPeerId(roomId), { reliable: true, serialization: 'json' });
      connection = conn;
      conn.on('open', () => {
        if (over) return;
        opened = true;
        clearTimeout(openTimer);
        watcher = watch(conn, () => finish(handlers.onClose));
        handlers.onOpen();
      });
      conn.on('data', data => {
        watcher?.seen();
        if (!over && !isPing(data)) handlers.onMessage(data);
      });
      const lost = () => finish(opened ? handlers.onClose : () => handlers.onError('service'));
      conn.on('close', lost);
      conn.on('error', lost); // PeerJS doesn't close a connection that never opened
    });
    current.on('error', error => {
      // once connected, the matchmaker is no longer needed
      if (!opened) finish(() => handlers.onError(toNetError(error.type)));
    });
  }).catch(() => finish(() => handlers.onError('service')));

  return {
    send(message) {
      if (!over && connection?.open) void connection.send(message);
    },
    close: () => finish(undefined, FLUSH_TIME),
  };
};
