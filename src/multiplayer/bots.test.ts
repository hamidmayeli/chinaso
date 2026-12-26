import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES, type GameKind } from '../games/registry';
import { createFakeNetwork, settle } from '../test/fakeNetwork';
import { BOT_PAUSE, createHostSession, SKIP_AFTER, UNDO_PAUSE, type HostSession } from './hostSession';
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
const viewOf = (phone: Phone) => phone.received.findLast(message => message.type === 'view')!.view as RoomView;
const namesOf = (view: RoomView) => view.players.map(player => player.name);
const room = async (kind: GameKind) => {
  const host = track(createHostSession({ open: net.openHost, hostName: 'Sara', kind }));
  await settle();
  return { host, view: () => host.getSnapshot().view };
};
const solo = (kind: GameKind, ...bots: string[]) => {
  const host = track(createHostSession({ open: net.openHost, hostName: 'Sara', kind, solo: bots }));
  return { host, view: () => host.getSnapshot().view };
};
const turnOf = (view: RoomView) => view.game!.turn.seat;
/** Lets time pass until it is this player's turn to play a card. */
const waitForTurn = (view: () => RoomView, seat: string) => {
  for (let i = 0; turnOf(view()) !== seat || (view() as RoomView<'hokm'>).game!.winner; i++) {
    if (i > 200) throw new Error('the turn never came');
    vi.advanceTimersByTime(500);
  }
};

