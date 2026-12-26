import { describe, expect, it } from 'vitest';
import type { CardId } from '../../game/cards';
import { shuffle } from '../../game/deal';
import { c, cs, seeded } from '../../test/cards';
import type { Context, SystemAction } from '../rules';
import { AUTO_AFTER } from '../table';
import { COLLECT_AFTER } from '../tricks';
import { choices, pasur, rankOf, totals, type PasurGame, type PasurOptions } from './engine';

const context = (changes: Partial<Context> = {}): Context => ({ now: 0, random: seeded(3), online: () => true, ...changes });
const newGame = (players = 2, seed = 1, target: PasurOptions['target'] = 62) =>
  pasur.start(['a', 'b', 'c', 'd'].slice(0, players), { target }, { random: seeded(seed), now: 0 });
const tryPlay = (game: PasurGame, card: CardId, take: CardId[], seat = game.hand.turn.seat) =>
  pasur.apply(game, { type: 'card', turn: game.hand.turn.id, card, take }, context(), seat);
const play = (game: PasurGame, card: string, take = '') => {
  const next = tryPlay(game, c(card), take ? cs(take) : []);
  if (typeof next === 'string') throw new Error(next);
  return next;
};
const system = (game: PasurGame, action: SystemAction, changes?: Partial<Context>) => pasur.apply(game, action, context(changes));
const later = (game: PasurGame) => system(game, { type: 'tick' }, { now: Infinity });
const viewFor = (game: PasurGame, you: string) => pasur.viewFor(game, you, 0);
const everyCard = ({ hand }: PasurGame) => [...Object.values(hand.hands).flat(), ...hand.stock, ...hand.table, ...hand.won.flat(), ...(hand.taking ? [hand.taking.card] : [])];

/** `a` has the turn. */
const at = (table: string, hands: string[], hand: Partial<PasurGame['hand']> = {}, players = hands.length) => {
  const game = structuredClone(newGame(players));
  Object.assign(game.hand, { first: 'a', table: table ? cs(table) : [], turn: { ...game.hand.turn, seat: 'a' }, ...hand });
  game.seats.forEach((seat, i) => { game.hand.hands[seat] = hands[i] ? cs(hands[i]) : []; });
  return game;
};
const names = (table: string, card: string) => choices(c(card), cs(table)).map(taken => taken.toSorted((x, y) => x - y));
const sets = (...all: string[]) => all.map(one => cs(one).toSorted((x, y) => x - y));

describe('dealing', () => {
  it.each([[2, 6], [3, 4], [4, 3]])('gives %i players four cards at a time, %i times', (players, deals) => {
    let game = newGame(players);
    expect(new Set(everyCard(game)).size).toBe(52);
    for (let deal = 1; deal <= deals; deal++) {
      expect(game.hand).toMatchObject({ deal, turn: { seat: game.hand.first } });
      expect(Object.values(game.hand.hands).map(cards => cards.length)).toEqual(Array(players).fill(4));
      for (let i = 0; i < 4 * players; i++) {
        game = system(game, { type: 'skip', turn: game.hand.turn.id });
        if (game.hand.taking) game = later(game);
      }
    }
    expect(game.phase).toBe('scores');
    expect(game.hand.stock).toEqual([]);
  });

  it('never opens with a jack, or with three queens or kings', () => {
    for (let seed = 1; seed < 400; seed++) {
      const { hand } = newGame(2, seed);
      const ranks = hand.table.map(rankOf);
      expect(ranks).toHaveLength(4);
      expect(ranks).not.toContain(11);
      for (const rank of [12, 13]) expect(ranks.filter(r => r === rank).length).toBeLessThan(3);
      expect(new Set(everyCard(newGame(2, seed))).size).toBe(52);
    }
  });
});

