import { describe, expect, it } from 'vitest';
import type { CardId } from '../../game/cards';
import { shuffle } from '../../game/deal';
import { c, cs, seeded } from '../../test/cards';
import type { Context, SystemAction } from '../rules';
import { AUTO_AFTER, sideOf } from '../table';
import { bestPlay, COLLECT_AFTER, legalCards } from '../tricks';
import { hokm, totals, winningSide, type HokmAction, type HokmGame } from './engine';

const context = (changes: Partial<Context> = {}): Context => ({ now: 0, random: seeded(3), online: () => true, ...changes });
const newGame = (players = 4, seed = 1, target = 7) => hokm.start(['a', 'b', 'c', 'd'].slice(0, players), { target }, { random: seeded(seed), now: 0 });
const act = (game: HokmGame, action: HokmAction, seat = game.hand.turn.seat) => {
  const next = hokm.apply(game, action, context(), seat);
  if (typeof next === 'string') throw new Error(next);
  return next;
};
const system = (game: HokmGame, action: SystemAction, changes?: Partial<Context>) => hokm.apply(game, action, context(changes));
const later = (game: HokmGame) => system(game, { type: 'tick' }, { now: Infinity });
const name = (game: HokmGame) => act(game, { type: 'trump', turn: game.hand.turn.id, suit: 'hearts' });
const play = (game: HokmGame, card: CardId) => act(game, { type: 'card', turn: game.hand.turn.id, card });
/** Everyone has only these cards, and hearts are trumps. */
const withHands = (hands: string[], tricks?: number[]) => {
  const game = structuredClone(name(newGame(hands.length)));
  game.hand.hakem = 'a';
  game.hand.turn.seat = 'a';
  game.seats.forEach((seat, i) => { game.hand.hands[seat] = cs(hands[i]); });
  if (tricks) game.hand.tricks = tricks;
  return game;
};
const everyCard = ({ hand }: HokmGame) => [...Object.values(hand.hands).flat(), ...hand.stock, ...hand.thrown, ...hand.trick.map(p => p.card)].sort((x, y) => x - y);

describe('dealing', () => {
  it('makes the first player with an ace the hakem', () => {
    for (let seed = 1; seed < 30; seed++) {
      const { cut, hand } = newGame(4, seed);
      expect(cut.map(({ card }) => card % 13 === 0)).toEqual(cut.map((_, i) => i === cut.length - 1));
      expect(hand.hakem).toBe(cut.at(-1)!.seat);
      // anticlockwise
      if (cut.length > 1) expect(['ad', 'dc', 'cb', 'ba']).toContain(cut[0].seat + cut[1].seat);
    }
  });

  it.each([[4, 13, 52], [3, 17, 51]])('gives everyone five cards, and the rest after the trumps: %i players', (players, size, all) => {
    const before = newGame(players);
    expect(Object.values(before.hand.hands).map(cards => cards.length)).toEqual(Array(players).fill(5));
    const game = name(before);
    expect(Object.values(game.hand.hands).map(cards => cards.length)).toEqual(Array(players).fill(size));
    expect(new Set(everyCard(game)).size).toBe(all);
    expect(everyCard(game).includes(c('2C'))).toBe(players === 4);
    expect(game.hand).toMatchObject({ stage: 'play', turn: { seat: game.hand.hakem } });
  });

  it('lets two players throw away and pick until both have 13', () => {
    let game = name(newGame(2));
    const { hakem } = game.hand;
    const other = hakem === 'a' ? 'b' : 'a';
    const turn = () => game.hand.turn.id;
    expect(hokm.apply(game, { type: 'throw', turn: turn(), cards: game.hand.hands[hakem].slice(0, 2) }, context(), hakem)).toBe('badChoice');
    game = act(game, { type: 'throw', turn: turn(), cards: game.hand.hands[hakem].slice(0, 3) });
    game = act(game, { type: 'throw', turn: turn(), cards: game.hand.hands[other].slice(0, 2) }, other);
    expect(game.hand).toMatchObject({ stage: 'pick', turn: { seat: hakem } });

    const [second, first] = game.hand.stock.slice(-2);
    expect(hokm.viewFor(game, hakem, 0).offered).toBe(first);
    expect(hokm.viewFor(game, other, 0).offered).toBeNull();
    const kept = act(game, { type: 'pick', turn: turn(), keep: true });
    expect(kept.hand.hands[hakem].at(-1)).toBe(first);
    expect(hokm.viewFor(kept, hakem, 0).picked).toEqual({ kept: first, thrown: second });
    expect(hokm.viewFor(kept, other, 0).picked).toBeNull();
    const refused = act(game, { type: 'pick', turn: turn(), keep: false });
    expect(refused.hand.hands[hakem].at(-1)).toBe(second);

    while (game.hand.stage === 'pick') game = act(game, { type: 'pick', turn: turn(), keep: game.counter % 3 === 0 });
    expect(Object.values(game.hand.hands).map(cards => cards.length)).toEqual([13, 13]);
    expect(new Set(everyCard(game)).size).toBe(52);
    expect(game.hand).toMatchObject({ stage: 'play', turn: { seat: hakem } });
  });
});

