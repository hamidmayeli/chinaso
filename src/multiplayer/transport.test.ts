import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isStale, joinUrl, openGuest, openHost, type HostHandlers } from './transport';

const { FakePeer, FakeConnection } = vi.hoisted(() => {
  class Emitter {
    handlers = new Map<string, ((data?: unknown) => void)[]>();
    on(event: string, handler: (data?: unknown) => void) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    }
    emit(event: string, data?: unknown) {
      this.handlers.get(event)?.forEach(handler => handler(data));
    }
  }
  class FakeConnection extends Emitter {
    connectionId = 'c1';
    open = false;
    sent: unknown[] = [];
    closed = false;
    send(data: unknown) { this.sent.push(data); }
    close() {
      if (this.closed) return;
      this.closed = true;
      this.open = false;
      this.emit('close');
    }
    ready() {
      this.open = true;
      this.emit('open');
    }
  }
  class FakePeer extends Emitter {
    static all: FakePeer[] = [];
    disconnected = false;
    destroyed = false;
    reconnects = 0;
    connections: FakeConnection[] = [];
    id: string | undefined;
    options: { token?: string } | undefined;
    constructor(id?: string, options?: { token?: string }) {
      super();
      this.id = id;
      this.options = options;
      FakePeer.all.push(this);
    }
    connect() {
      const connection = new FakeConnection();
      this.connections.push(connection);
      return connection;
    }
    disconnect() {
      if (this.disconnected) return;
      this.disconnected = true;
      this.emit('disconnected');
    }
    reconnect() {
      this.disconnected = false;
      this.reconnects++;
    }
    destroy() { this.destroyed = true; }
  }
  return { FakePeer, FakeConnection };
});
vi.mock('peerjs', () => ({ Peer: FakePeer }));

const peer = () => FakePeer.all.at(-1)!;
const loaded = async () => {
  await import('peerjs'); // the first load takes real time
  for (let i = 0; i < 20; i++) await vi.advanceTimersByTimeAsync(0);
};

beforeEach(() => {
  vi.useFakeTimers();
  FakePeer.all = [];
});
afterEach(() => { vi.useRealTimers(); });

it('treats 15 seconds of silence as offline, unless this phone was asleep', () => {
  expect(isStale(0, 10_000, 15_000)).toBe(false);
  expect(isStale(0, 15_000, 20_000)).toBe(true);
  expect(isStale(0, 15_000, 60_000)).toBe(false);
});

it('puts the code in a query on the home page', () => {
  expect(joinUrl('482913057')).toBe(`${window.location.origin}/?join=482913057`);
});

describe('the host', () => {
  const handlers = () => ({
    onReady: vi.fn(), onMessage: vi.fn(), onClose: vi.fn(), onService: vi.fn(), onError: vi.fn(),
  }) satisfies HostHandlers;
  const start = async (reopen = false) => {
    const calls = handlers();
    const transport = openHost({ roomId: '482913057', token: 'secret', reopen }, calls);
    await loaded();
    return { calls, transport };
  };

  it('opens the room under its code, with our token', async () => {
    const { calls } = await start();
    expect(peer()).toMatchObject({ id: 'chinaso-482913057', options: { token: 'secret' } });
    peer().emit('open');
    expect(calls.onReady).toHaveBeenCalledOnce();
  });

  it('reports a new code that is in use at once, but keeps trying to get its own code back', async () => {
    const first = await start();
    peer().emit('error', { type: 'unavailable-id' });
    expect(first.calls.onError).toHaveBeenCalledWith('taken');

    const { calls } = await start(true);
    peer().emit('error', { type: 'unavailable-id' });
    await vi.advanceTimersByTimeAsync(2_000);
    const second = peer();
    await vi.advanceTimersByTimeAsync(7_000); // no answer at all: hang up and try again
    expect(second.destroyed).toBe(true);
    expect(peer()).not.toBe(second);
    peer().emit('open');
    expect(calls.onReady).toHaveBeenCalledOnce();
    expect(calls.onError).not.toHaveBeenCalled();
  });

  it('gives up on its old code after two minutes', async () => {
    const { calls } = await start(true);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls.onError).toHaveBeenCalledOnce();
  });

  it('keeps players connected while the service is away, and reconnects to it', async () => {
    const { calls, transport } = await start();
    peer().emit('open');
    const guest = new FakeConnection();
    peer().emit('connection', guest);
    guest.ready();
    guest.emit('data', { type: 'hello' });
    guest.emit('data', { type: 'ping' });
    expect(calls.onMessage).toHaveBeenCalledExactlyOnceWith('c1', { type: 'hello' });

    peer().disconnect();
    expect(calls.onService).toHaveBeenLastCalledWith(false);
    transport.send('c1', 'still here');
    expect(guest.sent).toContain('still here');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(peer().reconnects).toBe(1);
    guest.emit('data', { type: 'ping' });
    await vi.advanceTimersByTimeAsync(12_000); // no answer
    expect(peer().reconnects).toBe(2);
    peer().emit('open');
    expect(calls.onService).toHaveBeenLastCalledWith(true);
    expect(calls.onReady).toHaveBeenCalledOnce();
    expect(calls.onClose).not.toHaveBeenCalled();
    transport.destroy();
  });

  it('notices a silent guest, and says nothing after it is destroyed', async () => {
    const { calls, transport } = await start();
    peer().emit('open');
    const guest = new FakeConnection();
    peer().emit('connection', guest);
    guest.ready();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(calls.onClose).toHaveBeenCalledExactlyOnceWith('c1');
    expect(guest.closed).toBe(true);
    transport.destroy();
    peer().disconnect();
    peer().emit('error', { type: 'network' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(peer().destroyed).toBe(true);
    expect(peer().reconnects).toBe(0);
    expect(calls.onError).not.toHaveBeenCalled();
  });

  it('opens nothing when it is destroyed before PeerJS has loaded', async () => {
    openHost({ roomId: '1', token: 't', reopen: false }, handlers()).destroy();
    await loaded();
    expect(FakePeer.all).toHaveLength(0);
  });
});

describe('a guest', () => {
  const start = async () => {
    const calls = { onOpen: vi.fn(), onMessage: vi.fn(), onClose: vi.fn(), onError: vi.fn() };
    const transport = openGuest('482913057', calls);
    await loaded();
    return { calls, transport };
  };

  it('connects, and hears when the host is gone', async () => {
    const { calls } = await start();
    peer().emit('open');
    const [connection] = peer().connections;
    connection.ready();
    expect(calls.onOpen).toHaveBeenCalledOnce();
    peer().emit('error', { type: 'network' }); // no longer needed
    expect(calls.onError).not.toHaveBeenCalled();
    connection.close();
    expect(calls.onClose).toHaveBeenCalledOnce();
  });

  it.each([['peer-unavailable', 'not-found'], ['network', 'service'], ['browser-incompatible', 'unsupported']])('turns %s into %s', async (type, error) => {
    const { calls } = await start();
    peer().emit('error', { type });
    expect(calls.onError).toHaveBeenCalledExactlyOnceWith(error);
  });

  it('does not wait when the phones can\'t reach each other', async () => {
    const { calls } = await start();
    peer().emit('open');
    peer().connections[0].emit('error', { type: 'negotiation-failed' });
    expect(calls.onError).toHaveBeenCalledExactlyOnceWith('service');
  });

  it('stops waiting after 15 seconds', async () => {
    const { calls } = await start();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(calls.onError).toHaveBeenCalledExactlyOnceWith('service');
    expect(peer().destroyed).toBe(true);
  });
});
