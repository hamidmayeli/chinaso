import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { cardNamed, cardsNamed } from '../games/cards';
import { readings } from '../games/chinaso/sets';
import { rightSets, wrongSets } from '../i18n/examples';
import { lessonTexts } from '../i18n/lessons';
import { chinasoLessons, LESSON_IDS, loadLearned } from './lessons';
import { hokmLessons } from './hokmLessons';
import { ME } from './round';
import { pasurLessons } from './pasurLessons';
import { shelemLessons } from './shelemLessons';
import { choices } from '../games/pasur/engine';
import { exampleSurs, exampleTakes } from '../i18n/pasurRules';

beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
const user = userEvent.setup({ advanceTimers: ms => vi.advanceTimersByTime(ms) });

const open = (hash: string, language = 'en') => {
  localStorage.setItem('chinaso.language', language);
  window.history.replaceState(null, '', `/${hash}`);
  render(<App />);
};
/** What is highlighted and on the page, in the dialog first. */
const highlighted = () => {
  const found = [...document.querySelectorAll('.lesson style')].flatMap(style =>
    [...style.textContent.split('{')[0].matchAll(/data-spot="([^"]+)"/g)].flatMap(([, spot]) => [...document.querySelectorAll<HTMLElement>(`[data-spot="${spot}"]`)]));
  return found.findLast(element => element.closest('dialog')) ?? found[0];
};
const text = () => screen.getAllByRole('status')[0].textContent;

describe.each(['en', 'fa'] as const)('in %s', language => {
  it.each(LESSON_IDS)('%s can be done by tapping what lights up', async id => {
    open(`#/learn/${id}`, language);
    const { done } = lessonTexts[language].lessons[id];
    for (let taps = 0; !text().includes(done); taps++) {
      expect(taps).toBeLessThan(30);
      expect(text()).not.toBe('');
      const target = highlighted();
      if (target) await user.click(target);
      else act(() => { vi.advanceTimersByTime(2_000); });
    }
    expect(loadLearned()).toEqual([id]);
    // the others don't play on
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(text()).toContain(done);
  });
});

it('starts every lesson with possible cards and sets', () => {
  for (const rounds of Object.values(chinasoLessons)) {
    for (const { start } of rounds) {
      const { hand } = start();
      const all = [...Object.values(hand.hands).flat(), ...hand.table.flatMap(set => set.meld.cards), ...hand.discard];
      expect(new Set(all).size).toBe(all.length);
      expect(hand.table.every(set => readings(set.meld.cards).length > 0)).toBe(true);
      expect(hand.hands[ME].length).toBeGreaterThan(1);
    }
  }
});

it('starts every lesson of Hokm with each card once, and enough to go on', () => {
  for (const rounds of Object.values(hokmLessons)) {
    for (const { start } of rounds) {
      const { hands, stock, trick, stage } = start().hand;
      const all = [...Object.values(hands).flat(), ...stock, ...trick.map(play => play.card)];
      expect(new Set(all).size).toBe(all.length);
      if (stage === 'trump') expect(all).toHaveLength(52);
      if (stage === 'pick') expect(stock).toHaveLength(22);
    }
  }
});

it('starts every lesson of Shelem with each card once, and whole hands where it matters', () => {
  for (const rounds of Object.values(shelemLessons)) {
    for (const { start } of rounds) {
      const { hands, piles, aside, trick, stage } = start().hand;
      const all = [...Object.values(hands).flat(), ...Object.values(piles).flat(2), ...aside, ...trick.map(play => play.card)];
      expect(new Set(all).size).toBe(all.length);
      if (stage === 'bid') expect(all).toHaveLength(52);
      if (stage === 'bury') expect(hands[ME]).toHaveLength(16);
    }
  }
});

it('gives a hint instead of playing another move, and leaves the arranged hand of a real game alone', async () => {
  localStorage.setItem('chinaso.hand', '{"kept":true}');
  open('#/learn/discard');
  await user.click(await screen.findByRole('button', { name: '3 of clubs' }));
  expect(text()).toContain('Not that one.');
  await user.click(screen.getByRole('button', { name: 'Discard' }));
  expect(text()).toContain('That move is not for this lesson.');
  expect(screen.getByRole('button', { name: '3 of clubs' })).toBeTruthy();
  expect(localStorage.getItem('chinaso.hand')).toBe('{"kept":true}');
});

it('goes through the lessons, and ticks them off', async () => {
  open('#/learn');
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await user.click(await screen.findByRole('button', { name: 'Draw from the deck' }));
  act(() => { vi.advanceTimersByTime(2_000); });
  await user.click(await screen.findByRole('button', { name: 'Take the jack of diamonds' }));
  await user.click(await screen.findByRole('button', { name: 'Next lesson' }));
  expect(await screen.findByRole('heading', { name: '2. Group cards' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(await screen.findByRole('button', { name: /Draw or take a card done/ })).toBeTruthy();
});

it('invites new visitors, until they put it away', async () => {
  open('');
  expect(screen.getByText('New to Chinaso?')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByText('New to Chinaso?')).toBeNull();
  expect(screen.getByRole('button', { name: 'Learn by playing' })).toBeTruthy();
  expect(loadLearned()).toEqual([]);
});

it('shows an example of what the hand requires when it is tapped', async () => {
  open('#/learn/draw');
  await user.click(await screen.findByRole('button', { name: /2 three-of-a-kinds/ }));
  expect(screen.getByRole('heading', { name: '2 three-of-a-kinds, for example' })).toBeTruthy();
  await user.click(screen.getAllByRole('button', { name: 'Close' }).at(-1)!);
  expect(screen.queryByRole('heading', { name: '2 three-of-a-kinds, for example' })).toBeNull();
});

it.each(LESSON_IDS)('%s can still be done after tapping anything', async id => {
  open(`#/learn/${id}`);
  const { done } = lessonTexts.en.lessons[id];
  let seed = LESSON_IDS.indexOf(id) + 1;
  const next = () => (seed = (seed * 16_807) % 2_147_483_647);
  for (let i = 0; i < 60 && !text().includes(done); i++) {
    const inDialog = [...document.querySelectorAll<HTMLElement>('dialog button')];
    const buttons = inDialog.length > 0 ? inDialog : [...document.querySelectorAll<HTMLElement>('.lesson section ~ div button:enabled')];
    act(() => buttons[next() % buttons.length].click());
  }
  for (let taps = 0; !text().includes(done); taps++) {
    expect(taps).toBeLessThan(40);
    const target = highlighted();
    if (target) act(() => target.click());
    else act(() => { vi.advanceTimersByTime(2_000); });
  }
});

it('does not let the last card of the chinaso lesson go too early', async () => {
  open('#/learn/chinaso');
  await user.click(await screen.findByRole('button', { name: 'queen of spades' }));
  await user.click(screen.getByRole('button', { name: 'Discard' }));
  expect(text()).toContain('That move is not for this lesson.');
  expect(screen.getByRole('button', { name: 'queen of spades' })).toBeTruthy();
  // back on track
  await user.click(screen.getByRole('button', { name: '7 of hearts' }));
  expect(text()).not.toContain('That move is not for this lesson.');
});

it('comes back to the lessons and the home page when the visit started in a lesson', async () => {
  open('#/learn/discard');
  await user.click(await screen.findByRole('button', { name: 'king of diamonds' }));
  await user.click(screen.getByRole('button', { name: 'Discard' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next lesson' }));
  await user.click(screen.getByRole('button', { name: 'Next lesson' }));
  const heading = await screen.findByRole('heading', { name: '7. Ask for a discard' });
  expect(document.activeElement).toBe(heading);
  await user.click(screen.getByRole('button', { name: 'Close' }));
  await user.click(await screen.findByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('button', { name: 'Open a room' })).toBeTruthy();
});

it('has right and wrong examples that the rules agree with', () => {
  for (const [, cards] of rightSets) expect(readings(cardsNamed(cards)).length).toBeGreaterThan(0);
  for (const [, cards] of wrongSets) expect(readings(cardsNamed(cards))).toEqual([]);
});

it('shows the lessons for an address that is none of them', async () => {
  open('#/learn/foo');
  for (let i = 0; i < 2; i++) {
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await user.click(await screen.findByRole('button', { name: 'Close' }));
  }
  await user.click(await screen.findByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('button', { name: 'Open a room' })).toBeTruthy();
});

it('leads from the lessons to the rules, and back', async () => {
  open('#/learn');
  await user.click(screen.getByRole('button', { name: 'How to play' }));
  expect(await screen.findByRole('heading', { name: 'How to play' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('heading', { name: 'Learn by playing' })).toBeTruthy();
});

it('starts every lesson of Pasur with each card once', () => {
  for (const rounds of Object.values(pasurLessons)) {
    for (const { start } of rounds) {
      const { hands, stock, table } = start().hand;
      const all = [...Object.values(hands).flat(), ...stock, ...table];
      expect(new Set(all).size).toBe(all.length);
    }
  }
});

it('shows only right examples in the rules of Pasur', () => {
  for (const [, played, table, takes] of exampleTakes) expect(choices(cardNamed(played), cardsNamed(table))).toEqual([cardsNamed(takes)]);
  for (const [, played, takes] of exampleSurs) expect(choices(cardNamed(played), cardsNamed(takes))).toEqual([cardsNamed(takes)]);
});