describe('what a card takes', () => {
  it('is any cards that make 11 with it', () => {
    expect(names('AS 2H 4D 5C KH', '5S')).toEqual(sets('AS 5C', '2H 4D'));
    expect(names('AS AH 9C', '10D')).toEqual(sets('AS', 'AH'));
    expect(names('2H 3H', '7C')).toEqual([]);
    expect(names('AS AH 2D 3C 4S', 'AC')).toEqual(sets('AS 2D 3C 4S', 'AH 2D 3C 4S')); // as many as it needs
    expect(names('AS AH AD 2D 2C 3C', 'AC')).toEqual(sets('AS AH AD 2D 2C 3C'));
    expect(names('10C', 'AS')).toEqual(sets('10C'));
  });
  it('is one king for a king, and one queen for a queen', () => {
    expect(names('KH KD QS', 'KS')).toEqual(sets('KH', 'KD'));
    expect(names('KH JD 5S', 'QS')).toEqual([]);
  });
  it('is everything but kings and queens for a jack', () => {
    expect(names('KH JD 5S QC 2H', 'JS')).toEqual(sets('JD 5S 2H'));
    expect(names('KH QC', 'JS')).toEqual([]);
  });
});

describe('a turn', () => {
  it('leaves everything on the table for a moment, and then goes on', () => {
    const game = play(at('4S KH', ['7C 2D', '3S 3D']), '7C', '4S');
    expect(game.hand).toMatchObject({ table: cs('4S KH'), taking: { seat: 'a', card: c('7C'), took: cs('4S'), surs: 0 } });
    expect(pasur.deadline(game)).toBe(COLLECT_AFTER);
    expect(tryPlay(game, c('3S'), [], 'b')).toBe('stale');
    const next = later(game);
    expect(next.hand).toMatchObject({ table: cs('KH'), taking: null, turn: { seat: 'b' } });
    expect(next.hand.won).toEqual([cs('7C 4S'), []]);
  });

  it('must take when it can, but the player chooses what', () => {
    const game = at('AS 5C 2H 4D', ['5S 9D', '3S 3D']);
    expect(tryPlay(game, c('5S'), [])).toBe('mustTake');
    expect(tryPlay(game, c('5S'), cs('AS 2H'))).toBe('badChoice');
    expect(tryPlay(game, c('5S'), cs('AS 5C 2H'))).toBe('badChoice');
    expect(tryPlay(game, c('5S'), [c('AS'), c('AS')])).toBe('badChoice');
    expect(play(game, '5S', '4D 2H').hand.taking!.took.toSorted((x, y) => x - y)).toEqual(cs('2H 4D').toSorted((x, y) => x - y));
    expect(tryPlay(game, c('3S'), [])).toBe('notYourCard');
    expect(tryPlay(game, c('3S'), [], 'b')).toBe('notYourTurn');
  });

  it('puts the card down when it takes nothing', () => {
    const game = at('KH', ['JS 2D', '3S 3D']);
    expect(tryPlay(game, c('JS'), cs('KH'))).toBe('badChoice');
    expect(play(game, 'JS').hand).toMatchObject({ table: cs('KH JS'), taking: null, placed: { seat: 'a', card: c('JS') }, turn: { seat: 'b' } });
  });
});

describe('a sur', () => {
  const sur = (table: string, card: string, hand = {}) => later(play(at(table, [`${card} 2D`, '3S 3D'], hand), card, table)).hand.surs;
  it('is for clearing the table', () => {
    expect(sur('4S', '7C')).toEqual([1, 0]);
    expect(sur('KH', 'KS')).toEqual([1, 0]);
    expect(sur('4S 3H', '4C')).toEqual([1, 0]);
  });
  it('is not for a jack, nor in the last deal', () => {
    expect(sur('4S', 'JC')).toEqual([0, 0]);
    expect(sur('4S', '7C', { deal: 6 })).toEqual([0, 0]);
    expect(later(play(at('4S KH', ['7C 2D', '3S 3D']), '7C', '4S')).hand.surs).toEqual([0, 0]);
  });
  it('counts twice when a jack takes a lone jack', () => {
    expect(sur('JD', 'JC')).toEqual([2, 0]);
    expect(sur('JD', 'JC', { surs: [0, 1] })).toEqual([1, 0]);
    expect(sur('JD', 'JC', { surs: [0, 3] })).toEqual([0, 1]);
    expect(sur('JD', 'JC', { deal: 6 })).toEqual([0, 0]);
  });
  it('first cancels one of someone else', () => {
    expect(sur('4S', '7C', { surs: [0, 2] })).toEqual([0, 1]);
    expect(sur('4S', '7C', { surs: [1, 0] })).toEqual([2, 0]);
  });
});

