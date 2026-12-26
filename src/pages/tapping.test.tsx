import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES, rulesOf, type GameKind } from '../games/registry';
import type { HokmGame } from '../games/hokm/engine';
import type { PasurGame } from '../games/pasur/engine';
import type { BaseGame } from '../games/rules';
import type { ShelemGame } from '../games/shelem/engine';
import LanguageProvider from '../i18n/LanguageProvider';
import type { RoomView } from '../multiplayer/protocol';
import { c, cs, seeded } from '../test/cards';
import type { RoomProps } from './game/types';
import { SCREENS } from './screens';
import { isPlayed, usePull } from './tricks/usePull';

beforeEach(() => localStorage.setItem('chinaso.language', 'en'));

const SEATS = ['me', 'ali', 'mina', 'reza'];
const turn = { id: 1, seat: 'me' };
const hands = { me: cs('KS 4H'), ali: cs('5H 6H'), mina: cs('7H 8H'), reza: cs('9H 10H') };
const start = (kind: GameKind) => rulesOf(kind).start(SEATS, RULES[kind].defaultOptions, { random: seeded(1), now: 0 });

function show(kind: GameKind, game: BaseGame) {
  const act = vi.fn();
  const view = {
    kind, you: 'me', paused: false, away: null, at: Date.now(), options: RULES[kind].defaultOptions,
    players: SEATS.map(id => ({ id, name: id, online: true, isHost: id === 'me' })), game: rulesOf(kind).viewFor(game, 'me', Date.now()),
  } as RoomView;
  const Table = SCREENS[kind].Table as React.ComponentType<RoomProps & { game: unknown }>;
  render(<LanguageProvider><Table view={view} game={view.game} roomId="" act={act} refusal={null} onLeave={() => {}} /></LanguageProvider>);
  return act;
}
const tables: [GameKind, string, () => BaseGame][] = [
  ['hokm', 'Play', () => {
    const game = start('hokm') as HokmGame;
    return { ...game, hand: { ...game.hand, stage: 'play', trump: 'clubs', hands, turn } } as HokmGame;
  }],
  ['shelem', 'Play', () => {
    const game = start('shelem') as ShelemGame;
    return { ...game, hand: { ...game.hand, stage: 'play', trump: 'clubs', bidder: 'me', bids: { me: 100 }, tricks: [0, 0], taken: [0, 0], hands, turn: { ...turn, place: 'me' } } } as ShelemGame;
  }],
  ['pasur', 'Take', () => {
    const game = start('pasur') as PasurGame;
    return { ...game, hand: { ...game.hand, table: cs('KH 2D'), hands, turn } };
  }],
];

describe('tapping a card a second time', () => {
  it.each(tables)('puts it back in %s, and only the button plays it', async (kind, button, game) => {
    const act = show(kind, game());
    const card = screen.getByRole('button', { name: 'king of spades' });
    await userEvent.dblClick(card);
    expect(card.getAttribute('aria-pressed')).toBe('false');
    expect(act).not.toHaveBeenCalled();
    await userEvent.click(card);
    expect(card.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: button }));
    expect(act).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: 'card', card: c('KS') }));
  });
});

