import { apply, refusals, startGame, type Game, type Options, type PlayerAction, type Refusal } from '../game/engine';
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/cards';
import type { End } from '../game/sets';
import { viewFor, type GameView } from '../game/view';
import { isInteger, type Rules } from './rules';

const MAX_SETS = 20; // players may lay down more sets than the hand requires
const MAX_CARDS = 60;

const isEnd = (value: unknown): value is End => value === 'low' || value === 'high';

function parseSets(sets: unknown) {
  if (!Array.isArray(sets) || sets.length > MAX_SETS) return null;
  const parsed: { cards: number[]; end: End }[] = [];
  for (const set of sets as unknown[]) {
    if (typeof set !== 'object' || set === null) return null;
    const { cards, end } = set as Record<string, unknown>;
    if (!isEnd(end) || !Array.isArray(cards) || cards.length > MAX_CARDS || !cards.every(isInteger)) return null;
    parsed.push({ cards: [...cards], end });
  }
  return parsed;
}

function parse({ type, turn, step, from, sets, card, set, end, offer, want, hand }: Record<string, unknown>): PlayerAction | null {
  switch (type) {
    case 'claim': return isInteger(offer) && typeof want === 'boolean' ? { type, offer, want } : null;
    case 'ready': return isInteger(hand) ? { type, hand } : null;
  }
  if (!isInteger(turn) || !isInteger(step)) return null;
  switch (type) {
    case 'draw': return from === 'deck' || from === 'discard' ? { type, turn, step, from } : null;
    case 'discard': return isInteger(card) ? { type, turn, step, card } : null;
    case 'play': return isInteger(card) && isInteger(set) && isEnd(end) ? { type, turn, step, card, set, end } : null;
    case 'layDown': {
      const parsed = parseSets(sets);
      return parsed && { type, turn, step, sets: parsed };
    }
    default: return null;
  }
}

export const chinasoRefusals = refusals;
export type ChinasoRefusal = Refusal;

export const chinaso: Rules<Game, Options, PlayerAction, GameView> = {
  players: { min: MIN_PLAYERS, max: MAX_PLAYERS },
  defaultOptions: { express: false, claimSeconds: 8 },
  start: startGame,
  apply, viewFor, parse,
  turn: game => (game.phase === 'playing' ? game.hand.turn : null),
  deadline: game => (game.phase === 'playing' ? game.hand.offer?.deadline ?? null : null),
};
