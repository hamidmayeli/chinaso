import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HokmGame, HokmAction } from '../games/hokm/engine';
import { choices, type PasurGame } from '../games/pasur/engine';
import { RULES, type GameKind } from '../games/registry';
import { AUTO_AFTER } from '../games/table';
import { COLLECT_AFTER } from '../games/tricks';
import { createFakeNetwork, settle } from '../test/fakeNetwork';
import { createHostSession, SKIP_AFTER, type HostSession } from './hostSession';
import { PROTOCOL, type RoomView } from './protocol';
import { loadGame } from './savedGame';

/** Rooms with more than one game to choose from, and a game of Hokm in such a room. */
let net: ReturnType<typeof createFakeNetwork>;
let open: HostSession[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  net = createFakeNetwork();
});
afterEach(() => {
  open.forEach(session => session.close());
  open = [];
  vi.useRealTimers();
});

const track = (session: HostSession) => {
  open.push(session);
  session.open();
  return session;
};
const joinAs = (token: string) => {
  const phone = net.connect();
  phone.send({ type: 'hello', v: PROTOCOL, token, name: token });
  return phone;
};
type Phone = ReturnType<typeof joinAs>;
const viewOf = (phone: Phone) => phone.received.findLast(message => message.type === 'view')!.view as RoomView<'hokm'>;
const saved = () => loadGame()!.game as HokmGame;

async function room(kind: GameKind, ...tokens: string[]) {
  const host = track(createHostSession({ open: net.openHost, hostName: 'Sara', kind }));
  await settle();
  const phones = tokens.map(joinAs);
  return { host, phones, view: () => host.getSnapshot().view as RoomView<'hokm'> };
}

async function hokmGame(...tokens: string[]) {
  const { host, phones, view } = await room('hokm', ...tokens);
  host.startGame();
  const act = (seat: string, action: HokmAction) => {
    const phone = phones.find(p => viewOf(p).you === seat);
    if (phone) phone.send(action);
    else host.act(action);
  };
  /** Whoever's turn it is makes the simplest allowed move. */
  const move = () => {
    const { hand } = saved();
    const { id: turn, seat } = hand.turn;
    if (hand.stage === 'trump') return act(seat, { type: 'trump', turn, suit: 'hearts' });
    const own = [view(), ...phones.map(viewOf)].find(v => v.you === seat)!;
    act(seat, { type: 'card', turn, card: own.game!.legal[0] });
  };
  return { host, phones, view, act, move };
}

describe('choosing the game', () => {
  it('keeps the players, and shows guests which game it is', async () => {
    const { host, phones: [ali], view } = await room('chinaso', 'Ali');
    host.setKind('hokm');
    expect(viewOf(ali)).toMatchObject({ kind: 'hokm', options: RULES.hokm.defaultOptions });
    expect(view().players.map(p => p.name)).toEqual(['Sara', 'Ali']);
    expect(loadGame()).toMatchObject({ kind: 'hokm' });
  });

  it('keeps the options of each game', async () => {
    const { host, view } = await room('hokm', 'Ali');
    host.setOptions({ hokm: { target: 5 } });
    host.setKind('chinaso');
    host.setKind('hokm');
    expect(view().options).toEqual({ target: 5 });
  });

  it('is not possible during a game', async () => {
    const { host, view } = await hokmGame('Ali');
    host.setKind('chinaso');
    expect(view().kind).toBe('hokm');
  });

  it('starts no game with too many players', async () => {
    const { host, view } = await room('chinaso', 'a', 'b', 'c', 'd');
    host.setKind('hokm');
    host.startGame();
    expect(view().game).toBeNull();
    host.removePlayer(view().players[4].id);
    host.startGame();
    expect(view().game).not.toBeNull();
  });

  it('lets nobody in beyond the most players of the game', async () => {
    const { host } = await room('hokm', 'a', 'b', 'c');
    expect(joinAs('late').last()).toEqual({ type: 'rejected', reason: 'full' });
    host.setKind('chinaso');
    expect(viewOf(joinAs('later')).players).toHaveLength(5);
  });

  it('opens a room that was saved when there was only Chinaso', async () => {
    const { host, view } = await room('chinaso', 'Ali');
    host.setOptions({ chinaso: { ...RULES.chinaso.defaultOptions, express: true } });
    host.startGame();
    host.close();
    const { kind, options, ...rest } = JSON.parse(localStorage.getItem('chinaso.host.game')!);
    expect(kind).toBe('chinaso');
    localStorage.setItem('chinaso.host.game', JSON.stringify({ ...rest, options: options.chinaso, version: 1 }));
    const again = track(createHostSession({ open: net.openHost, saved: loadGame()! }));
    expect(again.getSnapshot().view).toMatchObject({ kind: 'chinaso', options: { express: true }, game: { cards: (view() as unknown as RoomView<'chinaso'>).game!.cards } });
  });
});