describe('bots in a room', () => {
  it('fill seats, up to the most that the game allows', async () => {
    const { host, view } = await room('hokm');
    const ali = joinAs('Ali');
    ['Zal', 'Zal', 'Bijan'].forEach(host.addBot);
    expect(namesOf(view())).toEqual(['Sara', 'Ali', 'Zal', 'Zal 2']);
    expect(viewOf(ali).players.map(player => player.isBot ?? false)).toEqual([false, false, true, true]);
    expect(JSON.stringify(ali.received)).not.toContain(loadGame()!.players[2].token);
  });

  it('give their seat to a person when the room is full', async () => {
    const { host, view } = await room('hokm');
    ['Zal', 'Bijan', 'Rostam'].forEach(host.addBot);
    host.movePlayer(view().players[3].id, -1);
    joinAs('Ali');
    expect(namesOf(view())).toEqual(['Sara', 'Zal', 'Rostam', 'Ali']);
    joinAs('Mina');
    joinAs('Reza');
    expect(namesOf(view())).toEqual(['Sara', 'Reza', 'Mina', 'Ali']);
    expect(joinAs('Kian').last()).toEqual({ type: 'rejected', reason: 'full' });
  });

  it('leave when the next game has fewer seats', async () => {
    const { host, view } = await room('chinaso');
    joinAs('Ali');
    ['Zal', 'Bijan', 'Rostam', 'Sohrab'].forEach(host.addBot);
    host.setKind('pasur');
    expect(namesOf(view())).toEqual(['Sara', 'Ali', 'Zal', 'Bijan']);
  });

  it('can be removed in the lobby', async () => {
    const { host, view } = await room('hokm');
    host.addBot('Zal');
    host.removePlayer(view().players[1].id);
    expect(namesOf(view())).toEqual(['Sara']);
  });

  it('take a moment for each move, one at a time', async () => {
    const { host, view } = await room('pasur');
    const ali = joinAs('Ali');
    ['Zal', 'Bijan'].forEach(host.addBot);
    host.startGame();
    const bots = view().players.slice(2).map(player => player.id);
    for (let i = 0; !bots.includes(turnOf(view())); i++) {
      const pasurView = [view(), viewOf(ali)].find(v => v.you === turnOf(view())) as RoomView<'pasur'>;
      const { cards, turn } = pasurView.game!;
      const play = (card: number, take: number[]) => {
        const action = { type: 'card', turn: turn.id, card, take } as const;
        if (pasurView.you === view().you) host.act(action);
        else ali.send(action);
      };
      cards.forEach(card => play(card, []));
      vi.advanceTimersByTime(100);
      if (turnOf(view()) === pasurView.you) return; // everything takes something; another deal will do
      if (i > 3) throw new Error('no turn for a bot');
    }
    const before = turnOf(view());
    vi.advanceTimersByTime(BOT_PAUSE.min - 200);
    expect(turnOf(view())).toBe(before);
    vi.advanceTimersByTime(BOT_PAUSE.max);
    expect((view() as RoomView<'pasur'>).game!.players.find(player => player.id === before)!.cards).toBe(3);
  });

  it('are never away, and nobody can ask for their seat', async () => {
    const { host, view } = await room('hokm');
    const ali = joinAs('Ali');
    ['Zal', 'Bijan'].forEach(host.addBot);
    host.startGame();
    expect(joinAs('Mina').last()).toEqual({ type: 'rejected', reason: 'started' });
    const { token } = loadGame()!.players[2];
    expect(joinAs(token).last()).toEqual({ type: 'rejected', reason: 'started' });
    ali.drop();
    const mina = joinAs('Mina');
    expect(mina.last()).toMatchObject({ type: 'seats', seats: [{ name: 'Ali' }] });
    // with only bots left, it is this phone that is offline
    const [me, away] = view().players;
    for (let i = 0; turnOf(view()) !== away.id; i++) {
      if (i > 200) throw new Error('the turn never came');
      const { hand, turn, legal } = (view() as RoomView<'hokm'>).game!;
      if (turn.seat === me.id) host.act(hand.stage === 'trump' ? { type: 'trump', turn: turn.id, suit: 'hearts' } : { type: 'card', turn: turn.id, card: legal[0] });
      vi.advanceTimersByTime(500);
    }
    vi.advanceTimersByTime(SKIP_AFTER * 3);
    expect(view().away).toMatchObject({ skipInMs: null });
  });

  it('wait while the game is paused, and go on when the people are back', async () => {
    const { host } = await room('hokm');
    joinAs('Ali');
    ['Zal', 'Bijan'].forEach(host.addBot);
    host.startGame();
    host.close();
    const again = track(createHostSession({ open: net.openHost, saved: loadGame()! }));
    await settle();
    const { view } = again.getSnapshot();
    expect(view.paused).toBe(true);
    expect(view.players.map(player => player.online)).toEqual([true, false, true, true]);
    const { counter } = loadGame()!.game!;
    vi.advanceTimersByTime(20_000);
    expect(loadGame()!.game!.counter).toBe(counter);
    joinAs('Ali');
    expect(again.getSnapshot().view.paused).toBe(false);
  });

  it('do not wait for ever for an answer of the only guest, who is offline', async () => {
    const { host, view } = await room('chinaso');
    const ali = joinAs('Ali');
    ['Zal', 'Bijan'].forEach(host.addBot);
    host.setOptions({ chinaso: { express: false, claimSeconds: null } });
    host.startGame();
    const guest = view().players[1].id;
    ali.drop();
    const chinasoGame = () => (view() as RoomView<'chinaso'>).game!;
    let last = -1;
    let since = 0;
    for (let i = 0; i < 300 && chinasoGame().phase === 'playing' && turnOf(view()) !== guest; i++) {
      const { offer, turn, cards } = chinasoGame();
      if (turn.id !== last) [last, since] = [turn.id, i];
      expect(i - since).toBeLessThan(20);
      if (offer?.canClaim && offer.answer === null) host.act({ type: 'claim', offer: offer.id, want: false });
      else if (turn.seat === view().you) {
        const at = { turn: turn.id, step: turn.step };
        if (!turn.hasDrawn) host.act({ type: 'draw', ...at, from: 'deck' });
        else if (!offer) host.act({ type: 'discard', ...at, card: cards.find(card => card !== turn.keep)! });
      }
      vi.advanceTimersByTime(1_000);
    }
    if (chinasoGame().phase === 'scores') return; // with a rare deal a bot wins before that
    expect(turnOf(view())).toBe(guest); // their own turn does wait
    vi.advanceTimersByTime(SKIP_AFTER * 2);
    expect(turnOf(view())).toBe(guest);
  });

  it('answer at once when a discard is offered to everyone', async () => {
    const { host, view } = await room('chinaso');
    ['Zal', 'Bijan', 'Rostam', 'Sohrab'].forEach(host.addBot);
    host.setOptions({ chinaso: { express: false, claimSeconds: null } });
    host.startGame();
    const me = view().you;
    const chinasoGame = () => (view() as RoomView<'chinaso'>).game!;
    for (let i = 0; i < 400 && chinasoGame().phase === 'playing'; i++) {
      const { offer, turn, canDrawFromDeck, cards } = chinasoGame();
      if (offer?.canClaim && offer.answer === null) host.act({ type: 'claim', offer: offer.id, want: false });
      else if (turn.seat === me) {
        const at = { turn: turn.id, step: turn.step };
        if (!turn.hasDrawn) host.act({ type: 'draw', ...at, from: canDrawFromDeck ? 'deck' : 'discard' });
        else if (!offer) host.act({ type: 'discard', ...at, card: cards.find(card => card !== turn.keep)! });
      }
      vi.advanceTimersByTime(BOT_PAUSE.max);
    }
    expect(chinasoGame().phase).toBe('scores');
    vi.advanceTimersByTime(BOT_PAUSE.max);
    expect(chinasoGame().players.filter(player => player.ready)).toHaveLength(4);
    host.act({ type: 'ready', hand: 1 });
    expect(chinasoGame().hand.number).toBe(2);
  }, 20_000);
});

