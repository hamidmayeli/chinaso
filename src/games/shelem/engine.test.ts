import { describe, expect, it } from 'vitest';
import type { CardId, Suit } from '../../game/cards';
import { c, cs, seeded } from '../../test/cards';
import { exampleBid, exampleScores } from '../../i18n/shelemRules';
import type { Context, SystemAction } from '../rules';
import { AUTO_AFTER } from '../table';
import { COLLECT_AFTER } from '../tricks';
import { ownerOf, pointsIn, pointsOf, shelem, totals, type Bid, type ShelemAction, type ShelemGame, type ShelemOptions } from './engine';

const context = (changes: Partial<Context> = {}): Context => ({ now: 0, random: seeded(3), online: () => true, ...changes });
const newGame = (players = 4, seed = 1, target: ShelemOptions['target'] = 1165) =>
  shelem.start(['a', 'b', 'c', 'd'].slice(0, players), { target }, { random: seeded(seed), now: 0 });
const act = (game: ShelemGame, action: ShelemAction, seat = game.hand.turn.seat) => {
  const next = shelem.apply(game, action, context(), seat);
  if (typeof next === 'string') throw new Error(next);
  return next;
};
const system = (game: ShelemGame, action: SystemAction, changes?: Partial<Context>) => shelem.apply(game, action, context(changes));
const later = (game: ShelemGame) => system(game, { type: 'tick' }, { now: Infinity });
const bid = (game: ShelemGame, ...bids: (Bid | 'pass')[]) => bids.reduce((g, b) => act(g, { type: 'bid', turn: g.hand.turn.id, bid: b }), game);
const refusal = (game: ShelemGame, b: Bid) => shelem.apply(game, { type: 'bid', turn: game.hand.turn.id, bid: b }, context(), game.hand.turn.seat);
const bury = (game: ShelemGame, suit: Suit = 'hearts', cards = game.hand.hands[game.hand.turn.seat].slice(0, game.seats.length === 3 ? 6 : 4)) =>
  act(game, { type: 'bury', turn: game.hand.turn.id, suit, cards });
const play = (game: ShelemGame, card: CardId) => act(game, { type: 'card', turn: game.hand.turn.id, card });
const viewFor = (game: ShelemGame, you: string) => shelem.viewFor(game, you, 0);
const passes = (game: ShelemGame) => Array<'pass'>(game.seats.length - 1).fill('pass');
const everyCard = ({ hand }: ShelemGame) => [...Object.values(hand.hands).flat(), ...Object.values(hand.piles).flat(2), ...hand.aside, ...hand.trick.map(p => p.card)].sort((x, y) => x - y);

/** The last trick of a hand in which `a` made the bid, and who had taken what before it. */
const lastTrick = (players: number, theBid: Bid, { hands, taken, tricks, aside = '' }: { hands: string[]; taken: number[]; tricks: number[]; aside?: string }) => {
  const start = newGame(players);
  start.hand.turn = { ...start.hand.turn, seat: 'a', place: 'a' };
  const game = structuredClone(bury(bid(start, theBid, ...(theBid === 'shelem' ? [] : passes(start)))));
  game.seats.forEach((seat, i) => { game.hand.hands[seat] = cs(hands[i]); });
  Object.assign(game.hand, { taken, tricks, aside: aside ? cs(aside) : [] });
  return game;
};
const finish = (game: ShelemGame) => {
  let next = game;
  while (next.hand.winner === null) next = play(next, viewFor(next, next.hand.turn.seat).legal[0]);
  return later(next);
};

describe('dealing', () => {
  it.each([[2, 12, 4, 165, 52], [3, 15, 6, 185, 51], [4, 12, 4, 165, 52]])('with %i players', (players, each, aside, points, cards) => {
    const game = newGame(players);
    expect(Object.values(game.hand.hands).map(hand => hand.length)).toEqual(Array(players).fill(each));
    expect(Object.values(game.hand.piles).flat().map(pile => pile.length)).toEqual(players === 2 ? Array(6).fill(4) : []);
    expect(game.hand.aside).toHaveLength(aside);
    expect(new Set(everyCard(game)).size).toBe(cards);
    expect(pointsIn(game.seats)).toBe(points);
    expect(everyCard(game).reduce((sum, card) => sum + pointsOf(card), 0)).toBe(100);
  });
});