describe('a trick', () => {
  it('follows suit if possible', () => {
    const trick = [{ seat: 'a', card: c('5S') }];
    expect(legalCards(cs('2S KS AH 3D'), trick)).toEqual(cs('2S KS'));
    expect(legalCards(cs('AH 3D'), trick)).toEqual(cs('AH 3D'));
    const game = play(withHands(['5S 6S', '2C 3C', '4C 5C', 'KS AH']), c('5S'));
    expect(game.hand.turn.seat).toBe('d');
    expect(hokm.apply(game, { type: 'card', turn: game.hand.turn.id, card: c('AH') }, context(), 'd')).toBe('followSuit');
    expect(hokm.viewFor(game, 'd', 0).legal).toEqual(cs('KS'));
    expect(hokm.viewFor(game, 'c', 0).legal).toEqual([]);
  });

  it.each([
    ['5S KS AS 3S', 'AS'], ['5S 2H AS 3S', '2H'], ['5S 2H AS 9H', '9H'], ['5S AC AD 6S', '6S'], ['2S AC AD KC', '2S'],
  ])('%s is won by %s', (cards, best) => {
    expect(bestPlay(cs(cards).map(card => ({ seat: String(card), card })), 'hearts').card).toBe(c(best));
  });

  it('lies on the table for a moment, and then its winner leads', () => {
    let game = withHands(['5S 6S', '2C 3C', '4H 5C', 'KS AD']);
    for (const card of cs('5S KS 4H 2C')) game = play(game, card);
    expect(game.hand).toMatchObject({ winner: 'c', tricks: [1, 0] });
    expect(game.due).toBe(COLLECT_AFTER);
    expect(hokm.turn(game)).toBeNull();
    expect(hokm.apply(game, { type: 'card', turn: game.hand.turn.id, card: c('5C') }, context(), 'c')).toBe('stale');
    expect(system(game, { type: 'tick' }, { now: COLLECT_AFTER - 1 })).toBe(game);
    game = system(game, { type: 'tick' }, { now: COLLECT_AFTER });
    expect(game.hand).toMatchObject({ winner: null, trick: [], turn: { seat: 'c' } });
    expect(game.hand.last).toHaveLength(4);
    expect(game.due).toBeNull();
  });

  it('refuses the cards and turns of others, and late moves', () => {
    const game = withHands(['5S 6S', '2C 3C', '4H 5C', 'KS AD']);
    const card = (id: string, turn = game.hand.turn.id): HokmAction => ({ type: 'card', turn, card: c(id) });
    expect(hokm.apply(game, card('KS'), context(), 'a')).toBe('notYourCard');
    expect(hokm.apply(game, card('KS'), context(), 'd')).toBe('notYourTurn');
    expect(hokm.apply(game, card('5S', 0), context(), 'a')).toBe('stale');
    expect(hokm.apply(game, { type: 'trump', turn: game.hand.turn.id, suit: 'clubs' }, context(), 'a')).toBe('stale');
  });
});

