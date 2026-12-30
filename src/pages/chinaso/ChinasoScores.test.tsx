import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Game } from '../../games/chinaso/engine';
import { viewFor } from '../../games/chinaso/view';
import LanguageProvider from '../../i18n/LanguageProvider';
import type { RoomView } from '../../multiplayer/protocol';
import { c, cs } from '../../test/cards';
import { act, newGame, now } from '../../test/games';
import ChinasoScores from './ChinasoScores';

beforeEach(() => localStorage.setItem('chinaso.language', 'en'));

const NAMES: Record<string, string> = { a: 'Sara', b: 'Ali', c: 'Mina' };

/** a goes out, while b and c still hold cards. */
function finished(): Game {
  const game = newGame(3);
  const last = c('KD');
  game.hand = { ...game.hand, offer: null, down: [...game.seats], turn: { ...game.hand.turn, seat: 'a', drawn: { card: last, from: 'deck' } } };
  game.hand.hands = { a: [last], b: cs('2H 2D 2S AH 3H'), c: cs('9S') };
  return act(game, 'a', { type: 'discard', ...now(game), card: last });
}
function show(game: Game, change: (view: ReturnType<typeof viewFor>) => void = () => {}) {
  const gameView = viewFor(game, 'c', 0);
  change(gameView);
  const view: RoomView<'chinaso'> = {
    kind: 'chinaso', you: 'c', paused: false, away: null, at: 0, options: game.options, game: gameView,
    players: game.seats.map(id => ({ id, name: NAMES[id], online: true, isHost: id === 'c' })),
  };
  render(<LanguageProvider><ChinasoScores view={view} game={gameView} roomId="" act={() => {}} refusal={null} onLeave={() => {}} onMenu={() => {}} /></LanguageProvider>);
}
const cardsOf = (name: string) => within(screen.getByRole('list', { name: `Cards of ${name}` })).getAllByRole('listitem').map(item => item.textContent);

describe('the scores after a hand', () => {
  it('show what everyone still held: first the free sets, then the cards that count', () => {
    show(finished());
    expect(cardsOf('Ali')).toEqual([
      expect.stringMatching(/^Free: ace of hearts, 2 of hearts,? and 3 of hearts/), expect.stringMatching(/^2 of /), expect.stringMatching(/^2 of /),
    ]);
    expect(cardsOf('Mina')).toEqual([expect.stringMatching(/^9 of spades/)]);
    expect(screen.queryByRole('list', { name: 'Cards of Sara' })).toBeNull();
    expect(screen.getByText('Went out')).toBeTruthy();
    expect(screen.getByText('Cards in a frame form a set, and are free.')).toBeTruthy();
  });

  it('work without the cards, from a host or a saved game of an older version', () => {
    show(finished(), view => { delete (view as Partial<typeof view>).shown; });
    expect(screen.getByText('Ali')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByText(/Cards in a frame/)).toBeNull();
  });

  it('keep a very long set within a narrow screen', () => {
    const game = finished();
    show(game, view => { view.shown!.b = { sets: [cs('2S 3S 4S 5S 6S 7S 8S 9S 10S JS QS KS AS')], loose: [] }; });
    const [set] = within(screen.getByRole('list', { name: 'Cards of Ali' })).getAllByRole('listitem');
    const widths = [...set.querySelectorAll<HTMLElement>('[style]')].map(card => parseFloat(card.style.width));
    expect(widths).toHaveLength(13);
    // 360 px, less the margins of the page and the row, and the frame
    expect(widths.reduce((sum, width) => sum + width + 2, 0)).toBeLessThanOrEqual(298);
  });
});
