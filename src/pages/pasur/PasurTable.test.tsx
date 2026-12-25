import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { pasur } from '../../games/pasur/engine';
import LanguageProvider from '../../i18n/LanguageProvider';
import { c, cs, seeded } from '../../test/cards';
import type { PlayProps } from '../game/types';
import PasurTable from './PasurTable';

it('forgets what was tapped when somebody else takes some of it', async () => {
  localStorage.setItem('chinaso.language', 'en');
  const game = pasur.start(['me', 'ali'], { target: 62 }, { random: seeded(1), now: 0 });
  game.hand = { ...game.hand, table: cs('6H 4C 2C'), hands: { me: cs('5S'), ali: cs('9D') }, turn: { id: 1, seat: 'me' } };
  const act = vi.fn();
  const page = (table: string) => {
    const view = { kind: 'pasur', you: 'me', paused: false, away: null, at: 0, options: game.options, players: ['me', 'ali'].map(id => ({ id, name: id, online: true, isHost: id === 'me' })),
      game: pasur.viewFor({ ...game, hand: { ...game.hand, table: cs(table) } }, 'me', 0) } as unknown as PlayProps<'pasur'>['view'];
    return <LanguageProvider><PasurTable view={view} game={view.game!} roomId="" act={act} refusal={null} onLeave={() => {}} /></LanguageProvider>;
  };
  const { rerender } = render(page('6H 4C 2C'));
  await userEvent.click(screen.getByRole('button', { name: '5 of spades' }));
  expect(screen.getByText('Which ones? Tap the cards you want.')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: '4 of clubs' }));
  expect(screen.getByText('This takes 2 cards from the table.')).toBeTruthy();
  rerender(page('6H 4C'));
  expect(screen.getByRole('button', { name: '4 of clubs' }).getAttribute('aria-pressed')).toBe('false');
  await userEvent.click(screen.getByRole('button', { name: 'Take' }));
  expect(act).toHaveBeenCalledWith({ type: 'card', turn: 1, card: c('5S'), take: cs('6H') });
});