describe('bidding', () => {
  it('goes round until only one is left', () => {
    let game = newGame();
    const { first } = game.hand;
    const order = [first];
    game = bid(game, 100);
    for (const next of [105, 'pass', 110, 115, 'pass'] as const) {
      order.push(game.hand.turn.seat);
      game = bid(game, next);
    }
    // anticlockwise, without whoever passed
    expect(order).toEqual([0, 3, 2, 1, 0, 3].map(i => ['a', 'b', 'c', 'd'][(['a', 'b', 'c', 'd'].indexOf(first) + i) % 4]));
    expect(game.hand).toMatchObject({ stage: 'bid', turn: { seat: order[3] } });
    game = bid(game, 'pass');
    expect(game.hand).toMatchObject({ stage: 'bury', bidder: first, turn: { seat: first } });
    expect(game.hand.hands[first]).toHaveLength(16);
  });

  it('accepts only higher steps of five', () => {
    const game = newGame();
    expect([95, 102, 170, 0, -5].map(b => refusal(game, b))).toEqual(Array(5).fill('badChoice'));
    const next = bid(game, 120);
    expect([115, 120].map(b => refusal(next, b))).toEqual(['badChoice', 'badChoice']);
    expect(typeof refusal(next, 125)).toBe('object');
  });

  it('starts higher with three players, who have more points to win', () => {
    expect(refusal(newGame(3), 105)).toBe('badChoice');
    expect(viewFor(newGame(3), newGame(3).hand.turn.seat)).toMatchObject({ lowest: 110, highest: 185 });
  });

  it('ends at once with a shelem, which also goes over the highest bid', () => {
    const game = bid(newGame(), 165);
    expect(viewFor(game, game.hand.turn.seat).lowest).toBeNull();
    const { seat } = game.hand.turn;
    expect(bid(game, 'shelem').hand).toMatchObject({ stage: 'bury', bidder: seat });
  });

  it.each([2, 3, 4])('deals again when all %i pass, and someone else begins', players => {
    const game = newGame(players);
    const next = bid(game, 'pass', ...passes(game));
    expect(next.hand).toMatchObject({ stage: 'bid', bids: {}, number: 1 });
    expect(next.redeals).toBe(1);
    expect(next.hand.first).not.toBe(game.hand.first);
    expect(next.hand.hands).not.toEqual(game.hand.hands);
  });
});

describe('putting cards aside', () => {
  it('needs as many as there were in the middle, from the own hand', () => {
    const game = bid(newGame(), 100, 'pass', 'pass', 'pass');
    const { turn: { id: turn, seat }, hands } = game.hand;
    const tryIt = (cards: CardId[]) => shelem.apply(game, { type: 'bury', turn, suit: 'clubs', cards }, context(), seat);
    const own = hands[seat];
    expect(tryIt(own.slice(0, 3))).toBe('badChoice');
    expect(tryIt([own[0], own[0], own[1], own[2]])).toBe('badChoice');
    expect(tryIt([...own.slice(0, 3), Object.values(hands).flat().find(card => !own.includes(card))!])).toBe('notYourCard');
    const next = bury(game, 'clubs');
    expect(next.hand).toMatchObject({ stage: 'play', trump: 'clubs', turn: { seat } });
    expect(next.hand.hands[seat]).toHaveLength(12);
  });
});