describe('the end of a hand', () => {
  /** The last card of the last deal; `a` takes a 4 with it, or nothing. */
  const end = (won: string[], { surs = [0, 0], table = '4S', card = '7H', lastTaker = 'b' } = {}) => {
    const players = won.length === 3 ? 3 : 2;
    const game = at(table, [card, '', ''].slice(0, players), { deal: players === 3 ? 4 : 6, stock: [], won: won.map(cards => (cards ? cs(cards) : [])), surs, lastTaker }, players);
    const next = play(game, card, choices(c(card), cs(table)).length > 0 ? '4S' : '');
    return next.hand.taking ? later(next) : next;
  };

  it('gives what is left to whoever took last', () => {
    expect(end(['', ''], { table: '4S 10D AS' }).results[0].counts[0]).toMatchObject({ tenOfDiamonds: 3, aces: 1 });
    expect(end(['', ''], { table: '5S 10D AS' }).results[0].counts[1]).toMatchObject({ tenOfDiamonds: 3, aces: 1 });
  });

  it('counts clubs, the ten of diamonds, the two of clubs, aces, jacks and surs', () => {
    const { counts } = end(['2C 3C 4C 5C 6C 7C 8C AS JD JH', '9C 10D AH'], { surs: [0, 2] }).results[0];
    expect(counts).toEqual([
      { clubs: 7, clubPoints: 7, tenOfDiamonds: 0, twoOfClubs: 2, aces: 1, jacks: 2, surs: 0, total: 12 },
      { clubs: 1, clubPoints: 0, tenOfDiamonds: 3, twoOfClubs: 0, aces: 1, jacks: 0, surs: 10, total: 14 },
    ]);
  });

  it.each([
    [['2C 3C 4C 5C 6C', '7C 8C 9C 10C JC', 'QC KC AC'], [0, 0, 7]],
    [['2C 3C 4C 5C 6C', '7C 8C 9C 10C', 'JC QC KC AC'], [7, 0, 0]],
    [['2C 3C 4C 5C 6C 7C', '8C 9C 10C JC QC KC', 'AC'], [0, 0, 7]],
  ])('gives the clubs to the third player when the best are equal: %j', (won, points) => {
    expect(end(won).results[0].counts.map(side => side.clubPoints)).toEqual(points);
  });
});

describe('the end of the game', () => {
  const last = (mine: number, theirs: number) => {
    const nothing = { clubs: 0, clubPoints: 0, tenOfDiamonds: 0, twoOfClubs: 0, aces: 0, jacks: 0, surs: 0 };
    const game = at('4S', ['7H', ''], { deal: 6, stock: [], won: [cs('2C 3C 4C 5C 6C 7C 8C'), cs('AS AH AD AC JC JD JH JS')] });
    game.results = [{ hand: 1, counts: [{ ...nothing, total: mine }, { ...nothing, total: theirs }] }];
    return later(play(game, '7H', '4S')); // 9 and 8 points
  };
  it('is at 62, for the highest', () => {
    expect(last(52, 0).phase).toBe('scores');
    expect(last(53, 0).phase).toBe('over');
    const both = last(54, 60);
    expect([both.phase, viewFor(both, 'a').winners]).toEqual(['over', ['b']]);
    expect(last(59, 60).phase).toBe('scores');
  });
});

