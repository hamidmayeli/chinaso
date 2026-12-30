import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apply, type Game, type PlayerAction } from '../../games/chinaso/engine';
import { viewFor } from '../../games/chinaso/view';
import LanguageProvider from '../../i18n/LanguageProvider';
import type { RoomView } from '../../multiplayer/protocol';
import { c, cs } from '../../test/cards';
import { context, newGame, now } from '../../test/games';
import Table from './ChinasoTable';

const flights: { onfinish?: () => void }[] = [];
let isStill = false;
const realRect = Element.prototype.getBoundingClientRect;
beforeEach(() => {
  isStill = false;
  flights.length = 0;
  Element.prototype.animate = vi.fn(() => {
    const flight = {};
    flights.push(flight);
    return flight as Animation;
  });
  vi.stubGlobal('matchMedia', () => ({ matches: isStill }));
});
afterEach(() => {
  document.querySelectorAll('.card-ghost').forEach(ghost => ghost.remove());
  Reflect.deleteProperty(Element.prototype, 'animate');
  Element.prototype.getBoundingClientRect = realRect;
  vi.unstubAllGlobals();
});

const cards = () => [...document.querySelectorAll('.card-ghost-inner')];
const faces = () => cards().map(card => card.textContent);

/** The table on b's phone: a plays first, then b, then c. */
function onPhoneOf(you: string, withOffer = false) {
  let game: Game = newGame(3);
  game.hand.hands = { a: cs('KD 2H'), b: cs('5S 6S'), c: cs('8C 9C') };
  game.hand.draw = cs('3C 4C JC', 1);
  game.hand.discard = [c('QD', 1)];
  game.hand.turn.seat = 'a';
  game.hand.offer = withOffer ? { id: 900, card: c('QD', 1), by: 'c', answers: {}, passed: false, deadline: null } : null;
  const table = () => {
    const view: RoomView = {
      kind: 'chinaso', you, paused: false, away: null, at: 0, options: game.options, game: viewFor(game, you, 0),
      players: game.seats.map(id => ({ id, name: id, online: true, isHost: id === 'a' })),
    };
    return <LanguageProvider><Table view={view} game={view.game!} roomId="1" act={() => {}} refusal={null} onLeave={() => {}} onMenu={() => {}} /></LanguageProvider>;
  };
  const { rerender } = render(table());
  type Step = PlayerAction extends infer A ? (A extends { turn: number } ? Omit<A, 'turn' | 'step'> : never) : never;
  const run = (seat: string, action: PlayerAction) => {
    const next = apply(game, action, context(), seat);
    if (typeof next === 'string') throw new Error(next);
    game = next;
  };
  return {
    play(...actions: Step[]) {
      for (const action of actions) {
        run(game.hand.turn.seat, { ...action, ...now(game) } as PlayerAction);
        if (!withOffer) game.hand.offer = null;
      }
      rerender(table());
    },
    claim(seat: string) {
      run(seat, { type: 'claim', offer: 900, want: true });
      rerender(table());
    },
  };
}

it('only shows the back of a card that someone else draws', () => {
  onPhoneOf('b').play({ type: 'draw', from: 'deck' });
  expect(cards()).toHaveLength(1);
  expect(cards()[0].innerHTML).toBe('<span class="card-back card-ghost-back"></span>');
});

it('turns over the card that you draw yourself, and leaves nothing behind', () => {
  onPhoneOf('a').play({ type: 'draw', from: 'deck' });
  expect(faces()).toEqual(['J']);
  expect(cards()[0].querySelector('.card-back')).toBeTruthy();
  flights.forEach(flight => flight.onfinish?.());
  expect(document.querySelector('.card-ghost')).toBeNull();
});

it('shows the right cards when several things happened at once', () => {
  onPhoneOf('c').play(
    { type: 'draw', from: 'discard' },
    { type: 'discard', card: c('KD') },
    { type: 'draw', from: 'discard' },
    { type: 'discard', card: c('6S') },
  );
  expect(faces()).toEqual(['Q', 'K', 'K', '6']);
});

it('moves nothing with reduced motion', () => {
  isStill = true;
  onPhoneOf('b').play({ type: 'draw', from: 'discard' });
  expect(flights).toHaveLength(0);
});

it('shows a claim to the player whose own cards hide the piles, also after the screen was turned', () => {
  Element.prototype.getBoundingClientRect = function (this: HTMLElement) {
    return this.dataset?.spot === 'discard' ? new DOMRect(300, 500, 48, 62) : new DOMRect(0, 0, 360, 640);
  };
  for (const turned of [false, true]) {
    document.querySelectorAll('.card-ghost').forEach(ghost => ghost.remove());
    const { play, claim } = onPhoneOf('a', true);
    play({ type: 'draw', from: 'deck' });
    document.querySelectorAll('.card-ghost').forEach(ghost => ghost.remove());
    expect(document.querySelector('[data-spot=discard]')).toBeNull();
    if (turned) window.dispatchEvent(new Event('resize'));
    vi.mocked(Element.prototype.animate).mockClear();
    claim('b');
    expect(faces()).toEqual(['Q']);
    const starts = vi.mocked(Element.prototype.animate).mock.calls.map(([frames]) => JSON.stringify((frames as Keyframe[])[0]));
    // from where the pile was, or else from the middle
    expect(starts.some(start => start.includes(turned ? 'translate(156px' : 'translate(300px'))).toBe(true);
    cleanup();
  }
});