describe('the score', () => {
  const four = { hands: ['AH', '2C', '3C', '4C'], tricks: [7, 4] };
  it.each<[string, Bid, number[], string, number[]]>([
    // a's side takes the last trick for 15, and has 5 for the cards aside
    ['made', 130, [110, 35], '2D 3D 4D 6D', [130, 35]],
    ['made', 130, [100, 35], '10D 3D 4D 6D', [130, 35]],
    ['failed', 130, [90, 55], '2D 3D 4D 6D', [-130, 55]],
    ['failedDouble', 130, [60, 85], '2D 3D 4D 6D', [-260, 85]],
    ['failed', 130, [65, 80], '2D 3D 4D 6D', [-130, 80]],
  ])('%s with a bid of %i', (outcome, theBid, taken, aside, points) => {
    const [result] = finish(lastTrick(4, theBid, { ...four, taken, aside })).results;
    expect(result).toMatchObject({ outcome, points });
  });

  it('gives the bid for all tricks, and takes everything from the others', () => {
    expect(finish(lastTrick(4, 120, { ...four, tricks: [11, 0], taken: [145, 0], aside: '2D 3D 4D 6D' })).results[0]).toMatchObject({ outcome: 'allTricks', points: [120, -165] });
  });

  it('counts a shelem double', () => {
    expect(finish(lastTrick(4, 'shelem', { ...four, tricks: [11, 0], taken: [145, 0], aside: '2D 3D 4D 6D' })).results[0]).toMatchObject({ outcome: 'shelem', points: [330, -330] });
  });

  it('ends a shelem with the first trick that is lost', () => {
    const game = lastTrick(4, 'shelem', { hands: ['2C 3C', 'AC 4C', '5C 6C', '7C 8C'], tricks: [3, 0], taken: [30, 0] });
    const next = finish(game);
    expect(next.phase).toBe('scores');
    expect(next.results[0]).toMatchObject({ outcome: 'shelemFailed', points: [-165, 165] });
  });

  it('is for each alone with three players', () => {
    const [result] = finish(lastTrick(3, 110, { hands: ['AH', '2C', '3C'], tricks: [7, 4, 3], taken: [65, 45, 50], aside: '2D 3D 4D 6D 7D 8D' })).results;
    // 65 + 15 + 10 for the two tricks aside; the others together have more than half
    expect(result).toMatchObject({ outcome: 'failedDouble', taken: [90, 45, 50], points: [-220, 45, 50] });
  });
});

it('agrees with the examples in the rules', () => {
  for (const [taken, own, others] of exampleScores) {
    const game = lastTrick(4, exampleBid, { hands: ['AH', '2C', '3C', '4C'], tricks: [7, 4], taken: [taken - 20, 165 - taken], aside: '2D 3D 4D 6D' });
    expect(finish(game).results[0].points).toEqual([own, others]);
  }
});

describe('the end', () => {
  const at = (points: number[], target: ShelemOptions['target'] = 505) => {
    const game = lastTrick(4, 130, { hands: ['AH', '2C', '3C', '4C'], tricks: [7, 4], taken: [110, 35], aside: '2D 3D 4D 6D' });
    return finish({ ...game, options: { target }, results: [{ hand: 1, bidder: 'a', bid: 100, trump: 'hearts', side: 0, outcome: 'made', taken: [0, 0], points }] });
  };
  it('comes at the target, and the highest wins', () => {
    expect(at([370, 0]).phase).toBe('scores');
    expect(at([375, 0]).phase).toBe('over');
    const both = at([400, 500]);
    expect(both.phase).toBe('over');
    expect(viewFor(both, 'a').winners).toEqual(['b', 'd']);
  });
  it('also comes when someone falls that far below zero', () => {
    const game = at([0, -540]);
    expect(game.phase).toBe('over');
    expect(viewFor(game, 'b').winners).toEqual(['a', 'c']);
  });
  it('waits while the best are equal', () => {
    expect(at([400, 495]).phase).toBe('scores');
  });
});

