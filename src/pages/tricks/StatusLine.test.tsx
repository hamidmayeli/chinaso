import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import LanguageProvider from '../../i18n/LanguageProvider';
import type { RoomView } from '../../multiplayer/protocol';
import StatusLine from './StatusLine';

it('waits after a reload only for those who can come back', () => {
  const people = [['a', 'Sara', true], ['b', 'Ali', false], ['c', 'Mina', false]] as const;
  const view = { paused: true, away: null, players: people.map(([id, name, online]) => ({ id, name, online })) } as unknown as RoomView;
  const game = { events: [], players: people.map(([id]) => ({ id, auto: false, gone: id === 'b' })) };
  render(<LanguageProvider><StatusLine view={view} game={game}>-</StatusLine></LanguageProvider>);
  expect(screen.getByRole('status').textContent).toContain('Mina');
  expect(screen.getByRole('status').textContent).not.toContain('Ali');
});