describe('the end of a hand', () => {
  it.each([
    [[7, 4, 3], -1], [[7, 4, 4], 0], [[8, 3, 1], -1], [[2, 8, 2], 1], [[7, 7, 3], 2], [[6, 5, 6], 1], [[1, 8, 8], 0], [[7, 0, 0], 0], [[6, 0, 0], -1],
    [[7, 5, 5], 0], [[7, 6], 0], [[6, 6], -1], [[2, 7], 1],
  ])('%j is won by side %i', (tricks, side) => {
    expect(winningSide(tricks, tricks.length === 3 ? 17 : 13)).toBe(side);
  });

  const lastTrick = (tricks: number[], winner: 'a' | 'b') => {
    let game = withHands(winner === 'a' ? ['AS 2C', '2S 3C', '3S 4C', '4S 5C'] : ['2S 2C', 'AS 3C', '3S 4C', '4S 5C'], tricks);
    for (const card of cs(winner === 'a' ? 'AS 4S 3S 2S' : '2S 4S 3S AS')) game = play(game, card);
    return later(game);
  };
  it('gives 1 point, 2 for a kot, and 3 for a kot against the hakem, who only stays after winning', () => {
    expect(lastTrick([6, 3], 'a')).toMatchObject({ phase: 'scores', results: [{ side: 0, points: 1, hakem: 'a' }] });
    expect(lastTrick([6, 0], 'a').results[0].points).toBe(2);
    const lost = lastTrick([0, 6], 'b');
    expect(lost.results[0]).toMatchObject({ side: 1, points: 3 });
    expect(system(lost, { type: 'nextHand' }).hand).toMatchObject({ number: 2, hakem: 'd', stage: 'trump' });
    expect(system(lastTrick([6, 3], 'a'), { type: 'nextHand' }).hand.hakem).toBe('a');
    expect(lastTrick([5, 3], 'a').phase).toBe('playing');
  });

  it('ends the game at the target', () => {
    const game = structuredClone(withHands(['AS 2C', '2S 3C', '3S 4C', '4S 5C'], [6, 1]));
    game.options.target = 3;
    game.results = [{ hand: 1, hakem: 'a', trump: 'hearts', side: 0, tricks: [7, 0], points: 2 }];
    let next = game;
    for (const card of cs('AS 4S 3S 2S')) next = play(next, card);
    next = later(next);
    expect(next.phase).toBe('over');
    expect(hokm.viewFor(next, 'b', 0).winners).toEqual(['a', 'c']);
  });

  it('deals again once everyone who is here is ready', () => {
    let game = lastTrick([6, 3], 'a');
    for (const seat of ['a', 'b', 'c']) game = act(game, { type: 'ready', hand: 1 }, seat);
    expect(game.phase).toBe('scores');
    expect(act(game, { type: 'ready', hand: 1 }, 'd').hand.number).toBe(2);
    expect(system(game, { type: 'tick' }, { online: seat => seat !== 'd' }).hand.number).toBe(2);
  });
});

