import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { CardId } from '../games/cards';
import type { Game } from '../games/chinaso/engine';
import type { RoomView } from '../multiplayer/protocol';
import { PROTOCOL } from '../multiplayer/protocol';
import { loadGame, type SavedGame } from '../multiplayer/savedGame';
import { c, cs } from '../test/cards';
import { createFakeNetwork } from '../test/fakeNetwork';

const net = vi.hoisted(() => ({ current: undefined as unknown }));
const network = () => net.current as ReturnType<typeof createFakeNetwork>;
vi.mock('../multiplayer/transport', async original => ({
  ...await original<typeof import('../multiplayer/transport')>(),
  openHost: (...args: Parameters<ReturnType<typeof createFakeNetwork>['openHost']>) => network().openHost(...args),
  openGuest: (...args: Parameters<ReturnType<typeof createFakeNetwork>['openGuest']>) => network().openGuest(...args),
}));

beforeEach(() => {
  net.current = createFakeNetwork();
  window.history.replaceState(null, '', '/');
  localStorage.setItem('chinaso.language', 'en');
});

const user = userEvent.setup();
const tap = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }));
const see = (text: string | RegExp) => screen.findByText(text);
const phoneOf = (name: string) => {
  const phone = network().connect();
  act(() => phone.send({ type: 'hello', v: PROTOCOL, token: `token-${name}`, name }));
  return phone;
};
const viewOf = (phone: ReturnType<typeof phoneOf>) => phone.received.findLast(message => message.type === 'view')!.view as RoomView<'chinaso'>;

async function openRoom() {
  render(<StrictMode><App /></StrictMode>);
  await tap('Open a room');
  await user.type(screen.getByLabelText('Your name'), 'Sara');
  await tap('Open a room');
  await screen.findByText(/Seats go clockwise/);
}

/** Changes the saved game, and opens it as after a reload. */
async function playFrom(change: (game: Game, me: string, other: string) => void, players = ['Ali', 'Mina']) {
  await openRoom();
  players.forEach(phoneOf);
  await tap('Start the game');
  await see('Hand 1');
  const saved = loadGame() as SavedGame<'chinaso'>;
  const [me, other] = saved.players.map(player => player.id);
  const { hand } = saved.game!;
  hand.turn = { ...hand.turn, seat: me, drawn: null };
  hand.offer = null;
  hand.discard = [c('QD', 1)];
  change(saved.game!, me, other);
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/#/host');
  const { unmount } = render(<div />);
  unmount();
  return { saved, me, other };
}
async function resumeFrom(...args: Parameters<typeof playFrom>) {
  const { saved, me, other } = await playFrom(...args);
  // the first page has to be gone before the changed game is put in place
  const { cleanup } = await import('@testing-library/react');
  cleanup();
  window.history.replaceState(null, '', '/#/host');
  localStorage.setItem('chinaso.host.game', JSON.stringify({ ...saved, version: 2 }));
  render(<App />);
  await see(/The game is paused/);
  const phones = (args[1] ?? ['Ali', 'Mina']).map(phoneOf);
  await waitFor(() => expect(screen.queryByText(/The game is paused/)).toBeNull());
  return { me, other, phones };
}
const give = (game: Game, seat: string, cards: CardId[]) => { game.hand.hands[seat] = cards; };
const cardsInHand = () => screen.getAllByRole('button', { pressed: false }).map(button => button.getAttribute('aria-label')).filter(label => / of |joker/.test(label ?? ''));