describe('two players', () => {
  const started = () => bury(bid(newGame(2), 100, 'pass'));
  /** Everyone plays the first card they may, until the trick is whole. */
  const trick = (from: ShelemGame) => {
    let game = from;
    while (game.hand.winner === null) game = play(game, viewFor(game, game.hand.turn.seat).legal[0]);
    return game;
  };

  it('go from hand to hand, then from piles to piles, and lead from the hand again', () => {
    let game = started();
    const leader = game.hand.turn.seat;
    const other = leader === 'a' ? 'b' : 'a';
    for (let i = 0; i < 12; i++) {
      const { seat } = game.hand.turn;
      const second = seat === leader ? other : leader;
      game = trick(game);
      expect(game.hand.trick.map(({ seat: place }) => place)).toEqual([seat, second, `${seat}+`, `${second}+`]);
      const winner = ownerOf(game.hand.winner!);
      game = later(game);
      if (i < 11) expect(game.hand.turn).toMatchObject({ seat: winner, place: winner });
    }
    expect(game.phase).toBe('scores');
    expect(game.results[0].taken.reduce((x, y) => x + y)).toBe(165);
  });

  it('must begin with a trump', () => {
    const isClub = (card: CardId) => Math.floor(card / 13) === 2;
    const before = bid(newGame(2), 100, 'pass');
    const game = bury(before, 'clubs', before.hand.hands[before.hand.first].filter(card => !isClub(card)).slice(0, 4));
    const { id: turn, seat } = game.hand.turn;
    const own = game.hand.hands[seat];
    expect(own.some(isClub) && !own.every(isClub)).toBe(true);
    expect(viewFor(game, seat).legal.every(isClub)).toBe(true);
    expect(shelem.apply(game, { type: 'card', turn, card: own.find(card => !isClub(card))! }, context(), seat)).toBe('trumpFirst');
    // later on they may lead anything
    const next = later(trick(game));
    expect(viewFor(next, next.hand.turn.seat).legal).toHaveLength(11);
  });

  it('see the top cards of all piles once both hands have played, and only those', () => {
    let game = started();
    const tops = () => game.seats.map(you => viewFor(game, you).grounds.flatMap(({ piles }) => piles.map(pile => pile.top)));
    expect(tops()).toEqual([Array(6).fill(null), Array(6).fill(null)]);
    game = play(game, viewFor(game, game.hand.turn.seat).legal[0]);
    expect(tops()[0]).toEqual(Array(6).fill(null));
    game = play(game, viewFor(game, game.hand.turn.seat).legal[0]);
    const { piles, turn: { seat, id: turn } } = game.hand;
    expect(tops()[0]).toEqual(['a', 'b'].flatMap(owner => piles[owner].map(pile => pile.at(-1))));
    expect(tops()[1]).toEqual(tops()[0]);
    for (const card of [piles[seat][0][0], game.hand.hands[seat][0]]) expect(shelem.apply(game, { type: 'card', turn, card }, context(), seat)).toBe('notYourCard');
    // the next card is turned up
    const [card] = viewFor(game, seat).legal;
    const at = piles[seat].findIndex(pile => pile.at(-1) === card);
    game = play(game, card);
    expect(viewFor(game, 'a').grounds.find(ground => ground.seat === seat)!.piles[at]).toEqual({ top: piles[seat][at][2], count: 3 });
  });
});

describe('what others may know', () => {
  it.each([2, 3, 4])('is never a hand or what was put aside: %i players', players => {
    let game = bid(newGame(players), 'shelem');
    const bidder = game.hand.bidder!;
    const check = () => {
      for (const you of game.seats) {
        const { cards, legal, middle, grounds, ...rest } = viewFor(game, you);
        expect(game.hand.hands[you]).toEqual(expect.arrayContaining([...cards, ...legal, ...middle]));
        expect(grounds.flatMap(ground => ground.piles.map(pile => pile.top)).every(top => top === null)).toBe(true);
        expect(Object.keys(rest).sort()).toEqual(['events', 'hand', 'highest', 'last', 'lowest', 'phase', 'places', 'players', 'redeals', 'results', 'sides', 'target', 'toBury', 'trick', 'turn', 'winner', 'winners']);
        expect(rest.hand).not.toHaveProperty('aside');
      }
    };
    check();
    game = bury(game, 'hearts', game.hand.hands[bidder].toSorted((x, y) => pointsOf(y) - pointsOf(x)).slice(0, players === 3 ? 6 : 4));
    check();
    const taken = (you: string) => Math.max(...viewFor(game, you).sides.map(side => side.taken));
    expect(taken(bidder)).toBeGreaterThan(5);
    for (const you of game.seats.filter(seat => seat !== bidder)) expect(taken(you)).toBe(0);
  });
});