describe('taking back a discard among bots', () => {
  /** Plays until this person has just discarded. */
  const discardOnce = (host: HostSession, view: () => RoomView) => {
    const chinasoGame = () => (view() as RoomView<'chinaso'>).game!;
    for (let i = 0; i < 100; i++) {
      const { offer, turn, cards } = chinasoGame();
      if (offer?.canClaim && offer.answer === null) host.act({ type: 'claim', offer: offer.id, want: false });
      else if (turn.seat === view().you) {
        const at = { turn: turn.id, step: turn.step };
        if (!turn.hasDrawn) host.act({ type: 'draw', ...at, from: 'deck' });
        else if (!offer) {
          host.act({ type: 'discard', ...at, card: cards[0] });
          return cards;
        }
      }
      vi.advanceTimersByTime(300);
    }
    throw new Error('never came to a discard');
  };
  const askUndo = (host: HostSession, view: () => RoomView) => host.act({ type: 'askUndo', undo: (view() as RoomView<'chinaso'>).game!.undo!.id });

  it('always works, and there is time for it', () => {
    const { host, view } = solo('chinaso', 'Zal', 'Bijan', 'Rostam');
    host.startGame();
    const cards = discardOnce(host, view);
    vi.advanceTimersByTime(BOT_PAUSE.min + UNDO_PAUSE - 100);
    askUndo(host, view);
    vi.advanceTimersByTime(BOT_PAUSE.max);
    const { game } = view() as RoomView<'chinaso'>;
    expect(game!.cards).toEqual(cards);
    expect(game).toMatchObject({ undo: null, turn: { seat: view().you, hasDrawn: true } });
  });

  it('does not make the host decide again about someone who is away', async () => {
    const { host, view } = await room('chinaso');
    const [ali, mina] = [joinAs('Ali'), joinAs('Mina')];
    host.startGame();
    const at = (seat: string) => ({ [view().you]: host, [viewOf(ali).you]: ali, [viewOf(mina).you]: mina })[seat];
    const move = (seat: string, action: object) => {
      const who = at(seat);
      if (who === host) host.act(action as never);
      else (who as Phone).send(action);
    };
    const gameFor = (seat: string) => ([view(), viewOf(ali), viewOf(mina)].find(v => v.you === seat) as RoomView<'chinaso'>).game!;
    // until Ali has discarded, and Mina is next
    for (let i = 0; turnOf(view()) !== viewOf(mina).you || !gameFor(viewOf(ali).you).undo; i++) {
      if (i > 60) throw new Error('never came to it');
      const seat = turnOf(view());
      const { turn, offer } = gameFor(seat);
      const now = { turn: turn.id, step: turn.step };
      if (!turn.hasDrawn) move(seat, { type: 'draw', ...now, from: 'deck' });
      else if (offer) view().players.filter(({ id }) => gameFor(id).offer?.canClaim).forEach(({ id }) => move(id, { type: 'claim', offer: offer.id, want: false }));
      else move(seat, { type: 'discard', ...now, card: gameFor(seat).cards[0] });
    }
    mina.drop();
    host.keepWaiting();
    vi.advanceTimersByTime(6_000);
    const { undo, turn } = gameFor(viewOf(ali).you);
    ali.send({ type: 'askUndo', undo: undo!.id });
    expect(view().away).toBeNull();
    host.act({ type: 'answerUndo', undo: undo!.id, agree: false });
    expect(view().away).toMatchObject({ skipInMs: null });
    vi.advanceTimersByTime(SKIP_AFTER * 2);
    expect((view() as RoomView<'chinaso'>).game!.turn.id).toBe(turn.id);
  });

  it('is over once the bot after you has drawn', () => {
    const { host, view } = solo('chinaso', 'Zal', 'Bijan', 'Rostam');
    host.startGame();
    discardOnce(host, view);
    vi.advanceTimersByTime(BOT_PAUSE.max + UNDO_PAUSE);
    expect((view() as RoomView<'chinaso'>).game!.undo).toBeNull();
  });

  it('needs the people too, who see nothing of it before it is asked', async () => {
    const { host, view } = await room('chinaso');
    const ali = joinAs('Ali');
    ['Zal', 'Bijan'].forEach(host.addBot);
    host.movePlayer(view().players[1].id, 1);
    host.movePlayer(view().players[2].id, 1); // Ali comes last, so there is time
    host.setOptions({ chinaso: { express: false, claimSeconds: 5 } });
    host.startGame();
    const guest = () => (viewOf(ali) as RoomView<'chinaso'>).game!;
    const playGuest = setInterval(() => {
      const { offer, turn, cards } = guest();
      if (offer?.canClaim && offer.answer === null) ali.send({ type: 'claim', offer: offer.id, want: false });
      else if (turn.seat === viewOf(ali).you) ali.send(turn.hasDrawn ? { type: 'discard', turn: turn.id, step: turn.step, card: cards[0] } : { type: 'draw', turn: turn.id, step: turn.step, from: 'deck' });
    }, 200);
    const cards = discardOnce(host, view);
    clearInterval(playGuest);
    expect(guest().undo).toBeNull();
    askUndo(host, view);
    vi.advanceTimersByTime(BOT_PAUSE.max);
    expect(guest().undo).toMatchObject({ seat: view().you, waitingFor: [viewOf(ali).you] });
    expect(view().away).toBeNull();
    ali.send({ type: 'answerUndo', undo: guest().undo!.id, agree: true });
    expect((view() as RoomView<'chinaso'>).game!.cards).toEqual(cards);
    expect(JSON.stringify(ali.received)).not.toContain('"before"');
  });
});