it('makes teams of four players', () => {
  const game = later(play(at('4S', ['7C 2D', '3S', '3D', '5D']), '7C', '4S'));
  expect(viewFor(game, 'c').sides).toMatchObject([{ seats: ['a', 'c'], won: 2, clubs: 1, surs: 1 }, { seats: ['b', 'd'], won: 0 }]);
  expect(game.hand.turn.seat).toBe('d'); // anticlockwise
});

it.each([2, 3, 4])('shows nobody anything that depends on hidden cards: %i players', players => {
  const game = later(system(newGame(players), { type: 'skip', turn: newGame(players).hand.turn.id }));
  for (const you of game.seats) {
    const other = structuredClone(game);
    const piles = [...game.seats.filter(seat => seat !== you).map(seat => other.hand.hands[seat]), other.hand.stock];
    const cards = shuffle(piles.flat(), seeded(5));
    for (const pile of piles) pile.splice(0, pile.length, ...cards.splice(0, pile.length));
    expect(viewFor(other, you)).toEqual(viewFor(game, you));
  }
});

it('plays for someone who is away until they are back', () => {
  let game = newGame(3);
  const { id: turn, seat } = game.hand.turn;
  game = system(game, { type: 'skip', turn });
  expect(game.hand.hands[seat]).toHaveLength(3);
  const collected = (from: PasurGame) => (from.hand.taking ? system(from, { type: 'tick' }, { now: COLLECT_AFTER }) : from);
  game = collected(game);
  for (let i = 0; i < 2; i++) {
    const [card] = game.hand.hands[game.hand.turn.seat];
    const next = tryPlay(game, card, choices(card, game.hand.table)[0] ?? []) as PasurGame;
    game = collected(next);
  }
  expect(game.hand.turn.seat).toBe(seat);
  expect([pasur.turn(game), pasur.deadline(game)]).toEqual([null, expect.any(Number)]);
  expect([0, COLLECT_AFTER].map(from => from + AUTO_AFTER)).toContain(pasur.deadline(game));
  expect(later(game).hand.hands[seat]).toHaveLength(2);
  expect(pasur.deadline(system(game, { type: 'back', seat }))).toBeNull();
});

it('reads only real actions', () => {
  expect(pasur.parse({ type: 'card', turn: 1, card: 2, take: [3], x: 1 })).toEqual({ type: 'card', turn: 1, card: 2, take: [3] });
  for (const bad of [{ type: 'card', turn: 1, card: 2 }, { type: 'card', turn: 1, card: 2, take: ['3'] }, { type: 'card', turn: 1, take: [] }, { type: 'bid', turn: 1 }]) expect(pasur.parse(bad)).toBeNull();
});

it.each([2, 3, 4])('can be played to the end by %i players, whatever they do', players => {
  for (let seed = 1; seed <= 6; seed++) {
    const random = seeded(seed * 50 + players);
    let game = newGame(players, seed);
    for (let step = 0; game.phase !== 'over'; step++) {
      if (step > 5_000) throw new Error('it never ends');
      if (game.phase === 'scores') {
        const { counts } = game.results.at(-1)!;
        expect(counts.reduce((sum, side) => sum + side.total - side.surs, 0)).toBe(20);
        game = system(game, { type: 'nextHand' });
      } else if (game.hand.taking) game = later(game);
      else {
        expect(new Set(everyCard(game)).size).toBe(52);
        expect(game.hand.surs.filter(n => n > 0).length).toBeLessThan(2);
        const cards = viewFor(game, game.hand.turn.seat).cards;
        const card = cards[random(cards.length)];
        const possible = choices(card, game.hand.table);
        const next = tryPlay(game, card, possible.length > 0 ? possible[random(possible.length)] : []);
        if (typeof next === 'string') throw new Error(next);
        game = next;
      }
    }
    expect(Math.max(...totals(game))).toBeGreaterThanOrEqual(62);
    expect(viewFor(game, 'a').winners).toHaveLength(players === 4 ? 2 : 1);
  }
});
