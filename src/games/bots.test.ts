import { describe, expect, it } from 'vitest';
import type { CardId } from '../game/cards';
import { shuffle } from '../game/deal';
import type { Game } from '../game/engine';
import { seeded } from '../test/cards';
import { bestOnAverage, shareOut } from './bot';
import { botOf } from './bots';
import type { HokmGame, HokmView } from './hokm/engine';
import type { PasurGame } from './pasur/engine';
import { RULES, rulesOf, type GameKind } from './registry';
import type { BaseGame, Seat } from './rules';
import type { ShelemGame, ShelemView } from './shelem/engine';
import { noteVoid, type Voids } from './trickBot';

const SHORT: { [K in GameKind]?: unknown } = { hokm: { target: 1 }, shelem: { target: 100 }, pasur: { target: 20 } }; // or it takes too long
const SEATS = [...'abcdefghij'];

/** Plays a whole game with bots only, and looks at every state in which one of them has something to do. */
function play(kind: GameKind, players: number, seed: number, look?: (game: BaseGame, seat: Seat, now: number) => void) {
  const rules = rulesOf(kind);
  const random = seeded(seed);
  const context = (now: number) => ({ now, random, online: () => true });
  let now = 0;
  let game = rules.start(SEATS.slice(0, players), SHORT[kind] ?? RULES[kind].defaultOptions, context(0));
  for (let moves = 0; game.phase !== 'over'; moves++) {
    if (moves > 20_000) throw new Error(`${kind} never ends`);
    let hasMoved = false;
    for (const seat of game.seats) {
      const action = botOf(kind)(game, seat, random);
      if (!action) continue;
      look?.(game, seat, moves);
      const next = rules.apply(game, action, context(now), seat);
      if (typeof next === 'string') throw new Error(`${kind}: ${next} ${JSON.stringify(action)}`);
      game = next;
      hasMoved = true;
      break;
    }
    if (hasMoved) continue;
    // a trick that is being collected, for example
    const due = rules.deadline(game);
    if (due === null) throw new Error(`${kind}: everyone waits`);
    now = Math.max(now, due);
    game = rules.apply(game, { type: 'tick' }, context(now));
  }
  return game;
}

/** The same game to this player, with the cards that they can't see in other places. */
function swapHidden(kind: GameKind, game: BaseGame, you: Seat, seed: number): BaseGame {
  const swapped = structuredClone(game);
  const view = rulesOf(kind).viewFor(game, you, 0);
  const places: CardId[][] = [];
  const seen = new Set<CardId>();
  const others = (hands: Record<Seat, CardId[]>) => places.push(...Object.entries(hands).filter(([seat]) => seat !== you).map(([, cards]) => cards));
  if (kind === 'hokm') {
    const { hand } = swapped as HokmGame;
    others(hand.hands);
    places.push(hand.stock);
    const { offered } = view as HokmView;
    if (offered !== null) seen.add(offered);
  } else if (kind === 'shelem') {
    const { hand } = swapped as ShelemGame;
    others(hand.hands);
    places.push(...Object.values(hand.piles).flat());
    if (hand.bidder !== you) places.push(hand.aside);
    (view as ShelemView).grounds.forEach(ground => ground.piles.forEach(({ top }) => { if (top !== null) seen.add(top); }));
  } else if (kind === 'pasur') {
    const { hand } = swapped as PasurGame;
    others(hand.hands);
    places.push(hand.stock);
  } else {
    const { hand } = swapped as Game;
    others(hand.hands);
    places.push(hand.draw);
  }
  const hidden = places.flat().filter(card => !seen.has(card));
  const next = shuffle(hidden, seeded(seed));
  for (const place of places) place.forEach((card, i) => { if (!seen.has(card)) place[i] = next.pop()!; });
  expect(rulesOf(kind).viewFor(swapped, you, 0)).toEqual(view); // or this test is wrong
  return swapped;
}

const GAMES: [GameKind, number][] = [
  ['hokm', 2], ['hokm', 3], ['hokm', 4], ['shelem', 2], ['shelem', 3], ['shelem', 4], ['pasur', 2], ['pasur', 3], ['pasur', 4],
  ['chinaso', 2], ['chinaso', 3], ['chinaso', 5], ['chinaso', 10],
];

describe('bots', () => {
  it.concurrent.each(GAMES)('play %s with %i to the end, and only by what they can see', (kind, players) => {
    let compared = 0;
    const game = play(kind, players, players, (state, seat, move) => {
      if (move % 7 !== 0 || compared >= 25) return;
      compared++;
      const decide = (from: BaseGame) => botOf(kind)(from, seat, seeded(move));
      expect(decide(swapHidden(kind, state, seat, move))).toEqual(decide(state));
    });
    expect(game.phase).toBe('over');
    expect(compared).toBeGreaterThan(5);
  }, 60_000);

  it('have nothing to do when it is not their turn', () => {
    const game = RULES.hokm.start(['a', 'b', 'c', 'd'], { target: 7 }, { random: seeded(1), now: 0 });
    const waiting = game.seats.filter(seat => seat !== game.hand.turn.seat);
    expect(waiting.map(seat => botOf('hokm')(game, seat, seeded(1)))).toEqual([null, null, null]);
  });
});

describe('imagining', () => {
  it('shares every card out once, and gives nobody a card they cannot have', () => {
    const pool = Array.from({ length: 30 }, (_, card) => card);
    for (let seed = 0; seed < 50; seed++) {
      const { shares, rest } = shareOut(pool, [{ size: 10 }, { size: 8, canHave: card => card >= 13 }, { size: 5, canHave: card => card < 6 }], seeded(seed));
      expect(shares.map(share => share.length)).toEqual([10, 8, 5]);
      expect([...shares.flat(), ...rest].sort((a, b) => a - b)).toEqual(pool);
      expect(shares[1].every(card => card >= 13)).toBe(true);
      expect(shares[2].every(card => card < 6)).toBe(true);
    }
  });

  it('finds the best move, and prefers the first of equals', () => {
    const random = seeded(1);
    expect(bestOnAverage([1, 5, 3, 5], 400, () => random(3), (move, luck) => move + luck)).toBe(5);
    expect(bestOnAverage(['a', 'b', 'c'], 30, () => 0, () => 1)).toBe('a');
    expect(bestOnAverage(['only'], 30, () => 0, () => 1)).toBe('only');
  });

  it('remembers who could not follow', () => {
    const voids: Voids = {};
    noteVoid(voids, [{ seat: 'a', card: 0 }], { seat: 'b', card: 13 });
    noteVoid(voids, [{ seat: 'a', card: 0 }], { seat: 'c', card: 1 });
    noteVoid(voids, [], { seat: 'd', card: 13 });
    expect(voids).toEqual({ b: ['spades'] });
  });
});
