import { expect, it } from 'vitest';
import { parseClientMessage, parseHostMessage } from './protocol';

const at = { turn: 3, step: 1 };

it.each([
  { type: 'hello', v: 1, token: 'abc', name: 'Sara' },
  { type: 'askSeat', seat: 'x' },
  { type: 'leave' },
  { type: 'draw', ...at, from: 'deck' },
  { type: 'discard', ...at, card: 5 },
  { type: 'play', ...at, card: 5, set: 1, end: 'low' },
  { type: 'layDown', ...at, sets: [{ cards: [1, 2, 3], end: 'high' }] },
  { type: 'claim', offer: 4, want: false },
  { type: 'ready', hand: 2 },
])('lets $type through, without extra fields', message => {
  expect(parseClientMessage({ ...message, seatId: 'someone else' })).toEqual(message);
});

it.each([
  null, 'draw', [], {}, { type: 'constructor' }, { type: 'tick' }, { type: 'remove', seat: 'a' },
  { type: 'hello', v: 1, token: '', name: 'Sara' },
  { type: 'hello', v: 1, token: 'x'.repeat(65), name: 'Sara' },
  { type: 'hello', v: 1, token: 'abc', name: 'x'.repeat(201) },
  { type: 'draw', from: 'deck' },
  { type: 'draw', ...at, from: 'hand' },
  { type: 'draw', turn: '3', step: 1, from: 'deck' },
  { type: 'discard', ...at, card: 1.5 },
  { type: 'play', ...at, card: 1, set: 1, end: 'middle' },
  { type: 'layDown', ...at, sets: 'all' },
  { type: 'layDown', ...at, sets: [null] },
  { type: 'layDown', ...at, sets: [{ cards: [1, '2', 3], end: 'high' }] },
  { type: 'layDown', ...at, sets: [{ cards: Array(61).fill(1), end: 'high' }] },
  { type: 'layDown', ...at, sets: Array(21).fill({ cards: [], end: 'high' }) },
  { type: 'claim', offer: 4, want: 'yes' },
])('drops %j', message => {
  expect(parseClientMessage(message)).toBeNull();
});

it('ignores unknown messages and reasons from the host', () => {
  expect(parseHostMessage({ type: 'rejected', reason: 'full' })).toEqual({ type: 'rejected', reason: 'full' });
  expect(parseHostMessage({ type: 'rejected', reason: 'other' })).toBeNull();
  expect(parseHostMessage({ type: 'refused', reason: 'stale' })).toEqual({ type: 'refused', reason: 'stale' });
  expect(parseHostMessage({ type: 'view', v: 1 })).toBeNull();
});