describe('getting into a room', () => {
  it('opens a room, and shows who joins', async () => {
    await openRoom();
    expect(screen.getByRole('button', { name: 'Start the game' })).toHaveProperty('disabled', true);
    expect(screen.getByText('At least 2 players are needed.')).toBeTruthy();
    const phone = phoneOf('Ali');
    expect(await see('Ali')).toBeTruthy();
    await tap('Move Ali up');
    expect(viewOf(phone).players.map(p => p.name)).toEqual(['Ali', 'Sara']);
    await tap('Express, 5 hands');
    await tap('No limit');
    expect(viewOf(phone).options).toEqual({ express: true, claimSeconds: null });
    await tap('Remove Ali');
    expect(phone.last()).toEqual({ type: 'rejected', reason: 'removed' });
  });

  it('refuses a wrong code on the home page', async () => {
    render(<App />);
    await user.type(screen.getByLabelText('Or join with a room code'), '123 45');
    await tap('Join');
    expect((await screen.findByRole('alert')).textContent).toBe('A room code has 9 digits.');
  });

  it('joins from a link, plays, and leaves', async () => {
    let ready = false;
    const host = network().openHost({ roomId: '482913057', token: 't', reopen: false }, {
      onReady: () => { ready = true; }, onClose: () => {}, onError: () => {}, onService: () => {},
      onMessage: (connId, data) => {
        const { type, name } = data as { type: string; name: string };
        const view: RoomView = {
          kind: 'chinaso', you: 'g', paused: false, away: null, at: 0, game: null, options: { express: false, claimSeconds: 8 },
          players: [{ id: 'h', name: 'Sara', online: true, isHost: true }, { id: 'g', name, online: true, isHost: false }],
        };
        if (type === 'hello') host.send(connId, { type: 'view', v: PROTOCOL, view });
      },
    });
    await waitFor(() => expect(ready).toBe(true));
    window.history.replaceState(null, '', '/?join=482913057');
    render(<StrictMode><App /></StrictMode>);
    await user.type(await screen.findByLabelText('Your name'), 'Ali');
    await tap('Join');
    await see('Waiting for Sara to start the game.');
    await tap('Menu');
    await tap('Leave the game');
    await tap('Leave the game');
    expect((await screen.findByRole('alert')).textContent).toBe('You have left the game.');
  });

  it('is in Farsi and right to left, with Farsi digits', async () => {
    render(<App />);
    await tap('فارسی');
    expect(document.documentElement).toMatchObject({ dir: 'rtl', lang: 'fa' });
    expect(screen.getByPlaceholderText('۱۲۳ ۴۵۶ ۷۸۹')).toBeTruthy();
    await tap('باز کردن اتاق');
    await user.type(screen.getByLabelText('اسم تو'), 'سارا');
    await tap('باز کردن اتاق');
    expect(await see(/^[۰-۹]{3} [۰-۹]{3} [۰-۹]{3}$/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'منو' }));
    await tap('English');
    expect(document.documentElement.dir).toBe('ltr');
  });
});