describe('someone who isn\'t there', () => {
  it('passes, and is played for until they are back', () => {
    let game = newGame();
    const { turn: { id: turn, seat } } = game.hand;
    game = system(game, { type: 'skip', turn });
    expect(game.hand.bids[seat]).toBe('pass');
    expect(shelem.turn(game)).toEqual(expect.objectContaining({ id: game.hand.turn.id }));
    game = bury(bid(game, 100, 'pass', 'pass'));
    while (game.hand.turn.seat !== seat) game = play(game, viewFor(game, game.hand.turn.seat).legal[0]);
    expect(shelem.turn(game)).toBeNull();
    expect(shelem.deadline(game)).toBe(AUTO_AFTER);
    expect(later(game).hand.trick.some(({ seat: by }) => by === seat)).toBe(true);
    expect(shelem.deadline(system(game, { type: 'back', seat }))).toBeNull();
  });

  it('puts cards aside too', () => {
    const game = bid(newGame(), 100, 'pass', 'pass', 'pass');
    const next = system(game, { type: 'skip', turn: game.hand.turn.id });
    expect(next.hand).toMatchObject({ stage: 'play' });
    expect(next.hand.aside).toHaveLength(4);
  });
});

it('refuses what isn\'t their turn, and old moves', () => {
  const game = newGame();
  const { id: turn, seat } = game.hand.turn;
  const other = game.seats.find(s => s !== seat)!;
  expect(shelem.apply(game, { type: 'bid', turn, bid: 100 }, context(), other)).toBe('notYourTurn');
  expect(shelem.apply(game, { type: 'bid', turn: turn - 1, bid: 100 }, context(), seat)).toBe('stale');
  expect(shelem.apply(game, { type: 'card', turn, card: c('AH') }, context(), seat)).toBe('stale');
});

it('reads only real actions', () => {
  expect(shelem.parse({ type: 'bid', turn: 1, bid: 'shelem', extra: 1 })).toEqual({ type: 'bid', turn: 1, bid: 'shelem' });
  for (const bad of [{ type: 'bid', turn: 1, bid: '100' }, { type: 'bid', turn: 1 }, { type: 'bury', turn: 1, suit: 'stars', cards: [] }, { type: 'bury', turn: 1, suit: 'hearts', cards: ['x'] }, { type: 'card', turn: 1.5, card: 1 }, { type: 'pick', turn: 1 }]) {
    expect(shelem.parse(bad)).toBeNull();
  }
});

it.each([2, 3, 4])('can be played to the end by %i players, whatever they do', players => {
  for (let seed = 1; seed <= 6; seed++) {
    const random = seeded(seed * 100 + players);
    let game = newGame(players, seed, 505);
    for (let step = 0; game.phase !== 'over'; step++) {
      if (step > 20_000) throw new Error('it never ends');
      if (game.phase === 'scores') {
        const { points, taken, outcome } = game.results.at(-1)!;
        expect(points).toHaveLength(players === 4 ? 2 : players);
        if (outcome !== 'shelemFailed') expect(taken.reduce((x, y) => x + y)).toBe(pointsIn(game.seats));
        game = system(game, { type: 'nextHand' });
        continue;
      }
      if (game.hand.winner !== null) {
        expect(shelem.deadline(game)).toBe(COLLECT_AFTER);
        game = later(game);
        continue;
      }
      expect(new Set(everyCard(game)).size).toBe(everyCard(game).length);
      expect(everyCard(game).length).toBeLessThanOrEqual(52);
      const view = viewFor(game, game.hand.turn.seat);
      if (view.hand.stage === 'bid') game = bid(game, random(40) === 0 ? 'shelem' : view.lowest !== null && random(3) === 0 ? view.lowest : 'pass');
      else if (view.hand.stage === 'bury') game = bury(game, 'spades');
      else game = play(game, view.legal[random(view.legal.length)]);
    }
    expect(Math.max(...totals(game).map(Math.abs))).toBeGreaterThanOrEqual(505);
    expect(viewFor(game, 'a').winners.length).toBe(players === 4 ? 2 : 1);
  }
});