describe('pulling a card', () => {
  const up = { x: 0, y: -300 };
  it('plays it far enough towards the middle, or with a flick', () => {
    expect(isPlayed({ x: 0, y: -80 }, up, 0)).toBe(true);
    expect(isPlayed({ x: 0, y: -40 }, up, 0)).toBe(false);
    expect(isPlayed({ x: 5, y: -40 }, up, 0.8)).toBe(true);
    expect(isPlayed({ x: 0, y: -15 }, up, 2)).toBe(false);
    expect(isPlayed({ x: 200, y: -80 }, up, 2)).toBe(false); // along the hand
    expect(isPlayed({ x: 0, y: 90 }, up, 2)).toBe(false);
    expect(isPlayed({ x: 40, y: 0 }, { x: 80, y: 0 }, 0)).toBe(true); // the table is near, and beside it
  });

  /** jsdom has no layout, so the middle of the table is put somewhere. */
  const pullUp = (name: string, by: number, end: 'pointerUp' | 'pointerCancel' = 'pointerUp') => {
    const center = document.querySelector('[data-spot="center"]')!;
    vi.spyOn(center, 'getBoundingClientRect').mockReturnValue({ left: 0, top: -300, width: 1, height: 1 } as DOMRect);
    const card = screen.getByRole('button', { name });
    const at = (y: number) => ({ pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: y });
    fireEvent.pointerDown(card, at(0));
    fireEvent.pointerMove(card, at(-by / 2));
    fireEvent.pointerMove(card, at(-by));
    fireEvent[end](card, at(-by));
    fireEvent.click(card);
    return card;
  };

  it.each(tables)('plays it in %s', (kind, _, game) => {
    const act = show(kind, game());
    pullUp('king of spades', 100);
    expect(act).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: 'card', card: c('KS') }));
  });

  it.each(tables)('does not let the browser drag selected text instead, in %s', (kind, _, game) => {
    show(kind, game());
    expect(fireEvent.dragStart(screen.getByRole('button', { name: 'king of spades' }))).toBe(false); // prevented
  });

  it('follows the mouse from the moment it is pressed', () => {
    show('hokm', tables[0][2]());
    const card = screen.getByRole('button', { name: 'king of spades' });
    card.setPointerCapture = vi.fn();
    fireEvent.pointerDown(card, { pointerId: 7, isPrimary: true, button: 0, clientX: 0, clientY: 0 });
    expect(card.setPointerCapture).toHaveBeenCalledWith(7);
  });

  it.each<[string, number, [y: number, at: number][]]>([
    ['with few movements reported', 1, [[-30, 3], [-60, 70], [-60, 105]]],
    ['after a rest', 1, [[-20, 1035], [-45, 1070], [-45, 1080]]],
    ['that stopped', 0, [[-30, 3], [-60, 70], [-60, 400]]],
    ['back to the hand', 0, [[-50, 300], [-100, 600], [-70, 650], [-40, 690], [-40, 700]]],
    ['that is slow', 0, [[-10, 120], [-20, 240], [-30, 360], [-40, 480], [-50, 600], [-50, 610]]],
  ])('knows a flick %s', (_, times, points) => {
    const act = show('hokm', tables[0][2]());
    vi.spyOn(document.querySelector('[data-spot="center"]')!, 'getBoundingClientRect').mockReturnValue({ left: 0, top: -300, width: 1, height: 1 } as DOMRect);
    const card = screen.getByRole('button', { name: 'king of spades' });
    const send = (type: string, [y, at]: [number, number]) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 0, clientY: y });
      Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true }, timeStamp: { value: 1000 + at } });
      fireEvent(card, event);
    };
    send('pointerdown', [0, 0]);
    points.forEach((point, i) => send(i < points.length - 1 ? 'pointermove' : 'pointerup', point));
    expect(act).toHaveBeenCalledTimes(times);
  });

  it('also knows a flick that was too fast to follow', () => {
    const act = show('hokm', tables[0][2]());
    vi.spyOn(document.querySelector('[data-spot="center"]')!, 'getBoundingClientRect').mockReturnValue({ left: 0, top: -300, width: 1, height: 1 } as DOMRect);
    const card = screen.getByRole('button', { name: 'king of spades' });
    fireEvent.pointerDown(card, { pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(card, { pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: -90 });
    expect(act).toHaveBeenCalledOnce();
  });

  it.each(tables)('puts it back in %s when it did not get far, or was interrupted', (kind, _, game) => {
    const act = show(kind, game());
    const card = pullUp('king of spades', 20);
    expect(card.style.transform).toBe('');
    expect(card.getAttribute('aria-pressed')).toBe('false'); // it was not a tap either
    pullUp('king of spades', 100, 'pointerCancel');
    expect(act).not.toHaveBeenCalled();
    expect(card.style.transform).toBe('');
    expect(card.dataset.pull).toBe(''); // no outline
  });

  it.each(tables)('does nothing in %s when it is not your turn', (kind, _, game) => {
    const state = game() as HokmGame;
    const act = show(kind, { ...state, hand: { ...state.hand, turn: { ...state.hand.turn, seat: 'ali', place: 'ali' } } } as BaseGame);
    expect(pullUp('king of spades', 100).style.transform).toBe('');
    expect(act).not.toHaveBeenCalled();
  });

  it('still works after a card was gone before it was let go', () => {
    const act = show('hokm', tables[0][2]());
    const at = (y: number) => ({ pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: y });
    const first = screen.getByRole('button', { name: '4 of hearts' });
    fireEvent.pointerDown(first, at(0));
    fireEvent.pointerMove(first, at(-50)); // and its end is never reported
    const other = screen.getByRole('button', { name: 'king of spades' });
    fireEvent.pointerMove(other, at(-90));
    expect(other.style.transform).toBe('');
    pullUp('king of spades', 100);
    expect(act).toHaveBeenCalledOnce();
    expect(first.style.transform).toBe('');
  });

  it('ends when the browser lets go of the card, because the hand was rearranged', () => {
    const act = show('hokm', tables[0][2]());
    const card = screen.getByRole('button', { name: '4 of hearts' });
    card.setPointerCapture = vi.fn(); // jsdom only knows pointer 1
    const at = (pointerId: number, y: number) => ({ pointerId, isPrimary: true, button: 0, clientX: 0, clientY: y });
    fireEvent.pointerDown(card, at(5, 0));
    fireEvent.pointerMove(card, at(5, -50));
    expect(card.style.transform).not.toBe('');
    fireEvent.lostPointerCapture(card, at(5, -50));
    expect(card.style.transform).toBe('');
    pullUp('king of spades', 100); // with pointer 1
    expect(act).toHaveBeenCalledOnce();
  });

  it('puts a card that waits for the host back once the game is paused', () => {
    const play = vi.fn();
    const Card = ({ isOn }: { isOn: boolean }) => {
      const pull = usePull(isOn ? play : null);
      return <><i data-spot="center" /><button type="button" {...pull(c('KS'))}>king of spades</button></>;
    };
    const { rerender } = render(<Card isOn />);
    const card = pullUp('king of spades', 100);
    expect(play).toHaveBeenCalledOnce();
    rerender(<Card isOn />);
    expect(card.style.transform).not.toBe('');
    rerender(<Card isOn={false} />);
    expect(card.style.transform).toBe('');
  });

  it('puts a refused card back, also while another is being pulled', () => {
    vi.useFakeTimers();
    try {
      const state = tables[0][2]() as HokmGame;
      show('hokm', { ...state, hand: { ...state.hand, trick: [{ seat: 'reza', card: c('9H') }] } } as HokmGame);
      const refused = pullUp('king of spades', 100);
      expect(refused.style.transform).not.toBe('');
      const other = screen.getByRole('button', { name: '4 of hearts' });
      fireEvent.pointerDown(other, { pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0 });
      fireEvent.pointerMove(other, { pointerId: 1, isPrimary: true, clientX: 0, clientY: -50 });
      vi.advanceTimersByTime(1000);
      expect(refused.style.transform).toBe('');
      expect(refused.style.zIndex).toBe('');
      expect(other.style.transform).not.toBe('');
    } finally { vi.useRealTimers(); }
  });

  it('asks which cards to take in Pasur, if there is a choice, and knows on which one it was dropped', async () => {
    const start = tables[2][2]() as PasurGame;
    const game = { ...start, hand: { ...start.hand, table: cs('7S 5C 2D'), hands: { ...hands, me: cs('4H KS') } } };
    const act = show('pasur', game);
    pullUp('4 of hearts', 100);
    expect(act).not.toHaveBeenCalled();
    expect(screen.getByText('Which ones? Tap the cards you want.')).toBeTruthy();
    document.elementsFromPoint = () => [document.querySelector('[data-spot="trick:' + c('2D') + '"]')!];
    pullUp('4 of hearts', 100);
    expect(act).not.toHaveBeenCalled(); // only suggested, since it can't be undone
    expect(screen.getByText('This takes 2 cards from the table.')).toBeTruthy();
    // on a card of the other set, that one is suggested instead
    document.elementsFromPoint = () => [document.querySelector('[data-spot="trick:' + c('7S') + '"]')!];
    pullUp('4 of hearts', 100);
    expect(act).not.toHaveBeenCalled();
    expect(screen.getByText('This takes 1 card from the table.')).toBeTruthy();
    document.elementsFromPoint = () => [document.querySelector('[data-spot="trick:' + c('5C') + '"]')!];
    pullUp('4 of hearts', 100);
    expect(act).not.toHaveBeenCalled();
    // anywhere else, what is marked counts
    document.elementsFromPoint = () => [];
    pullUp('4 of hearts', 100);
    expect(act).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ card: c('4H'), take: cs('5C 2D') }));
    Reflect.deleteProperty(document, 'elementsFromPoint');
  });
});

describe('the seats in Pasur', () => {
  it('has a partner across the table, and the next player to the right', () => {
    show('pasur', tables[2][2]());
    const seat = (name: string) => document.querySelector(`[data-spot="seat:${name}"]`)!;
    expect(seat('mina').className).not.toContain('vertical');
    expect(seat('ali').className).toContain('rotate-180'); // to the left
    expect(seat('reza').className).toMatch(/vertical/);
    expect(seat('reza').className).not.toContain('rotate-180');
  });
});