describe('a game of Hokm', () => {
  it('never sends anyone the cards of another player', async () => {
    const { phones, move, view } = await hokmGame('a', 'b', 'c');
    for (let i = 0; i < 4; i++) move();
    const { hand } = saved();
    const all = [view(), ...phones.map(viewOf)];
    for (const { you, game } of all) {
      expect(game!.cards.toSorted()).toEqual(hand.hands[you].toSorted());
      const sent = JSON.stringify(game);
      expect(sent).not.toContain('hands');
      const others = Object.entries(hand.hands).filter(([seat]) => seat !== you).flatMap(([, cards]) => cards);
      expect(game!.legal.filter(card => others.includes(card))).toEqual([]);
      expect(sent).not.toContain(JSON.stringify(hand.hands[Object.keys(hand.hands).find(seat => seat !== you)!]));
    }
  });

  it('clears a trick away by itself, also after the host\'s phone reloaded', async () => {
    const { host, move } = await hokmGame('a', 'b', 'c');
    for (let i = 0; i < 5; i++) move();
    expect(saved().hand.trick).toHaveLength(4);
    host.close();
    const again = track(createHostSession({ open: net.openHost, saved: loadGame()! }));
    await settle();
    expect(again.getSnapshot().view.paused).toBe(true);
    ['a', 'b', 'c'].forEach(joinAs);
    expect(again.getSnapshot().view.paused).toBe(false);
    vi.advanceTimersByTime(COLLECT_AFTER + 50);
    expect(saved().hand.trick).toHaveLength(0);
  });

  it('plays for someone who stays offline, until they are back', async () => {
    const { phones, move } = await hokmGame('a', 'b', 'c');
    const { you } = viewOf(phones[0]);
    for (let i = 0; saved().hand.turn.seat !== you || saved().hand.stage !== 'play'; i++) {
      if (i > 20) throw new Error('the turn never came');
      move();
      vi.advanceTimersByTime(COLLECT_AFTER + 50);
    }
    const before = saved().hand.hands[you].length;
    phones[0].drop();
    vi.advanceTimersByTime(SKIP_AFTER - 100);
    expect(saved().hand.hands[you]).toHaveLength(before);
    vi.advanceTimersByTime(200 + AUTO_AFTER);
    expect(saved().hand.hands[you]).toHaveLength(before - 1);
    expect(saved().gone).toEqual([]);
    const back = joinAs('a');
    expect(viewOf(back).you).toBe(you);
    expect(saved().missed[you]).toBeUndefined();
  });

  it('lets the host play for the only other player, who is offline', async () => {
    const { host, phones, move, view } = await hokmGame('a');
    if (saved().hand.turn.seat === view().you) {
      move();
      host.act({ type: 'throw', turn: saved().hand.turn.id, cards: view().game!.cards.slice(0, 3) });
    }
    const { turn } = saved().hand;
    phones[0].drop();
    // it may as well be the host who lost the connection
    vi.advanceTimersByTime(10 * SKIP_AFTER);
    expect(saved().hand.turn).toEqual(turn);
    expect(view().away).toMatchObject({ seat: turn.seat, skipInMs: null });
    host.skipNow();
    expect(saved().hand.turn).not.toEqual(turn);
  });

  it('goes on without someone who leaves', async () => {
    const { phones, move } = await hokmGame('a', 'b', 'c');
    move();
    const { you } = viewOf(phones[0]);
    phones[0].send({ type: 'leave' });
    expect(saved()).toMatchObject({ gone: [you], phase: 'playing' });
    for (let i = 0; i < 40 && saved().phase === 'playing'; i++) {
      if (saved().hand.turn.seat !== you && saved().hand.trick.length < 4) move();
      vi.advanceTimersByTime(COLLECT_AFTER + AUTO_AFTER);
    }
    expect(saved().hand.hands[you].length).toBeLessThan(8);
  });

  it('refuses what is not allowed, and says why', async () => {
    const { phones, move } = await hokmGame('a', 'b', 'c');
    move();
    const { hand } = saved();
    const guest = phones.find(p => viewOf(p).you !== hand.turn.seat)!;
    guest.send({ type: 'card', turn: hand.turn.id, card: viewOf(guest).game!.cards[0] });
    expect(guest.last()).toEqual({ type: 'refused', reason: 'notYourTurn' });
  });
});

describe('a game of Pasur in a room', () => {
  it('is played by guests, and nobody gets the cards of another player', async () => {
    const { host, phones: [ali], view } = await room('pasur', 'Ali');
    host.startGame();
    await settle();
    const game = () => loadGame()!.game as PasurGame;
    const own = () => [view(), viewOf(ali)] as unknown as RoomView<'pasur'>[];
    for (let i = 0; i < 8; i++) {
      const { hands, turn, table } = game().hand;
      for (const { you, game: mine } of own()) expect(mine!.cards).toEqual(hands[you]);
      const hidden = [...game().hand.stock, ...hands[own()[0].you]];
      const sent = own()[1].game!;
      expect([...sent.cards, ...sent.table].filter(card => hidden.includes(card))).toEqual([]);
      expect(sent).not.toHaveProperty('hand.stock');
      const [card] = hands[turn.seat];
      const action = { type: 'card', turn: turn.id, card, take: choices(card, table)[0] ?? [] } as const;
      if (turn.seat === own()[1].you) ali.send(action);
      else host.act(action);
      await settle();
      expect(own()[1].game!.taking?.card).toBe(action.take.length > 0 ? card : undefined);
      vi.advanceTimersByTime(COLLECT_AFTER + 10);
      await settle();
      expect(game().hand.taking).toBeNull();
    }
    expect(game().hand.deal).toBe(2);
  });
});