describe('alone with bots', () => {
  it('needs no network at all', () => {
    const { host, view } = solo('hokm', 'Zal', 'Bijan', 'Rostam');
    expect(host.getSnapshot()).toMatchObject({ status: 'open', isSolo: true, joinable: true });
    host.startGame();
    waitForTurn(view, view().you);
    expect(net.rooms).toEqual([]);
  });

  it('goes on after a reload', () => {
    const { host, view } = solo('hokm', 'Zal', 'Bijan', 'Rostam');
    host.startGame();
    const { cards } = (view() as RoomView<'hokm'>).game!;
    host.close();
    const again = track(createHostSession({ open: net.openHost, saved: loadGame()! }));
    const after = again.getSnapshot();
    expect(after).toMatchObject({ status: 'open', isSolo: true });
    expect(after.view.paused).toBe(false);
    expect((after.view as RoomView<'hokm'>).game!.cards).toEqual(cards);
    waitForTurn(() => again.getSnapshot().view, view().you);
    expect(net.rooms).toEqual([]);
  });

  it('opens again after the page was away for a moment', () => {
    const { host, view } = solo('pasur', 'Zal');
    host.close();
    host.open();
    host.startGame();
    expect(host.getSnapshot().status).toBe('open');
    expect(view().game).not.toBeNull();
  });

  it('has a table for every game', () => {
    for (const kind of ['chinaso', 'hokm', 'shelem', 'pasur'] as const) {
      const { host, view } = solo(kind, 'Zal', 'Bijan', 'Rostam');
      expect(view().players.length).toBeLessThanOrEqual(RULES[kind].players.max);
      host.startGame();
      vi.advanceTimersByTime(5_000);
      expect(view().game).not.toBeNull();
      host.end();
      expect(loadGame()).toBeNull();
    }
  });
});
