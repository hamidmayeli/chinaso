import type { CardId } from '../game/cards';
import { shuffle, type Random } from '../game/deal';
import type { Seat } from './rules';

/** What a bot does now, or null while it has nothing to do. It may only use what a player in that seat would know. */
export type Bot<G, A> = (game: G, you: Seat, random: Random) => A | null;

/** Not for dealing: only for trying things out, where it has to be fast. */
export function quickRandom(random: Random): Random {
  let state = random(2 ** 31);
  return below => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32) * below);
  };
}

/**
 * Tries every move in the same imagined deals, and returns the one that does best. The worse half is given up after a
 * while, so that most of the `tries` go to the moves that are hard to tell apart. Of equals, the first one wins.
 */
export function bestOnAverage<M, D>(moves: M[], tries: number, imagine: () => D, value: (move: M, deal: D) => number): M {
  let open = moves.map(move => ({ move, sum: 0 }));
  const stages = Math.ceil(Math.log2(moves.length));
  for (let stage = 0; stage < stages; stage++) {
    const rounds = Math.ceil(tries / stages / open.length);
    for (let i = 0; i < rounds; i++) {
      const deal = imagine();
      for (const one of open) one.sum += value(one.move, deal);
    }
    open = [...open].sort((a, b) => b.sum - a.sum).slice(0, Math.ceil(open.length / 2));
  }
  return open[0].move;
}

/** Shares cards out at random. Nobody gets a card they can't have, unless there is no other way. */
export function shareOut(pool: CardId[], places: { size: number; canHave?: (card: CardId) => boolean }[], random: Random): { shares: CardId[][]; rest: CardId[] } {
  const shares: CardId[][] = places.map(() => []);
  // those with the least choice first
  const free = places.map(({ canHave }) => (canHave ? pool.filter(canHave).length : Infinity));
  const order = places.map((_, i) => i).sort((a, b) => (free[a] - places[a].size) - (free[b] - places[b].size));
  let rest = shuffle(pool, random);
  for (const i of order) {
    const { size, canHave } = places[i];
    const left: CardId[] = [];
    for (const card of rest) (shares[i].length < size && (!canHave || canHave(card)) ? shares[i] : left).push(card);
    rest = left;
    if (shares[i].length < size) shares[i].push(...rest.splice(0, size - shares[i].length));
  }
  return { shares, rest };
}
