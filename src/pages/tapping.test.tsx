import { render, screen } from '@testing-library/react';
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