it('shows nobody what they may not know', () => {
  const start = newGame(4);
  const { hakem } = start.hand;
  for (const seat of start.seats) expect(hokm.viewFor(start, seat, 0).cards).toHaveLength(seat === hakem ? 5 : 0);
  for (const players of [2, 3, 4]) {
    const game = name(newGame(players));
    for (const seat of game.seats) {
      const view = hokm.viewFor(game, seat, 0);
      expect([...view.cards].sort()).toEqual([...game.hand.hands[seat]].sort());
      expect(JSON.stringify(view)).not.toMatch(/"(hands|stock":\[|thrown":\[)/);
    }
  }
});

describe('someone who is away', () => {
  it('is waited for once, and then played for without waiting, until they are back', () => {
    let game = withHands(['5S 6S', '2C 3C', '4H 5C', 'KS AD']);
    expect(hokm.turn(game)).toEqual(game.hand.turn);
    game = system(game, { type: 'skip', turn: game.hand.turn.id });
    expect(game.hand.trick).toHaveLength(1);
    expect(game.missed).toEqual({ a: 1 });
    for (const card of cs('KS 4H 2C')) game = play(game, card);
    game = later(game);
    game = play(game, c('5C'));
    game = play(game, c('3C'));
    expect(game.hand.turn.seat).toBe('a');
    expect(hokm.turn(game)).toBeNull();
    expect(game.due).toBe(AUTO_AFTER);
    const back = system(game, { type: 'back', seat: 'a' });
    expect(back.due).toBeNull();
    expect(hokm.turn(back)).toEqual(back.hand.turn);
    expect(later(game).hand.trick).toHaveLength(3);
  });

  it('who leaves is played for until the end, and alone nobody can play', () => {
    let game = system(newGame(3), { type: 'remove', seat: 'a' });
    expect(game.phase).toBe('playing');
    game = system(game, { type: 'remove', seat: 'b' });
    expect(game).toMatchObject({ phase: 'over', due: null });
    expect(hokm.viewFor(game, 'c', 0).winners).toEqual([]);
  });

  it('keeps a finished trick on the table when someone leaves, or after a pause', () => {
    let game = withHands(['5S 6S', '2C 3C', '4H 5C', 'KS AD']);
    for (const card of cs('5S KS 4H 2C')) game = play(game, card);
    expect(system(game, { type: 'remove', seat: 'b' }, { now: 500 }).due).toBe(COLLECT_AFTER);
    expect(system(game, { type: 'restartClock' }, { now: 90_000 }).due).toBe(90_000 + COLLECT_AFTER);
  });
});

it.each([2, 3, 4])('plays whole games with %i players', players => {
  for (let seed = 1; seed <= 6; seed++) {
    const random = seeded(seed);
    let game = newGame(players, seed);
    for (let i = 0; game.phase !== 'over'; i++) {
      expect(i).toBeLessThan(4_000);
      const { hand } = game;
      if (game.phase === 'scores') {
        game = system(game, { type: 'nextHand' }, { random });
        continue;
      }
      if (hand.winner !== null) game = later(game);
      else if (random(10) === 0) game = system(system(game, { type: 'skip', turn: hand.turn.id }), { type: 'back', seat: hand.turn.seat });
      else {
        const { legal } = hokm.viewFor(game, hand.turn.seat, 0);
        const turn = hand.turn.id;
        game = act(game, hand.stage === 'trump' ? { type: 'trump', turn, suit: 'clubs' }
          : hand.stage === 'throw' ? { type: 'throw', turn, cards: hand.hands[hand.turn.seat].slice(0, hand.turn.seat === hand.hakem ? 3 : 2) }
            : hand.stage === 'pick' ? { type: 'pick', turn, keep: random(2) === 0 }
              : { type: 'card', turn, card: legal[random(legal.length)] });
      }
    }
    expect(Math.max(...totals(game))).toBeGreaterThanOrEqual(7);
    expect(game.results.every(({ hakem, side, points }) => points !== 3 || sideOf(game, hakem) !== side)).toBe(true);
  }
});

it.each([2, 3, 4])('shows nobody anything that depends on hidden cards: %i players', players => {
  const random = seeded(players);
  let game = newGame(players);
  for (let step = 0; step < 60 && game.phase === 'playing'; step++) {
    for (const you of game.seats) {
      const others = game.seats.filter(seat => seat !== you);
      const other = structuredClone(game);
      const { hand } = other;
      const isMine = hand.turn.seat === you;
      const offered = isMine && hand.stage === 'pick' ? hand.stock.splice(-1) : [];
      // the others' cards, the stock and what was thrown away all change places
      const isBlind = hand.stage === 'trump' && you !== hand.hakem;
      const piles = [...(isBlind ? game.seats : others).map(seat => hand.hands[seat]), hand.stock, hand.thrown];
      const cards = shuffle(piles.flat(), random);
      for (const pile of piles) pile.splice(0, pile.length, ...cards.splice(0, pile.length));
      hand.stock.push(...offered);
      for (const seat of others) delete hand.picked[seat];
      expect(hokm.viewFor(other, you, 0)).toEqual(hokm.viewFor(game, you, 0));
    }
    const { stage, turn, hands, winner } = game.hand;
    if (winner !== null) game = later(game);
    else if (stage === 'trump') game = name(game);
    else if (stage === 'throw') game = act(game, { type: 'throw', turn: turn.id, cards: hands[turn.seat].slice(0, turn.seat === game.hand.hakem ? 3 : 2) });
    else if (stage === 'pick') game = act(game, { type: 'pick', turn: turn.id, keep: random(2) === 0 });
    else game = play(game, hokm.viewFor(game, turn.seat, 0).legal[0]);
  }
});
