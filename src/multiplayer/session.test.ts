import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerAction } from '../games/chinaso/engine';
import type { GameView } from '../games/chinaso/view';
import { createFakeNetwork, settle } from '../test/fakeNetwork';
import { createGuestSession, lastRoom, savedName } from './guestSession';
import { createHostSession, DROP_GRACE, SKIP_AFTER, type HostSession } from './hostSession';
import { PROTOCOL, type RoomView } from './protocol';
import { loadGame } from './savedGame';

let net: ReturnType<typeof createFakeNetwork>;
let open: HostSession[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  net = createFakeNetwork();
});
afterEach(() => {
  open.forEach(session => session.close());
  open = [];
  setHidden(false);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const track = (session: HostSession) => {
  open.push(session);
  session.open();
  return session;
};
const newHost = () => track(createHostSession({ open: net.openHost, hostName: 'Sara' }));
const resume = () => track(createHostSession({ open: net.openHost, saved: loadGame()! }));

type Phone = ReturnType<typeof net.connect>;
const hello = (token: string, name = token) => ({ type: 'hello', v: PROTOCOL, token, name });
const joinAs = (token: string, name = token) => {
  const phone = net.connect();
  phone.send(hello(token, name));
  return phone;
};
const viewOf = (phone: Phone) => phone.received.findLast(message => message.type === 'view')!.view as RoomView<'chinaso'>;
const gameOf = (phone: Phone) => viewOf(phone).game!;
const at = ({ turn }: GameView) => ({ turn: turn.id, step: turn.step });

let hidden = false;
function setHidden(next: boolean) {
  if (hidden === next) return;
  hidden = next;
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(next ? 'hidden' : 'visible');
  document.dispatchEvent(new Event('visibilitychange'));
}
/** The phone sleeps: time passes, but no timer runs. */
const sleep = (ms: number) => {
  setHidden(true);
  vi.setSystemTime(Date.now() + ms);
  setHidden(false);
};

/** A started game with a phone for every guest. */
async function start(...tokens: string[]) {
  const host = newHost();
  await settle();
  const phones = Object.fromEntries(tokens.map(token => [token, joinAs(token, `Name ${token.at(-1)}`)]));
  host.startGame();
  const ids = Object.fromEntries(tokens.map(token => [token, viewOf(phones[token]).you]));
  const hostId = host.getSnapshot().view.you;
  const view = () => host.getSnapshot().view as RoomView<'chinaso'>;
  const act = (seat: string, action: PlayerAction) => {
    const token = tokens.find(t => ids[t] === seat);
    if (token) phones[token].send(action);
    else host.act(action);
  };
  /** The current player draws, everyone declines, and any allowed card is discarded. */
  const playTurn = () => {
    const seat = view().game!.turn.seat;
    act(seat, { type: 'draw', ...at(view().game!), from: 'deck' });
    const { offer } = view().game!;
    if (offer) for (const player of view().players) act(player.id, { type: 'claim', offer: offer.id, want: false });
    const mine = seat === hostId ? view().game! : gameOf(phones[tokens.find(t => ids[t] === seat)!]);
    act(seat, { type: 'discard', ...at(mine), card: mine.cards[0] });
  };
  const playUntil = (seat: string) => {
    for (let i = 0; view().game!.turn.seat !== seat; i++) {
      if (i > 20) throw new Error(`the turn never came: ${JSON.stringify(host.getSnapshot().refusal)}`);
      playTurn();
    }
  };
  return { host, phones, ids, hostId, view, act, playTurn, playUntil };
}

describe('joining', () => {
  it('fills the lobby, and gives every phone its own view', async () => {
    const host = newHost();
    expect(host.getSnapshot().status).toBe('opening');
    await settle();
    expect(host.getSnapshot().status).toBe('open');
    const ali = joinAs('t1', 'Ali');
    const ali2 = joinAs('t2', 'ali');
    expect(viewOf(ali).players.map(p => p.name)).toEqual(['Sara', 'Ali', 'ali 2']);
    expect(viewOf(ali).you).not.toBe(viewOf(ali2).you);
  });

  it('takes a new code when the first is in use, but keeps the code of an open room', async () => {
    net.failHost('taken');
    const host = newHost();
    await Promise.resolve();
    net.failHost();
    await settle();
    expect(host.getSnapshot()).toMatchObject({ status: 'open', roomId: net.rooms.at(-1)!.roomId });
    expect(new Set(net.rooms.map(room => room.roomId)).size).toBeGreaterThan(1);
  });

  it('refuses other versions and an eleventh player', async () => {
    newHost();
    await settle();
    const old = net.connect();
    old.send({ ...hello('old'), v: PROTOCOL + 1 });
    expect(old.last()).toEqual({ type: 'rejected', reason: 'version' });
    expect(old.state.closed).toBe(true);
    for (let i = 0; i < 9; i++) joinAs(`t${i}`);
    expect(joinAs('late').last()).toEqual({ type: 'rejected', reason: 'full' });
  });

  it('lets the host arrange and remove players in the lobby', async () => {
    const host = newHost();
    await settle();
    const a = joinAs('a');
    joinAs('b');
    host.movePlayer(viewOf(a).you, 1);
    expect(viewOf(a).players.map(p => p.name)).toEqual(['Sara', 'b', 'a']);
    host.removePlayer(viewOf(a).you);
    expect(a.last()).toEqual({ type: 'rejected', reason: 'removed' });
    expect(joinAs('a').last()).toEqual({ type: 'rejected', reason: 'removed' });
  });

  it('closes a connection that keeps sending rubbish', async () => {
    newHost();
    await settle();
    const phone = joinAs('a');
    for (let i = 0; i < 30; i++) phone.send({ type: 'rubbish' });
    expect(phone.state.closed).toBe(true);
  });
});

describe('playing', () => {
  it('applies the requests of the right player only', async () => {
    const { phones, ids, view, playUntil } = await start('a', 'b');
    playUntil(ids.a);
    phones.b.send({ type: 'draw', ...at(gameOf(phones.b)), from: 'deck' });
    expect(phones.b.last()).toEqual({ type: 'refused', reason: 'notYourTurn' });
    const request = { type: 'draw', ...at(gameOf(phones.a)), from: 'deck' };
    phones.a.send(request);
    expect(gameOf(phones.a).cards).toHaveLength(10);
    phones.a.send(request);
    expect(phones.a.last()).toEqual({ type: 'refused', reason: 'stale' });
    expect(view().game!.turn.seat).toBe(ids.a);
  });

  it('never sends a token or a hidden card', async () => {
    const { host, phones, playTurn } = await start('secret-a', 'secret-b');
    for (let i = 0; i < 6; i++) playTurn();
    const tokens = [...loadGame()!.players.map(player => player.token), loadGame()!.peerToken];
    const { game } = loadGame()!;
    for (const phone of Object.values(phones)) {
      const sent = JSON.stringify(phone.received);
      expect(tokens.filter(token => sent.includes(token))).toEqual([]);
      const { you } = viewOf(phone);
      expect(gameOf(phone).cards).toEqual(game!.hand.hands[you]);
      expect(Object.keys(gameOf(phone))).not.toContain('hands');
      expect(sent).not.toMatch(/"draw":|"hands":|"aside":|"answers":/);
    }
    expect(JSON.stringify(host.getSnapshot())).not.toContain('secret');
  });

  it('gives a claim to the only one who wants it when the time is up', async () => {
    const { phones, ids, hostId, view, act, playUntil } = await start('a', 'b', 'c');
    playUntil(hostId);
    act(hostId, { type: 'draw', ...at(view().game!), from: 'deck' });
    const { offer } = view().game!;
    phones.b.send({ type: 'claim', offer: offer!.id, want: true });
    vi.advanceTimersByTime(7900);
    expect(view().game!.offer).not.toBeNull();
    vi.advanceTimersByTime(200);
    expect(view().game!.offer).toBeNull();
    expect(gameOf(phones.b).cards).toContain(offer!.card);
    expect(viewOf(phones.a).game!.players.find(p => p.id === ids.b)!.cards).toBe(10);
  });

  it('gives everyone the full time again when the host\'s phone slept through a claim', async () => {
    const { hostId, view, act, playUntil } = await start('a', 'b');
    playUntil(hostId);
    act(hostId, { type: 'draw', ...at(view().game!), from: 'deck' });
    sleep(60_000);
    expect(view().game!.offer).toMatchObject({ remainingMs: 8000 });
    vi.advanceTimersByTime(8100);
    expect(view().game!.offer).toBeNull();
  });
});

describe('players who go offline', () => {
  it('waits 30 seconds, skips, and removes them at the third missed turn', async () => {
    const { phones, ids, view, playUntil } = await start('a', 'b');
    playUntil(ids.a);
    phones.a.drop();
    expect(view().away).toEqual({ seat: ids.a, skipInMs: SKIP_AFTER, missed: 0 });
    vi.advanceTimersByTime(SKIP_AFTER - 100);
    expect(view().game!.turn.seat).toBe(ids.a);
    vi.advanceTimersByTime(200);
    expect(view().game!.turn.seat).not.toBe(ids.a);
    for (const missed of [1, 2]) {
      playUntil(ids.a);
      expect(view().away).toMatchObject({ missed });
      vi.advanceTimersByTime(SKIP_AFTER + 100);
    }
    expect(view().game!.players.find(p => p.id === ids.a)!.gone).toBe(true);
    expect(joinAs('a').last()).toEqual({ type: 'rejected', reason: 'removed' });
  });

  it('gives the seat and hand back, and forgets the missed turns', async () => {
    const { phones, ids, view, playUntil } = await start('a', 'b');
    playUntil(ids.a);
    const { cards } = gameOf(phones.a);
    phones.a.drop();
    vi.advanceTimersByTime(SKIP_AFTER + 100);
    const back = joinAs('a', 'another name');
    expect(viewOf(back).you).toBe(ids.a);
    expect(gameOf(back).cards).toEqual(cards);
    expect(viewOf(back).players).toHaveLength(3);
    phones.a = back;
    playUntil(ids.a);
    back.drop();
    expect(view().away).toMatchObject({ missed: 0 });
  });

  it('lets a newer tab take over', async () => {
    const { phones, ids } = await start('a', 'b');
    const second = joinAs('a');
    expect(phones.a.last()).toEqual({ type: 'rejected', reason: 'replaced' });
    expect(viewOf(second)).toMatchObject({ you: ids.a });
    expect(viewOf(second).players.find(p => p.id === ids.a)!.online).toBe(true);
  });

  it('lets the host wait, or skip at once', async () => {
    const { host, phones, ids, view, playUntil } = await start('a', 'b');
    playUntil(ids.a);
    phones.a.drop();
    host.keepWaiting();
    vi.advanceTimersByTime(10 * SKIP_AFTER);
    expect(view()).toMatchObject({ away: { seat: ids.a, skipInMs: null } });
    expect(view().game!.turn.seat).toBe(ids.a);
    host.skipNow();
    expect(view().game!.turn.seat).not.toBe(ids.a);
  });

  it('skips nobody while the host\'s phone has lost everyone', async () => {
    const { phones, ids, view, playUntil } = await start('a', 'b');
    playUntil(ids.a);
    phones.a.drop();
    phones.b.drop();
    vi.advanceTimersByTime(10 * SKIP_AFTER);
    expect(view().game!.turn.seat).toBe(ids.a);
    joinAs('b');
    expect(view().away!.skipInMs).toBe(SKIP_AFTER);
  });

  it('skips nobody for the time that the host\'s phone slept', async () => {
    const { phones, ids, view, playUntil } = await start('a', 'b');
    playUntil(ids.a);
    phones.a.drop();
    sleep(120_000);
    vi.advanceTimersByTime(SKIP_AFTER - 1000);
    expect(view().game!.turn.seat).toBe(ids.a);
  });

  it('puts the hand of someone who leaves aside, and ends the game when one is left', async () => {
    const { host, phones, ids, view } = await start('a', 'b');
    phones.a.send({ type: 'leave' });
    expect(view().game!.players.find(p => p.id === ids.a)).toMatchObject({ gone: true, cards: 0 });
    host.removePlayer(ids.b);
    expect(view().game!.phase).toBe('over');
    host.newGame();
    expect(view()).toMatchObject({ game: null, players: [{ name: 'Sara' }] });
    expect(viewOf(joinAs('a')).players).toHaveLength(2); // welcome again
  });
});

describe('seat recovery', () => {
  it('gives an offline seat to a new phone only if the host agrees', async () => {
    const { host, phones, ids } = await start('a', 'b');
    expect(joinAs('new').last()).toEqual({ type: 'rejected', reason: 'started' });
    const { cards } = gameOf(phones.a);
    phones.a.drop();
    const stranger = joinAs('new', 'Ali on a new phone');
    expect(stranger.last()).toEqual({ type: 'seats', v: PROTOCOL, seats: [{ id: ids.a, name: 'Name a' }] });
    stranger.send({ type: 'askSeat', seat: ids.b }); // b is online
    expect(host.getSnapshot().requests).toEqual([]);
    stranger.send({ type: 'askSeat', seat: ids.a });
    expect(host.getSnapshot().requests).toEqual([{ connId: stranger.connId, name: 'Ali on a new phone', seat: ids.a }]);
    expect(stranger.received.some(message => message.type === 'view')).toBe(false);
    host.answerRequest(stranger.connId, true);
    expect(gameOf(stranger).cards).toEqual(cards);
    expect(host.getSnapshot().requests).toEqual([]);
    expect(joinAs('a').last()).toEqual({ type: 'rejected', reason: 'started' }); // the old token is worth nothing now
  });

  it('turns a stranger away', async () => {
    const { host, phones, ids } = await start('a', 'b');
    phones.a.drop();
    const stranger = joinAs('new');
    stranger.send({ type: 'askSeat', seat: ids.a });
    host.answerRequest(stranger.connId, false);
    expect(stranger.last()).toEqual({ type: 'rejected', reason: 'declined' });
  });
});

describe('people who come and go', () => {
  it('starts no hand and settles no claim while the host is cut off from everyone', async () => {
    const { phones, hostId, view, act, playUntil } = await start('a', 'b');
    playUntil(hostId);
    act(hostId, { type: 'draw', ...at(view().game!), from: 'deck' });
    phones.a.drop();
    phones.b.drop();
    vi.advanceTimersByTime(DROP_GRACE + 100);
    expect(view().game!.offer).not.toBeNull();
    vi.advanceTimersByTime(8000); // only the usual time ends it
    expect(view().game!.offer).toBeNull();
  });

  it('settles a claim without someone who stays away', async () => {
    const { phones, ids, hostId, view, act, playUntil } = await start('a', 'b', 'c');
    playUntil(hostId);
    act(hostId, { type: 'draw', ...at(view().game!), from: 'deck' });
    const { offer } = view().game!;
    for (const token of ['a', 'b', 'c']) {
      if (offer!.by === ids[token]) continue;
      if (!phones.gone) {
        phones.gone = phones[token];
        phones[token].drop();
      } else act(ids[token], { type: 'claim', offer: offer!.id, want: false });
    }
    expect(view().game!.offer).not.toBeNull();
    vi.advanceTimersByTime(DROP_GRACE + 100);
    expect(view().game!.offer).toBeNull();
  });

  it('keeps the list of free seats up to date', async () => {
    const { host, phones, ids } = await start('a', 'b');
    phones.a.drop();
    const stranger = joinAs('new');
    phones.b.drop();
    expect(stranger.last()).toMatchObject({ type: 'seats', seats: [{ id: ids.a }, { id: ids.b }] });
    stranger.send({ type: 'askSeat', seat: ids.a });
    joinAs('a'); // the real one is back
    expect(host.getSnapshot().requests).toEqual([]);
    expect(stranger.last()).toMatchObject({ type: 'seats', seats: [{ id: ids.b }] });
    stranger.send({ type: 'askSeat', seat: ids.a });
    expect(stranger.last()).toMatchObject({ type: 'seats', seats: [{ id: ids.b }] });
    joinAs('b');
    expect(stranger.last()).toEqual({ type: 'rejected', reason: 'started' });
  });

  it('leaves out whoever left after the final scores, and lets waiting strangers in', async () => {
    const { host, phones, ids } = await start('a', 'b', 'c', 'd');
    for (const token of ['a', 'b', 'c']) host.removePlayer(ids[token]);
    expect((host.getSnapshot().view as RoomView<'chinaso'>).game!.phase).toBe('playing');
    host.newGame(); // not before the end
    expect(host.getSnapshot().view.game).not.toBeNull();
    phones.d.drop();
    const stranger = joinAs('new', 'New');
    joinAs('d').send({ type: 'leave' });
    expect((host.getSnapshot().view as RoomView<'chinaso'>).game!.phase).toBe('over');
    expect(stranger.last()).toEqual({ type: 'rejected', reason: 'started' });
    host.newGame();
    expect(host.getSnapshot().view.players.map(p => p.name)).toEqual(['Sara']);
  });

  it('forgets players who leave or are removed when the game is over', async () => {
    const { host, phones, ids } = await start('a', 'b', 'c');
    host.close();
    const saved = loadGame()!;
    saved.game!.phase = 'over';
    localStorage.setItem('chinaso.host.game', JSON.stringify({ ...saved, version: 1 }));
    const next = resume();
    await settle();
    phones.a = joinAs('a');
    phones.b = joinAs('b');
    joinAs('c');
    phones.a.send({ type: 'leave' });
    next.removePlayer(ids.b);
    expect(phones.b.last()).toEqual({ type: 'rejected', reason: 'removed' });
    next.newGame();
    expect(next.getSnapshot().view.players.map(p => p.name)).toEqual(['Sara', 'Name c']);
  });
});

describe('resuming on the host\'s phone', () => {
  it('reopens the same room with the same game after a crash, and waits for the players', async () => {
    const { host, phones, ids, playTurn, playUntil } = await start('a', 'b');
    playTurn();
    playUntil(ids.a);
    phones.a.send({ type: 'draw', ...at(gameOf(phones.a)), from: 'deck' });
    const { roomId, view } = host.getSnapshot();
    const before = { cards: gameOf(phones.a).cards, host: view.game!.cards };
    const saved = localStorage.getItem('chinaso.host.game')!;
    host.close(); // a crash would leave the same saved game behind
    expect(localStorage.getItem('chinaso.host.game')).toBe(saved);

    const next = resume();
    await settle();
    expect(net.rooms.at(-1)).toMatchObject({ roomId, token: net.rooms[0].token, reopen: true });
    expect(next.getSnapshot()).toMatchObject({ status: 'open', roomId, view: { paused: true, game: { cards: before.host } } });
    vi.advanceTimersByTime(10 * SKIP_AFTER); // nobody is skipped meanwhile
    const a = joinAs('a');
    expect(gameOf(a).cards).toEqual(before.cards);
    expect(gameOf(a).turn).toMatchObject({ seat: ids.a, hasDrawn: true });
    a.send({ type: 'discard', ...at(gameOf(a)), card: before.cards[0] });
    expect(a.last()).toEqual({ type: 'refused', reason: 'paused' });
    joinAs('b');
    expect(viewOf(a).paused).toBe(false); // everyone is back
  });

  it('can go on without someone', async () => {
    const { host } = await start('a', 'b');
    host.close();
    const next = resume();
    await settle();
    joinAs('a');
    next.continueGame();
    expect(next.getSnapshot().view.paused).toBe(false);
  });

  it('keeps the lobby too, and forgets a room that was ended', async () => {
    const host = newHost();
    await settle();
    const a = joinAs('a');
    expect(loadGame()).toMatchObject({ game: null, players: [{ name: 'Sara' }, { name: 'a' }] });
    host.end();
    expect(a.last()).toEqual({ type: 'ended' });
    expect(loadGame()).toBeNull();
  });

  it('makes the older tab stop without ending the game', async () => {
    const { host, phones } = await start('a', 'b');
    const next = resume();
    window.dispatchEvent(new StorageEvent('storage', { key: 'chinaso.host.owner' }));
    await settle();
    expect(host.getSnapshot().status).toBe('replaced');
    expect(phones.a.received.some(message => message.type === 'ended')).toBe(false);
    expect(next.getSnapshot().status).toBe('open');
    host.end(); // the old tab can no longer do any harm
    expect(loadGame()).not.toBeNull();
  });

  it('starts from the newest state, not from what this tab loaded earlier', async () => {
    const { host, playTurn, view } = await start('a', 'b');
    const stale = loadGame()!;
    playTurn();
    playTurn();
    const { turn } = view().game!;
    const next = track(createHostSession({ open: net.openHost, saved: stale }));
    await settle();
    expect((next.getSnapshot().view as RoomView<'chinaso'>).game!.turn.id).toBe(turn.id);
    window.dispatchEvent(new StorageEvent('storage'));
    host.open(); // the older tab can't take it back
    host.useNewCode();
    await settle();
    expect(host.getSnapshot().status).toBe('replaced');
    expect(next.getSnapshot().status).toBe('open');
  });

  it('stops an older tab that wakes up after the game was ended elsewhere', async () => {
    const { host, phones } = await start('a', 'b');
    const next = resume();
    await settle();
    next.end();
    host.end();
    expect(phones.a.received.some(message => message.type === 'ended')).toBe(false);
    setHidden(true);
    setHidden(false);
    expect(host.getSnapshot().status).toBe('replaced');
    expect(loadGame()).toBeNull();
  });

  it('has saved every change before any player sees it', async () => {
    const { phones, ids, playUntil } = await start('a', 'b');
    playUntil(ids.a);
    let savedAtSend: number | undefined;
    const push = phones.a.received.push.bind(phones.a.received);
    phones.a.received.push = (...messages) => {
      savedAtSend ??= loadGame()!.game!.hand.hands[ids.a].length;
      return push(...messages);
    };
    phones.a.send({ type: 'draw', ...at(gameOf(phones.a)), from: 'deck' });
    expect(savedAtSend).toBe(10);
  });

  it('waits for the players on the scores too', async () => {
    const { host } = await start('a', 'b');
    host.close();
    const saved = loadGame()!;
    saved.game!.phase = 'scores';
    localStorage.setItem('chinaso.host.game', JSON.stringify({ ...saved, version: 1 }));
    const next = resume();
    await settle();
    const ready = { type: 'ready', hand: 1 } as const;
    next.act(ready);
    expect(next.getSnapshot()).toMatchObject({ refusal: { reason: 'paused' }, view: { paused: true, game: { phase: 'scores' } } });
    const a = joinAs('a');
    joinAs('b');
    next.act(ready);
    a.drop();
    expect((next.getSnapshot().view as RoomView<'chinaso'>).game!.phase).toBe('scores'); // b isn't ready yet
  });

  it('settles a claim without those who are still away, also without a time limit', async () => {
    const host = newHost();
    await settle();
    const [a, b] = [joinAs('a'), joinAs('b')];
    host.setOptions({ chinaso: { express: false, claimSeconds: null } });
    host.startGame();
    const me = host.getSnapshot().view.you;
    const game = () => (host.getSnapshot().view as RoomView<'chinaso'>).game!;
    for (let i = 0; game().turn.seat !== me && i < 3; i++) {
      const phone = game().turn.seat === viewOf(a).you ? a : b;
      phone.send({ type: 'draw', ...at(gameOf(phone)), from: 'discard' });
      phone.send({ type: 'discard', ...at(gameOf(phone)), card: gameOf(phone).cards[0] });
    }
    host.act({ type: 'draw', ...at(game()), from: 'deck' });
    expect(game().offer).not.toBeNull();
    host.close();
    const next = resume();
    await settle();
    next.continueGame();
    expect((next.getSnapshot().view as RoomView<'chinaso'>).game!.offer).not.toBeNull(); // cut off: nobody is here at all
    joinAs('a').send({ type: 'claim', offer: game().offer!.id, want: false });
    expect((next.getSnapshot().view as RoomView<'chinaso'>).game!.offer).toBeNull();
  });

  it('says so when the browser can\'t save', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    const host = newHost();
    await settle();
    expect(host.getSnapshot()).toMatchObject({ status: 'open', saved: false });
  });

  it('can move to a new code when the old one is lost', async () => {
    const { host } = await start('a', 'b');
    const { roomId } = host.getSnapshot();
    host.close();
    net.failHost('taken');
    const next = resume();
    await settle();
    expect(next.getSnapshot()).toMatchObject({ status: 'taken', roomId });
    net.failHost();
    next.useNewCode();
    await settle();
    expect(next.getSnapshot()).toMatchObject({ status: 'open', view: { paused: true } });
    expect(next.getSnapshot().roomId).not.toBe(roomId);
  });

  it('is safe to open, close and open again, as React does in development', async () => {
    const host = newHost();
    host.close();
    host.open();
    await settle();
    expect(host.getSnapshot().status).toBe('open');
    expect(viewOf(joinAs('a')).players).toHaveLength(2);
  });
});

describe('a guest\'s phone', () => {
  const guest = (roomId: string, name = 'Ali') => createGuestSession({ roomId, name, open: net.openGuest });

  it('joins, and gets the same seat back after losing the connection', async () => {
    const host = newHost();
    await settle();
    const { roomId } = host.getSnapshot();
    const session = guest(roomId);
    session.start();
    await settle();
    expect(session.getSnapshot()).toMatchObject({ status: 'joined', view: { players: [{}, { name: 'Ali' }] } });
    expect(savedName(roomId)).toBe('Ali');
    net.loseGuests();
    expect(session.getSnapshot()).toMatchObject({ status: 'reconnecting', view: { players: [{}, {}] } });
    vi.advanceTimersByTime(1000);
    await settle();
    expect(session.getSnapshot().status).toBe('joined');
    expect(host.getSnapshot().view.players).toHaveLength(2);
    session.close();
  });

  it.each(['service', 'hangs'] as const)('joins again at once when the network is back (%s)', async problem => {
    const host = newHost();
    await settle();
    const session = guest(host.getSnapshot().roomId);
    session.start();
    await settle();
    net.failGuests(problem);
    net.loseGuests();
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(1000);
      await settle();
    }
    net.failGuests();
    expect(session.getSnapshot().status).toBe('reconnecting');
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(session.getSnapshot().status).toBe('joined');
    session.close();
  });

  it('retries with growing delays, then gives up until asked', async () => {
    const host = newHost();
    await settle();
    const session = guest(host.getSnapshot().roomId);
    session.start();
    await settle();
    net.failGuests('not-found');
    net.loseGuests();
    for (let i = 0; i < 130; i++) {
      vi.advanceTimersByTime(1000);
      await settle();
    }
    expect(session.getSnapshot().status).toBe('lost');
    const gaps = net.attempts.slice(2).map((time, i) => time - net.attempts[i + 1]);
    expect(gaps.slice(0, 5)).toEqual([2000, 4000, 8000, 15000, 15000]);
    net.failGuests();
    session.retry();
    await settle();
    expect(session.getSnapshot().status).toBe('joined');
    session.close();
  });

  it('reconnects at once after a long lock', async () => {
    const host = newHost();
    await settle();
    const session = guest(host.getSnapshot().roomId);
    session.start();
    await settle();
    const { length } = net.attempts;
    sleep(5_000);
    expect(net.attempts).toHaveLength(length);
    sleep(60_000);
    await settle();
    expect(net.attempts).toHaveLength(length + 1);
    expect(session.getSnapshot().status).toBe('joined');
    session.close();
  });

  it('starts afresh when it was locked in the middle of an attempt', async () => {
    const host = newHost();
    await settle();
    const session = guest(host.getSnapshot().roomId);
    session.start();
    await settle();
    net.loseGuests();
    vi.advanceTimersByTime(1000); // an attempt is under way
    sleep(180_000);
    await settle();
    expect(session.getSnapshot().status).toBe('joined');
    session.close();
  });

  it('is safe to start, close and start again', async () => {
    const host = newHost();
    await settle();
    const session = guest(host.getSnapshot().roomId);
    session.start();
    session.close();
    session.start();
    await settle();
    expect(session.getSnapshot().status).toBe('joined');
    expect(host.getSnapshot().view.players).toHaveLength(2);
    expect(lastRoom()?.roomId).toBe(host.getSnapshot().roomId);
    session.leave();
    expect(lastRoom()).toBeNull();
  });

  it('says when there is no such room', async () => {
    const session = guest('999999999');
    session.start();
    await settle();
    expect(session.getSnapshot().status).toBe('not-found');
    expect(savedName('999999999')).toBeNull();
  });

  it('plays through its session, and hears why something is refused', async () => {
    const host = newHost();
    await settle();
    const session = guest(host.getSnapshot().roomId);
    session.start();
    await settle();
    host.startGame();
    session.act({ type: 'discard', turn: 0, step: 0, card: 1 });
    expect(session.getSnapshot().refusal).not.toBeNull();
    session.leave();
    expect(session.getSnapshot().status).toBe('left');
    expect((host.getSnapshot().view as RoomView<'chinaso'>).game!.phase).toBe('over');
  });
});
