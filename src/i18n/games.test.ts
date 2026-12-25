import { expect, it } from 'vitest';
import { en } from './en';
import { fa } from './fa';
import { gamesEn, gamesFa } from './games';

it('gives no text of the new games a name that is already used', () => {
  expect(en).toMatchObject(gamesEn);
  expect(fa).toMatchObject(gamesFa);
});