describe('a turn, by tapping only', () => {
  const HAND = cs('7H 7S 7C 9H 9S * KD KS');

  it('draws, groups, lays down with a joker, adds to a set, and discards', async () => {
    const { me } = await resumeFrom((game, me) => {
      give(game, me, [...HAND, c('QD')]);
      game.hand.draw = cs('2C 3C 7D');
    });
    await tap('Draw from the deck');
    await see('Your 10 cards');
    for (const name of ['7 of hearts', '7 of spades', '7 of clubs']) await tap(name);
    await tap('Group');
    await see('7 more cards');
    expect(screen.getByRole('button', { name: 'Lay down' })).toHaveProperty('disabled', true);
    for (const name of ['9 of hearts', '9 of spades', 'joker']) await tap(name);
    await tap('Group');
    await tap('Lay down');
    const dialog = screen.getByRole('dialog', { name: 'Lay down these sets?' });
    expect(within(dialog).getByText(/You keep 4 cards/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Lay down' }));
    await see('Sara laid down.');

    await tap('king of diamonds');
    await see('This card fits no set. You can discard it.');
    await tap('king of diamonds');
    await tap('7 of diamonds');
    await tap(/Play on the set of you: 7 of hearts/);
    await see('Your 3 cards');
    await tap('king of spades');
    await tap('Discard');
    await see(/is playing\.$/);
    const { hand } = (loadGame() as SavedGame<'chinaso'>).game!;
    expect(hand.table.find(set => set.owner === me)!.meld.cards).toHaveLength(4);
    expect(hand.discard.at(-1)).toBe(c('KS'));
  });

  it('asks where a joker goes when it is swapped', async () => {
    await resumeFrom((game, me, other) => {
      give(game, me, cs('9H 2C QC'));
      game.hand.turn.drawn = { card: c('QC'), from: 'deck' };
      game.hand.down = [me, other];
      game.hand.table = [{ id: 1, owner: other, meld: { kind: 'straight', suit: 'hearts', low: 8, cards: cs('8H * 10H') } }];
    });
    await tap('9 of hearts');
    await tap(/Swap the joker in the set of Ali/);
    const dialog = screen.getByRole('dialog', { name: 'Where does the joker go?' });
    await user.click(within(dialog).getByRole('button', { name: 'As the jack' }));
    await waitFor(() => expect((loadGame() as SavedGame<'chinaso'>).game!.hand.table[0].meld).toMatchObject({ low: 8, cards: cs('8H 9H 10H *') }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks which end a joker takes in a new straight', async () => {
    await resumeFrom((game, me) => {
      give(game, me, cs('8H 9H * 2C 4S'));
    });
    for (const name of ['8 of hearts', '9 of hearts', 'joker']) await tap(name);
    await tap('Group');
    await tap('As the 7');
    await user.click(screen.getByRole('button', { name: /^Straight: 7.*tap to take apart$|^Straight: joker.*tap to take apart$/ }));
    await see('Your 5 cards');
  });

  it('does not bring a question back in a later turn', async () => {
    const { other, phones } = await resumeFrom((game, me, other) => {
      const third = game.seats.find(seat => seat !== me && seat !== other)!;
      game.gone = [third];
      give(game, me, cs('7H 7S 7C 9H 9S 9C 2D KD'));
      game.hand.turn.drawn = { card: c('KD'), from: 'deck' };
    }, ['Ali', 'Mina']);
    for (const name of ['7 of hearts', '7 of spades', '7 of clubs']) await tap(name);
    await tap('Group');
    for (const name of ['9 of hearts', '9 of spades', '9 of clubs']) await tap(name);
    await tap('Group');
    await tap('Lay down');
    expect(screen.getByRole('dialog')).toBeTruthy();
    // the turn goes on without this screen, as after a skip
    const table = () => viewOf(phones[0]).game!;
    act(() => screen.getAllByRole('button', { name: 'king of diamonds' })[0].click());
    act(() => screen.getByRole('button', { name: 'Discard' }).click());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(table().turn.seat).toBe(other);
    act(() => phones[0].send({ type: 'draw', turn: table().turn.id, step: table().turn.step, from: 'deck' }));
    act(() => phones[0].send({ type: 'discard', turn: table().turn.id, step: table().turn.step, card: table().cards.find(card => card !== table().turn.keep)! }));
    await tap('Draw from the deck');
    expect(await screen.findByRole('button', { name: 'Lay down' })).toHaveProperty('disabled', false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not offer to go out while others may still take the discard', async () => {
    await resumeFrom((game, me, other) => {
      const third = game.seats.find(seat => seat !== me && seat !== other)!;
      give(game, me, cs('9H'));
      game.hand.turn.drawn = { card: c('2C'), from: 'deck' };
      game.hand.down = [me, other];
      game.hand.table = [{ id: 1, owner: other, meld: { kind: 'trio', rank: 9, cards: cs('9S 9C 9D') } }];
      game.options.claimSeconds = null;
      game.hand.offer = { id: 900, card: c('QD', 1), by: other, answers: {}, passed: true, deadline: null };
      game.hand.down = [me, other].filter(seat => seat !== third);
    });
    await see('Wait until the others have answered.');
    await tap('9 of hearts');
    await see('Wait until the others have answered.');
  });

  it('goes back to the home page, and Back does not open the room again', async () => {
    render(<App />);
    await tap('Open a room');
    await user.type(await screen.findByLabelText('Your name'), 'Sara');
    await tap('Open a room');
    await tap('Menu');
    await tap('Pause or end the game');
    const pause = await screen.findByRole('button', { name: 'Pause and keep the game' });
    act(() => { pause.click(); pause.click(); });
    await see('Back to your room');
    expect(window.location.hash).not.toContain('host');
  });

  it('says which sets are missing, and lays down more than required, also later', async () => {
    await resumeFrom((game, me) => {
      give(game, me, cs('7H 7S 7C 9H 9S 9C KD KS KC 2D 3D 4D 5C 8H'));
      game.hand.turn.drawn = { card: c('2D'), from: 'deck' };
    });
    const group = async (...names: string[]) => {
      for (const name of names) await tap(name);
      await tap('Group');
    };
    await group('7 of hearts', '7 of spades', '7 of clubs');
    await see('To lay down you still need 1 three-of-a-kind.');
    await group('9 of hearts', '9 of spades', '9 of clubs');
    await group('king of diamonds', 'king of spades', 'king of clubs');
    await tap('Lay down');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lay down' }));
    await see('Your 5 cards');
    expect((loadGame() as SavedGame<'chinaso'>).game!.hand.table).toHaveLength(3);

    await group('2 of diamonds', '3 of diamonds', '4 of diamonds');
    await see('You can lay down your sets.');
    await tap('Lay down');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lay down' }));
    await see('Your 2 cards');
    expect((loadGame() as SavedGame<'chinaso'>).game!.hand.table).toHaveLength(4);
  });

  it('lets the host look up why someone can\'t join', async () => {
    await openRoom();
    await tap('Someone can\'t join?');
    expect(within(screen.getByRole('dialog', { name: 'Trouble connecting?' })).getByText(/Private Relay can block/)).toBeTruthy();
  });

  it('closes only the dialog on top with Escape', async () => {
    await resumeFrom(() => {});
    await tap('Menu');
    await tap('Someone can\'t join?');
    const help = screen.getByRole('dialog', { name: 'Trouble connecting?' });
    act(() => { help.dispatchEvent(new Event('cancel', { cancelable: true })); });
    expect(screen.queryByRole('dialog', { name: 'Trouble connecting?' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeTruthy();
  });

  it('says what is missing, not to wait, when everything is grouped but a required set is missing', async () => {
    await resumeFrom((game, me, other) => {
      give(game, me, cs('7H 7S 7C 2D 3D 4D'));
      game.options.claimSeconds = null;
      game.hand.turn.drawn = { card: c('2D'), from: 'deck' };
      game.hand.offer = { id: 900, card: c('QD', 1), by: other, answers: {}, passed: true, deadline: null };
    });
    for (const names of [['7 of hearts', '7 of spades', '7 of clubs'], ['2 of diamonds', '3 of diamonds', '4 of diamonds']]) {
      for (const name of names) await tap(name);
      await tap('Group');
    }
    await see('To lay down you still need 1 three-of-a-kind.');
  });

  it('helps a guest who can\'t connect', async () => {
    window.history.replaceState(null, '', '/?join=111222333');
    render(<App />);
    await user.type(await screen.findByLabelText('Your name'), 'Ali');
    await tap('Join');
    await screen.findByRole('alert');
    expect(screen.getByRole('region', { name: 'Trouble connecting?' })).toBeTruthy();
  });

  it('does not let the card just taken be discarded', async () => {
    await resumeFrom((game, me) => give(game, me, cs('2C 4S')));
    await tap('Take the queen of diamonds');
    await tap('queen of diamonds');
    await see(/You just took this card/);
    expect(screen.getByRole('button', { name: 'Discard' })).toHaveProperty('disabled', true);
  });

  it('sorts the hand, and moves a card', async () => {
    await resumeFrom((game, me) => give(game, me, cs('KD 2H 3S')));
    expect(cardsInHand()).toEqual(['2 of hearts', '3 of spades', 'king of diamonds']);
    await tap('By suit');
    expect(cardsInHand()).toEqual(['3 of spades', '2 of hearts', 'king of diamonds']);
    await tap('king of diamonds');
    await tap('Move the card left');
    await tap('king of diamonds');
    expect(cardsInHand()).toEqual(['3 of spades', 'king of diamonds', '2 of hearts']);
  });

  it('shows all 21 cards of a big hand', async () => {
    await resumeFrom((game, me) => give(game, me, cs('AD 2C 3S 4S 5D 5S 6D 7H 7S 7C 8S 9H 9C 10D JC QC QH KD KS KH *')));
    expect(cardsInHand()).toHaveLength(21);
  });
});

describe('when it is someone else\'s turn', () => {
  it('asks for a discard, and lets you change your mind', async () => {
    await resumeFrom((game, me, other) => {
      const third = game.seats.find(seat => seat !== me && seat !== other)!;
      game.hand.turn.seat = other;
      game.hand.offer = { id: 900, card: c('QD', 1), by: third, answers: {}, passed: false, deadline: null };
    });
    await see('Want the queen of diamonds?');
    await tap('No thanks');
    await see(/You don.t want the queen of diamonds/);
    await tap('Change');
    await tap('I want it');
    await see('You asked for the queen of diamonds.');
    expect(Object.values((loadGame() as SavedGame<'chinaso'>).game!.hand.offer!.answers)).toEqual([true]);
  });

  it('says when the game waits for your answer, also without a time limit', async () => {
    await resumeFrom((game, me, other) => {
      const third = game.seats.find(seat => seat !== me && seat !== other)!;
      game.options.claimSeconds = null;
      game.hand.turn = { ...game.hand.turn, seat: other, drawn: { card: game.hand.hands[other][0], from: 'deck' } };
      game.hand.offer = { id: 900, card: c('QD', 1), by: third, answers: {}, passed: true, deadline: null };
    });
    await see('Ali drew from the deck. Only you see your answer.');
  });

  it('lets the host decide about a player who is offline', async () => {
    const { other, phones } = await resumeFrom((game, _, ali) => { game.hand.turn.seat = ali; });
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    act(() => phones[0].drop());
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { vi.advanceTimersByTime(6000); });
    const dialog = screen.getByRole('dialog', { name: 'Ali is offline' });
    act(() => within(dialog).getByRole('button', { name: 'Keep waiting' }).click());
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { vi.advanceTimersByTime(60_000); });
    expect((loadGame() as SavedGame<'chinaso'>).game!.hand.turn.seat).toBe(other);
    act(() => screen.getByRole('button', { name: 'Skip now' }).click());
    expect((loadGame() as SavedGame<'chinaso'>).game!.hand.turn.seat).not.toBe(other);
    vi.useRealTimers();
  });

  it('asks the host before giving a seat to another phone', async () => {
    const { phones, other } = await resumeFrom(() => {});
    act(() => phones[0].drop());
    const stranger = phoneOf('Ali 2');
    act(() => stranger.send({ type: 'askSeat', seat: other }));
    await screen.findByRole('dialog', { name: 'Is this Ali?' });
    await tap('Let them in');
    expect(viewOf(stranger).you).toBe(other);
  });
});

describe('the end of a hand and of the game', () => {
  it('shows a chinaso with doubled points, then goes on when everyone is ready', async () => {
    const { me, phones } = await resumeFrom((game, me, other) => {
      const third = game.seats.find(seat => seat !== me && seat !== other)!;
      give(game, me, cs('7H 7S 7C 9H 9S 9C'));
      give(game, other, cs('KD 5S'));
      give(game, third, cs('*'));
      game.hand.turn.drawn = { card: c('9C'), from: 'deck' };
    });
    for (const name of ['7 of hearts', '7 of spades', '7 of clubs']) await tap(name);
    await tap('Group');
    for (const name of ['9 of hearts', '9 of spades', '9 of clubs']) await tap(name);
    await tap('Group');
    await tap('Lay down');
    await see(/These are all your cards/);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lay down' }));
    await see('Chinaso!');
    const rows = screen.getAllByRole('row').slice(1).map(row => row.textContent);
    expect(rows.filter(row => /\d$/.test(row))).toEqual(['Sara00', 'Ali3030', 'Mina100100']);
    expect(within(screen.getByRole('list', { name: 'Cards of Ali' })).getAllByRole('listitem')).toHaveLength(2);
    await see('Next is hand 2: 2 straights');
    await tap('I\'m ready');
    await see('Waiting for the others.');
    act(() => phones.forEach(phone => phone.send({ type: 'ready', hand: 1 })));
    await see('Hand 2');
    expect((loadGame() as SavedGame<'chinaso'>).game!.results[0].winner).toBe(me);
  });

  it('names the winner, and starts again with the same group', async () => {
    await resumeFrom((game, me, other) => {
      game.hand.number = 7;
      game.results = Array.from({ length: 6 }, (_, i) => ({ hand: i + 1, winner: other, chinaso: false, points: Object.fromEntries(game.seats.map(seat => [seat, seat === other ? 0 : 10])) }));
      for (const seat of game.seats) give(game, seat, cs('2C'));
      give(game, me, cs('KD'));
      game.hand.down = [me];
      game.hand.turn.drawn = { card: c('KD'), from: 'deck' };
    });
    await tap('king of diamonds');
    await tap('Discard');
    await see('Ali wins!');
    await tap('New game with this group');
    await see(/3 players, 2 decks/);
  });
});

describe('leaving as the host', () => {
  it('asks when the Back button is used, and keeps the game for later', async () => {
    await openRoom();
    const phone = phoneOf('Ali');
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    const dialog = await screen.findByRole('dialog', { name: 'Leave the table?' });
    await user.click(within(dialog).getByRole('button', { name: 'Pause and keep the game' }));
    await tap(/Back to your room/);
    await see(/2 players, 2 decks/);
    expect(phone.received.some(message => message.type === 'ended')).toBe(false);
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    await tap('End it for everyone');
    await see('Card games, everyone on their own phone.');
    expect(loadGame()).toBeNull();
    expect(screen.queryByText('Back to your room')).toBeNull();
  });
});

describe('playing with bots', () => {
  const begin = async () => {
    render(<StrictMode><App /></StrictMode>);
    await tap('Play with bots');
    await tap(/^Hokm/);
    await user.type(screen.getByLabelText('Your name'), 'Zal');
    await tap('Continue');
    await see('You play against bots, also without internet.');
  };

  it('needs no room, and lets you choose the bots', async () => {
    await begin();
    expect(network().rooms).toEqual([]);
    expect(screen.queryByRole('img', { name: /QR code/ })).toBeNull();
    expect(screen.queryByText('Someone can\'t join?')).toBeNull();
    expect(loadGame()!.players.map(player => player.name)).toEqual(['Zal', 'Rostam', 'Tahmineh', 'Sohrab']);
    expect(screen.queryByRole('button', { name: 'Add a bot' })).toBeNull();
    await tap('Remove Tahmineh');
    await tap('Add a bot');
    expect(loadGame()!.players.map(player => player.name)).toEqual(['Zal', 'Rostam', 'Sohrab', 'Tahmineh']);
    await tap('Start the game');
    await tap('Menu');
    expect(screen.queryByText(/Room/)).toBeNull();
    await tap('Pause or end the game');
    await see(/The bots wait for you/);
    await tap('Pause and keep the game');
    await tap(/Resume your game/);
    await screen.findByRole('button', { name: 'Menu' });
  });

  it('asks before a new game takes the place of a saved one', async () => {
    await begin();
    await tap('Menu');
    await tap('Pause or end the game');
    await tap('Pause and keep the game');
    await see(/With bots/);
    await tap('Play with bots');
    await see('Your saved game with the bots will be lost.');
    await tap('Start a new game');
    await screen.findByLabelText('Your name');
    expect(loadGame()).toBeNull();
  });
});

it('adds bots to a room', async () => {
  await openRoom();
  await tap('Add a bot');
  const ali = phoneOf('Ali');
  expect(viewOf(ali).players.map(player => player.name)).toEqual(['Sara', 'Rostam', 'Ali']);
  expect(screen.getAllByText('bot')).toHaveLength(1);
});

describe('undo', () => {
  it('puts back a discard that was just taken', async () => {
    await resumeFrom(() => {});
    await tap('Take the queen of diamonds');
    await tap('Put it back');
    await screen.findByRole('button', { name: 'Take the queen of diamonds' });
    expect(screen.queryByRole('button', { name: 'Put it back' })).toBeNull();
  });

  it('asks the others to give back your discard', async () => {
    const { phones: [ali, mina] } = await resumeFrom((game, me) => {
      give(game, me, cs('KD 4S 9C'));
      game.hand.turn.drawn = { card: c('9C'), from: 'deck' };
    });
    await tap('king of diamonds');
    await tap('Discard');
    await tap('Take it back');
    await see('Sara wants the king of diamonds back. Waiting for Ali and Mina.');
    const { undo } = viewOf(ali).game!;
    act(() => [ali, mina].forEach(phone => phone.send({ type: 'answerUndo', undo: undo!.id, agree: true })));
    await screen.findByRole('button', { name: 'king of diamonds' });
    expect(screen.queryByRole('button', { name: 'Take it back' })).toBeNull();
  });

  it('can also be asked while the next player is offline', async () => {
    const { phones: [ali] } = await resumeFrom((game, me) => {
      give(game, me, cs('KD 4S 9C'));
      game.hand.turn.drawn = { card: c('9C'), from: 'deck' };
    });
    await tap('king of diamonds');
    await tap('Discard');
    act(() => ali.drop());
    await see(/Ali is offline/);
    await screen.findByRole('button', { name: 'Take it back' });
  });

  it('lets you agree when someone else asks', async () => {
    const { phones: [ali, mina] } = await resumeFrom((game, _, other) => {
      give(game, other, cs('KD 4S 9C'));
      game.hand.turn = { ...game.hand.turn, seat: other, drawn: { card: c('9C'), from: 'deck' } };
    });
    const { turn } = viewOf(ali).game!;
    act(() => ali.send({ type: 'discard', turn: turn.id, step: turn.step, card: c('KD') }));
    expect(screen.queryByRole('button', { name: 'Take it back' })).toBeNull();
    const { undo } = viewOf(ali).game!;
    act(() => ali.send({ type: 'askUndo', undo: undo!.id }));
    const dialog = await screen.findByRole('dialog', { name: 'Give the king of diamonds back?' });
    await user.click(within(dialog).getByRole('button', { name: 'Agree' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => mina.send({ type: 'answerUndo', undo: undo!.id, agree: true }));
    expect(viewOf(ali).game!.cards).toEqual(cs('KD 4S 9C'));
  });
});
