import { expect, it } from 'vitest';
import { groupsOf, newRoomCode, parseRoomCode } from './roomCode';

it('makes codes of 9 digits, shown in groups of three', () => {
  for (let i = 0; i < 200; i++) expect(newRoomCode()).toMatch(/^[1-9]\d{8}$/);
  expect(groupsOf('482913057')).toEqual(['482', '913', '057']);
});

it.each(['482913057', '482 913 057', ' 482-913-057 ', '۴۸۲ ۹۱۳ ۰۵۷', '٤٨٢٩١٣٠٥٧', '482\u00a0913\u00a0057'])('reads "%s"', text => {
  expect(parseRoomCode(text)).toBe('482913057');
});

it.each(['', '48291305', '4829130570', '48291305a'])('refuses "%s"', text => {
  expect(parseRoomCode(text)).toBeNull();
});
