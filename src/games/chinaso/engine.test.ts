import { describe, expect, it } from 'vitest';
import { c, cs, seeded } from '../../test/cards';
import { act, botAction, context, everyCard, hoarderAction, newGame, now, refusal, system } from '../../test/games';
import { allCards, type CardId } from '../cards';
import { apply, totals, UNDO_TIME, winners, type Context, type Game, type Seat } from './engine';
import { readAs, type End } from './sets';

const drawn = (game: Game, from: 'deck' | 'discard' = 'deck', changes?: Partial<Context>) =>
  act(game, game.hand.turn.seat, { type: 'draw', ...now(game), from }, changes);
const discard = (game: Game, card: CardId, changes?: Partial<Context>) =>
  act(game, game.hand.turn.seat, { type: 'discard', ...now(game), card }, changes);
const claim = (game: Game, seat: Seat, want: boolean, changes?: Partial<Context>) =>
  act(game, seat, { type: 'claim', offer: game.hand.offer!.id, want }, changes);
const lay = (...sets: string[]) => ({ type: 'layDown' as const, sets: sets.map(set => ({ cards: cs(set), end: 'high' as End })) });

/** Hand `number` with a's turn, and only the given cards. Everything not given is out of the game. */
function setUp({ number = 1, hands, draw = '2C 3C 4C 5C', pile = 'QD', by = 'c', table = [], drew = true, offer = !drew }: {
  number?: number; hands: Record<Seat, string>; draw?: string; pile?: string; by?: Seat | null;
  table?: { owner: Seat; cards: string }[]; drew?: boolean; offer?: boolean;
}): Game {
  const game = newGame(Object.keys(hands).length);
  const { hand } = game;
  hand.number = number;
  hand.hands = Object.fromEntries(Object.entries(hands).map(([seat, cards]) => [seat, cards ? cs(cards) : []]));
  hand.draw = draw ? cs(draw, 1) : [];
  hand.discard = pile ? cs(pile, 1) : [];
  hand.table = table.map(({ owner, cards }, i) => ({ id: i + 1, owner, meld: readAs(cs(cards), 'high')! }));
  hand.down = [...new Set(table.map(({ owner }) => owner))];
  hand.turn = { ...hand.turn, seat: 'a', drawn: drew ? { card: hand.hands.a[0], from: 'deck' } : null };
  hand.offer = offer ? { id: 99, card: hand.discard.at(-1)!, by, answers: {}, passed: false, deadline: null } : null;
  return game;
}
const SETS = '7H 7S 7C 9H 9S 9C';

describe('starting', () => {
  it('starts at the dealer\'s left, with one card turned up that anyone may claim', () => {
    const game = newGame(4);
    const { hand } = game;
    expect(game.seats[(game.seats.indexOf(hand.dealer) + 1) % 4]).toBe(hand.turn.seat);
    expect(Object.values(hand.hands).map(cards => cards.length)).toEqual([9, 9, 9, 9]);
    expect(hand.discard).toHaveLength(1);
    expect(hand.offer).toMatchObject({ by: null, card: hand.discard[0] });
  });

  it('picks the first dealer at random, and tells everyone who cut a joker', () => {
    const games = Array.from({ length: 60 }, (_, seed) => newGame(4, {}, seed));
    expect(new Set(games.map(game => game.hand.dealer)).size).toBe(4);
    const cutters = games.flatMap(game => game.events.filter(event => event.type === 'cutJoker'));
    expect(cutters.length).toBeGreaterThan(0);
  });
});

describe('a turn', () => {
  const start = setUp({ hands: { a: `${SETS} KD`, b: '2S', c: '3S' }, drew: false });

  it('is draw, then discard', () => {
    expect(refusal(start, 'a', { type: 'discard', ...now(start), card: c('KD') })).toBe('drawFirst');
    const afterDraw = drawn(start);
    expect(afterDraw.hand.hands.a).toContain(c('5C', 1));
    expect(refusal(afterDraw, 'a', { type: 'draw', ...now(afterDraw), from: 'deck' })).toBe('alreadyDrew');
    const settled = claim(afterDraw, 'b', false);
    const next = discard(settled, c('KD'));
    expect(next.hand.turn.seat).toBe('b');
    expect(next.hand.discard.at(-1)).toBe(c('KD'));
  });

  it('ignores anyone else, and late or repeated requests', () => {
    expect(refusal(start, 'b', { type: 'draw', ...now(start), from: 'deck' })).toBe('notYourTurn');
    const request = { type: 'draw' as const, ...now(start), from: 'deck' as const };
    const next = act(start, 'a', request);
    expect(refusal(next, 'a', request)).toBe('stale');
    expect(refusal(start, 'a', { ...request, turn: request.turn - 1 })).toBe('stale');
  });

  it('leaves the given state untouched', () => {
    const before = structuredClone(start);
    drawn(start);
    expect(start).toEqual(before);
  });

  it('does not allow discarding the card just taken, unless it is the last one', () => {
    const took = drawn(start, 'discard');
    expect(took.hand.offer).toBeNull();
    expect(refusal(took, 'a', { type: 'discard', ...now(took), card: c('QD', 1) })).toBe('sameCard');
    let last = setUp({ hands: { a: '9D', b: '2S', c: '3S' }, table: [{ owner: 'a', cards: '7H 7S 7C' }, { owner: 'a', cards: '9H 9S 9C' }], drew: false });
    last = drawn(last, 'discard');
    last = act(last, 'a', { type: 'play', ...now(last), card: c('9D'), set: 2, end: 'high' });
    last = discard(last, c('QD', 1));
    expect(last.results[0]).toMatchObject({ winner: 'a', chinaso: false });
  });

  it('refuses cards that are not in the hand', () => {
    const game = setUp({ hands: { a: SETS, b: '2S', c: '3S' } });
    expect(refusal(game, 'a', { type: 'discard', ...now(game), card: c('2S') })).toBe('notYourCard');
    expect(refusal(game, 'a', { ...lay('7H 7S 7C', '2S 2H 2D'), ...now(game) })).toBe('notYourCard');
  });
});

describe('laying down', () => {
  const game = setUp({ hands: { a: `${SETS} 7D 2H 3H 4H KD KS KC`, b: '2S', c: '3S' } });
  const tryLay = (...sets: string[]) => refusal(game, 'a', { ...lay(...sets), ...now(game) });

  it('needs exactly the sets of the hand, all at once', () => {
    expect(tryLay('7H 7S 7C')).toBe('wrongSets');
    expect(tryLay('7H 7S 7C', '2H 3H 4H')).toBe('wrongSets');
    expect(tryLay('7H 7S 7C', '9H 9S KD')).toBe('badSet');
    expect(tryLay('7H 7S 7C', '7H 7S 7D')).toBe('notYourCard');
    expect(tryLay('7H 7S 7C 7D', '9H 9S 9C')).toBeNull();
  });

  it('happens once, and a discard is still needed', () => {
    let next = act(game, 'a', { ...lay('7H 7S 7C', '9H 9S 9C'), ...now(game) });
    expect(next.hand.turn.seat).toBe('a');
    expect(next.hand.table.map(set => set.owner)).toEqual(['a', 'a']);
    next = act(next, 'a', { type: 'play', ...now(next), card: c('7D'), set: 1, end: 'high' }); // in the same turn
    expect(discard(next, c('2H')).hand.turn.seat).toBe('b');
  });

  it('allows two sets of the same rank', () => {
    const eights = setUp({ hands: { a: '8H 8S 8C 8D 2H', b: '2S', c: '3S' } });
    const more = cs('8H 8S', 1);
    eights.hand.hands.a.push(...more);
    const sets = [{ cards: cs('8H 8S 8C'), end: 'high' as End }, { cards: [c('8D'), ...more], end: 'high' as End }];
    expect(refusal(eights, 'a', { type: 'layDown', sets, ...now(eights) })).toBeNull();
  });

  it('may include more sets than required, of either kind', () => {
    const game = setUp({ hands: { a: '7H 7S 7C 9H 9S 9C 2D 3D 4D KD', b: '2S 3S', c: '4S' } });
    const next = act(game, 'a', { ...lay('7H 7S 7C', '9H 9S 9C', '2D 3D 4D'), ...now(game) });
    expect(next.hand.table).toHaveLength(3);
    // the last card may still be discarded, which makes it a chinaso
    expect(discard(next, c('KD')).results).toMatchObject([{ winner: 'a', chinaso: true }]);
    expect(refusal(game, 'a', { ...lay('7H 7S 7C', '2D 3D 4D'), ...now(game) })).toBe('wrongSets');
  });

  it('may be done again on a later turn, with any sets', () => {
    const table = [{ owner: 'a', cards: '7H 7S 7C' }, { owner: 'a', cards: '9H 9S 9C' }];
    const game = setUp({ hands: { a: '2D 3D 4D KD KS KC', b: '2S 3S', c: '4S' }, table });
    const next = act(game, 'a', { ...lay('2D 3D 4D'), ...now(game) });
    expect(next.hand.table).toHaveLength(3);
    expect(next.hand.down).toEqual(['a']);
    expect(refusal(game, 'a', { ...lay('2D 3D KD'), ...now(game) })).toBe('badSet');
    expect(refusal(game, 'a', { ...lay(), ...now(game) })).toBe('wrongSets');
    // the first sets were laid down in an earlier turn
    expect(act(game, 'a', { ...lay('2D 3D 4D', 'KD KS KC'), ...now(game) }).results).toMatchObject([{ winner: 'a', chinaso: false }]);
  });

  it('comes before playing on any set', () => {
    const early = setUp({ hands: { a: '7D 2H', b: '2S', c: '3S' }, table: [{ owner: 'b', cards: '7H 7S 7C' }] });
    expect(refusal(early, 'a', { type: 'play', ...now(early), card: c('7D'), set: 1, end: 'high' })).toBe('notDown');
  });
});

describe('playing on sets', () => {
  const table = [{ owner: 'a', cards: '7H 7S 7C' }, { owner: 'b', cards: '8H * 10H' }];
  const game = setUp({ number: 4, hands: { a: '9H 7D ** KD', b: '2S', c: '3S' }, table });
  const play = (card: CardId, set: number, end: End = 'high') => ({ type: 'play' as const, ...now(game), card, set, end });

  it('works on your own and other players\' sets', () => {
    expect(act(game, 'a', play(c('7D'), 1)).hand.table[0].meld.cards).toHaveLength(4);
    expect(refusal(game, 'a', play(c('KD'), 1))).toBe('doesNotFit');
    expect(refusal(game, 'a', play(c('7D'), 9))).toBe('doesNotFit');
  });

  it('swaps a joker, which stays in the set at the chosen end', () => {
    const next = act(game, 'a', play(c('9H'), 2, 'low'));
    expect(next.hand.table[1].meld).toMatchObject({ low: 7, cards: [c('*'), c('8H'), c('9H'), c('10H')] });
    expect(next.hand.hands.a).toEqual(cs('7D ** KD'));
  });

  it('refuses a second joker in another player\'s set', () => {
    expect(refusal(game, 'a', play(c('**'), 2))).toBe('doesNotFit');
    expect(refusal(game, 'a', play(c('**'), 1))).toBeNull();
  });
});

describe('taking a discard outside your turn', () => {
  // clockwise: a (now), b, c, d, e; e discarded
  const hands = { a: '2S 2H', b: '3S', c: '4S', d: '5S', e: '6S' };
  const start = setUp({ hands, by: 'e', drew: false });

  it('gives the current player the first choice', () => {
    const game = drawn(claim(start, 'b', true), 'discard');
    expect(game.hand.hands.a).toContain(c('QD', 1));
    expect(game.hand.hands.b).toEqual(cs('3S'));
  });

  it('then goes clockwise from the current player', () => {
    let game = claim(claim(start, 'd', true), 'c', true);
    game = drawn(game);
    expect(game.hand.offer).not.toBeNull(); // b may still want it
    game = claim(game, 'b', false);
    expect(game.hand.offer).toBeNull();
    expect(game.hand.hands).toMatchObject({ c: [c('4S'), c('QD', 1)], d: cs('5S') });
    expect(game.hand.discard).toEqual([]);
    expect(game.hand.turn.seat).toBe('a');
  });

  it('settles at once when the first in line wants it', () => {
    expect(claim(drawn(start), 'b', true).hand.hands.b).toHaveLength(2);
  });

  it('is not for the discarder, the current player, or anyone who has laid down', () => {
    for (const seat of ['a', 'e']) {
      expect(refusal(start, seat, { type: 'claim', offer: 99, want: true })).toBe('cannotClaim');
    }
    const down = setUp({ hands, by: 'e', drew: false, table: [{ owner: 'b', cards: '7H 7S 7C' }] });
    expect(refusal(down, 'b', { type: 'claim', offer: 99, want: true })).toBe('cannotClaim');
    expect(drawn(down, 'discard').hand.hands.a).toContain(c('QD', 1));
  });

  it('waits until the deadline, not a moment longer', () => {
    let game = claim(drawn(start, 'deck', { now: 1000 }), 'd', true, { now: 2000 });
    expect(game.hand.offer!.deadline).toBe(9000);
    expect(apply(game, { type: 'tick' }, context({ now: 8999 }))).toBe(game);
    const offer = game.hand.offer!.id;
    game = apply(game, { type: 'tick' }, context({ now: 9000 }));
    expect(game.hand.hands.d).toHaveLength(2);
    expect(refusal(game, 'b', { type: 'claim', offer, want: true })).toBe('stale');
  });

  it('ignores an answer after the deadline, even before the host noticed the time', () => {
    const game = claim(drawn(start), 'c', true);
    const late = claim(game, 'b', true, { now: 9999 });
    expect(late.hand.hands).toMatchObject({ b: cs('3S'), c: [c('4S'), c('QD', 1)] });
  });

  it('has no deadline when the host chose no limit', () => {
    const unlimited = { ...start, options: { ...start.options, claimSeconds: null } };
    const game = drawn(unlimited);
    expect(apply(game, { type: 'tick' }, context({ now: 1e12 }))).toBe(game);
  });

  it('gives everyone the full time again after the host was away', () => {
    const game = apply(drawn(start), { type: 'restartClock' }, context({ now: 50_000 }));
    expect(game.hand.offer!.deadline).toBe(58_000);
  });

  it('does not wait for players who are offline', () => {
    const online = (seat: Seat) => seat !== 'b';
    let game = claim(claim(start, 'c', false), 'd', false);
    game = drawn(game, 'deck', { online });
    expect(game.hand.offer).toBeNull();
  });

  it('holds up only the end of the turn', () => {
    let game = drawn(start);
    expect(refusal(game, 'a', { type: 'discard', ...now(game), card: c('2S') })).toBe('waitForClaims');
    for (const seat of ['b', 'c', 'd']) game = claim(game, seat, false);
    expect(refusal(game, 'a', { type: 'discard', ...now(game), card: c('2S') })).toBeNull();
  });

  it('never exists with two players', () => {
    const game = drawn(setUp({ hands: { a: '2S', b: '3S' }, by: 'b', drew: false }));
    expect(game.hand.offer).toBeNull();
  });
});

describe('when the draw pile runs out', () => {
  it('shuffles the discard pile, except the top card', () => {
    const start = setUp({ hands: { a: '2S', b: '3S', c: '4S' }, draw: '', pile: '5H 6H 7H QD', drew: false });
    const game = drawn(start);
    expect([...game.hand.draw, ...game.hand.hands.a].sort()).toEqual([...cs('5H 6H 7H', 1), c('2S')].sort());
    expect(game.hand.discard).toEqual([c('QD', 1)]);
    const orders = new Set(Array.from({ length: 30 }, (_, seed) => String(drawn(start, 'deck', { random: seeded(seed) }).hand.draw)));
    expect(orders.size).toBeGreaterThan(1);
    expect(claim(game, 'b', true).hand.hands.b).toContain(c('QD', 1)); // still on offer
  });

  it('makes the player take the only discard, and ends the hand after a whole round', () => {
    let game = setUp({ hands: { a: '2S 5S', b: '3S 6S', c: '4S 8S' }, draw: '', drew: false });
    game.hand.dryTurns = 1;
    expect(refusal(game, 'a', { type: 'draw', ...now(game), from: 'deck' })).toBe('mustTake');
    for (const card of ['2S', '3S', '4S']) {
      expect(game.phase).toBe('playing');
      game = discard(drawn(game, 'discard'), c(card));
    }
    expect(game.phase).toBe('scores');
    expect(game.results[0]).toEqual({ hand: 1, winner: null, chinaso: false, points: { a: 15, b: 8, c: 11 } });
  });
});

describe('going out', () => {
  const table = [{ owner: 'a', cards: '7H 7S 7C' }, { owner: 'b', cards: '9H 9S 9C' }];
  const others = { b: '2S KS', c: 'AS * 10H' };

  it('works with a final discard, and scores the other hands', () => {
    const game = discard(setUp({ hands: { a: 'KD', ...others }, table }), c('KD'));
    expect(game.phase).toBe('scores');
    expect(game.results).toEqual([{ hand: 1, winner: 'a', chinaso: false, points: { a: 0, b: 12, c: 80 } }]);
  });

  it('works by playing the last card on someone\'s set', () => {
    const game = setUp({ hands: { a: '9D', ...others }, table });
    expect(act(game, 'a', { type: 'play', ...now(game), card: c('9D'), set: 2, end: 'high' }).results[0].winner).toBe('a');
  });

  it('waits while others may still claim the discard', () => {
    const game = drawn(setUp({ hands: { a: '9D', ...others }, table, by: 'b', drew: false }));
    expect(refusal(game, 'a', { type: 'play', ...now(game), card: c('9D'), set: 2, end: 'high' })).toBeNull(); // one card is left
    const played = act(game, 'a', { type: 'play', ...now(game), card: c('9D'), set: 2, end: 'high' });
    expect(refusal(played, 'a', { type: 'discard', ...now(played), card: played.hand.hands.a[0] })).toBe('waitForClaims');
  });

  describe('the cards that are left', () => {
    const held = { b: '2H 2D 2S AH 3H', c: '2C 3C 4C 5C 6C' };

    it('are free in sets, whatever the hand requires and whether or not they were laid down', () => {
      const game = discard(setUp({ number: 7, hands: { a: 'KD', ...held }, table }), c('KD'));
      expect(game.hand.down).not.toContain('c');
      expect(game.results[0].points).toEqual({ a: 0, b: 4, c: 0 });
    });

    it('double after a chinaso', () => {
      const game = setUp({ hands: { a: SETS, ...held } });
      expect(act(game, 'a', { ...lay('7H 7S 7C', '9H 9S 9C'), ...now(game) }).results[0].points).toEqual({ a: 0, b: 8, c: 0 });
    });

    it('are free in sets when nobody wins', () => {
      let game = setUp({ hands: { a: '2S 5S', b: '3S 7H 7S 7C', c: '4S 8S' }, draw: '', drew: false });
      game.hand.dryTurns = 1;
      for (const card of ['2S', '3S', '4S']) game = discard(drawn(game, 'discard'), c(card));
      expect(game.results[0]).toMatchObject({ winner: null, points: { a: 15, b: 2, c: 11 } }); // b took the 2 of spades
    });

    it('are kept for everyone to see', () => {
      const game = discard(setUp({ hands: { a: 'KD', ...held }, table }), c('KD'));
      const { a, b, c: third } = game.hand.shown!;
      expect(a).toEqual({ sets: [], loose: [] });
      expect(b.sets.map(set => [...set].sort())).toEqual([cs('AH 2H 3H').sort()]);
      expect([...b.loose].sort()).toEqual(cs('2D 2S').sort());
      expect(third.loose).toEqual([]);
    });
  });

  describe('chinaso', () => {
    const layAll = (game: Game) => act(game, 'a', { ...lay('7H 7S 7C', '9H 9S 9C'), ...now(game) });

    it('counts with every card in sets, and doubles the points', () => {
      const game = layAll(setUp({ hands: { a: SETS, ...others } }));
      expect(game.results).toEqual([{ hand: 1, winner: 'a', chinaso: true, points: { a: 0, b: 24, c: 160 } }]);
    });

    it('counts with a final discard', () => {
      const game = discard(layAll(setUp({ hands: { a: `${SETS} KD`, ...others } })), c('KD'));
      expect(game.results[0].chinaso).toBe(true);
    });

    it('does not count when someone had laid down, even if they have left', () => {
      const laid = [{ owner: 'b', cards: '9H 9S 9C' }];
      let game = setUp({ hands: { a: '7H 7S 7C 2H 2D 2C', ...others, d: '3S' }, table: laid });
      const gone = apply(game, { type: 'remove', seat: 'b' }, context());
      for (game of [game, gone]) {
        game = act(game, 'a', { ...lay('7H 7S 7C', '2H 2D 2C'), ...now(game) });
        expect(game.results[0]).toMatchObject({ winner: 'a', chinaso: false });
      }
    });

    it('does not count when you laid down in an earlier turn', () => {
      const game = setUp({ hands: { a: 'KD', ...others }, table: table.slice(0, 1) });
      expect(discard(game, c('KD')).results[0].chinaso).toBe(false);
    });

    it('waits for claims too, also when the last card goes on a set', () => {
      const last = setUp({ hands: { a: '9D', ...others }, table });
      last.hand.offer = { id: 99, card: c('QD', 1), by: 'b', answers: {}, passed: true, deadline: 8000 };
      expect(refusal(last, 'a', { type: 'play', ...now(last), card: c('9D'), set: 2, end: 'high' })).toBe('waitForClaims');
      const game = setUp({ hands: { a: SETS, ...others }, by: 'c' });
      game.hand.offer = { id: 99, card: c('QD', 1), by: 'c', answers: {}, passed: true, deadline: 8000 };
      expect(refusal(game, 'a', { ...lay('7H 7S 7C', '9H 9S 9C'), ...now(game) })).toBe('waitForClaims');
    });
  });
});

describe('between hands and at the end', () => {
  const finish = (game: Game) => {
    game.hand.hands[game.hand.turn.seat] = [c('KD')];
    game.hand.down = [...game.seats];
    game.hand.offer = null;
    game.hand.turn.drawn = { card: c('KD'), from: 'deck' };
    return discard(game, c('KD'));
  };

  it('moves the deal to the left once everyone online is ready', () => {
    let game = newGame(3);
    const { dealer } = game.hand;
    game = finish(game);
    const ready = { type: 'ready' as const, hand: 1 };
    game = act(game, 'a', ready);
    expect(act(game, 'a', ready)).toBe(game);
    game = act(game, 'b', ready, { online: seat => seat !== 'c' });
    expect(game.phase).toBe('playing');
    expect(game.hand.number).toBe(2);
    expect(game.hand.dealer).toBe(game.seats[(game.seats.indexOf(dealer) + 1) % 3]);
    expect(refusal(game, 'c', ready)).toBe('stale');
    expect(refusal({ ...finish(game) }, 'c', ready)).toBe('stale'); // ready for the hand before
  });

  it.each([[false, [1, 2, 3, 4, 5, 6, 7]], [true, [1, 2, 3, 6, 7]]])('plays the right hands (express: %s)', (express, numbers) => {
    let game = newGame(2, { express });
    const played: number[] = [];
    for (;;) {
      played.push(game.hand.number);
      game = finish(game);
      if (game.phase === 'over') break;
      game = apply(game, { type: 'nextHand' }, context());
    }
    expect(played).toEqual(numbers);
  });

  it('gives a shared win for equal lowest totals', () => {
    const game: Game = { ...newGame(3), phase: 'over' };
    game.results = [{ hand: 1, winner: 'a', chinaso: false, points: { a: 0, b: 30, c: 10 } }, { hand: 2, winner: 'c', chinaso: true, points: { a: 10, b: 5, c: 0 } }];
    expect(totals(game)).toEqual({ a: 10, b: 35, c: 10 });
    expect(winners(game)).toEqual(['a', 'c']);
  });
});

describe('players who are away', () => {
  const start = setUp({ hands: { a: '2S 9D *', b: '3S', c: '4S', d: '5S' }, by: 'd', drew: false });
  const skip = (game: Game) => apply(game, { type: 'skip', turn: game.hand.turn.id }, context());

  it('passes the same discard on when they had not drawn', () => {
    const game = skip(start);
    expect(game.hand.turn.seat).toBe('b');
    expect(game.hand.hands.a).toEqual(start.hand.hands.a);
    expect(drawn(game, 'discard').hand.hands.b).toContain(c('QD', 1));
    expect(refusal(game, 'd', { type: 'claim', offer: 99, want: true })).toBe('cannotClaim');
    expect(refusal(game, 'a', { type: 'claim', offer: 99, want: true })).toBeNull();
  });

  it('discards the card they drew, or else their most expensive one that is not a joker', () => {
    const game = drawn(start);
    expect(skip(game).hand.discard.at(-1)).toBe(c('5C', 1));
    const played = structuredClone(game);
    played.hand.hands.a = cs('2S 9D *');
    expect(skip(played).hand.discard.at(-1)).toBe(c('9D'));
  });

  it('leaves their free sets alone', () => {
    const game = setUp({ hands: { a: 'KS KH KD 2C', b: '3S', c: '4S' } });
    game.hand.turn.drawn = { card: c('9D'), from: 'deck' }; // already played on a set
    expect(skip(game).hand.discard.at(-1)).toBe(c('2C'));
  });

  it('gives an open claim to whoever already asked', () => {
    const next = skip(drawn(claim(start, 'c', true)));
    expect(next.hand.hands.c).toContain(c('QD', 1));
    expect(next.hand.turn.seat).toBe('b');
  });

  it('removes them at the third missed turn in a row', () => {
    const missed = (count: number) => ({ ...start, missed: { a: count } });
    expect(skip(missed(1))).toMatchObject({ missed: { a: 2 }, gone: [] });
    expect(skip(missed(2))).toMatchObject({ gone: ['a'], hand: { turn: { seat: 'b' } } });
    expect(drawn(missed(2)).missed).toEqual({});
    expect(apply(missed(2), { type: 'back', seat: 'a' }, context()).missed).toEqual({});
  });

  it('does not let a player take back their own discard, unless nothing else is left', () => {
    let game = setUp({ hands: { a: '2S 9D', b: '3S' } });
    game = skip(discard(game, c('9D')));
    expect(game.hand.turn.seat).toBe('a');
    expect(refusal(game, 'a', { type: 'draw', ...now(game), from: 'discard' })).toBe('ownDiscard');
    game.hand.draw = [];
    game.hand.discard = [c('9D')];
    expect(refusal(game, 'a', { type: 'draw', ...now(game), from: 'discard' })).toBeNull();
  });

  it('never wins a hand by leaving', () => {
    const cards = { a: `${SETS} KD`, b: '2S KS', c: '3S', d: '4S' };
    let game = setUp({ hands: cards, by: 'd' });
    game = act(game, 'a', { ...lay('7H 7S 7C', '9H 9S 9C'), ...now(game) });
    const next = system(game, { type: 'remove', seat: 'a' });
    expect(next).toMatchObject({ phase: 'playing', results: [], hand: { aside: cs('KD'), turn: { seat: 'b' } } });
    // with the only discard claimed, and nothing to draw, nobody can go on
    game.hand.draw = [];
    game.hand.offer = { id: 99, card: c('QD', 1), by: 'd', answers: { c: true }, passed: true, deadline: 8000 };
    expect(system(game, { type: 'remove', seat: 'a' }).results).toMatchObject([{ winner: null, points: { b: 12, c: 13, d: 4 } }]);
  });

  it('discards for a player who leaves after drawing', () => {
    const next = system(drawn(start), { type: 'remove', seat: 'a' });
    expect(next.hand.discard.at(-1)).toBe(c('5C', 1));
    expect(next.hand).toMatchObject({ aside: cs('2S 9D *'), offer: { by: 'a' }, turn: { seat: 'b' } });
  });

  it('stops waiting for someone who leaves', () => {
    const game = claim(drawn(start), 'c', true);
    expect(system(game, { type: 'remove', seat: 'b' }).hand.hands.c).toContain(c('QD', 1));
    const scores: Game = { ...newGame(3), phase: 'scores', ready: ['a', 'b'] };
    scores.results = [{ hand: 1, winner: 'a', chinaso: false, points: {} }];
    expect(system(scores, { type: 'remove', seat: 'c' })).toMatchObject({ phase: 'playing', hand: { number: 2 } });
  });

  it('ignores a skip for another turn', () => {
    expect(apply(start, { type: 'skip', turn: start.hand.turn.id - 1 }, context())).toBe(start);
  });

  it('puts the hand of a player who leaves aside, and keeps their sets on the table', () => {
    const table = [{ owner: 'b', cards: '7H 7S 7C' }];
    const game = setUp({ hands: { a: '7D 2H', b: '3S', c: '4S' }, table });
    game.hand.down.push('a');
    const next = apply(game, { type: 'remove', seat: 'b' }, context());
    expect(next.hand.aside).toEqual(cs('3S'));
    expect(refusal(next, 'a', { type: 'play', ...now(next), card: c('7D'), set: 1, end: 'high' })).toBeNull();
    const afterwards = discard(next, c('2H')); // the turn skips them from now on
    expect(afterwards.hand.turn.seat).toBe('c');
  });

  it('ends the game when one player is left, who then wins', () => {
    const game = apply(setUp({ hands: { a: '2S', b: '3S' } }), { type: 'remove', seat: 'a' }, context());
    expect(game.phase).toBe('over');
    expect(winners(game)).toEqual(['b']);
  });

  it('deals fewer decks when the group gets smaller', () => {
    let game = newGame(6);
    expect(game.hand.decks).toBe(3);
    game = apply(game, { type: 'remove', seat: game.hand.dealer }, context());
    game.phase = 'scores';
    game = apply(game, { type: 'nextHand' }, context());
    expect(game.hand.decks).toBe(2);
    expect(everyCard(game)).toEqual(allCards(2));
  });
});

describe('whole games between bots', () => {
  it.each([3, 6, 10])('survives reshuffles and hands without a winner, with %i players who never lay down', players => {
    const random = seeded(players);
    let game = newGame(players, {}, players);
    let reshuffles = 0;
    for (let steps = 0; game.phase !== 'over'; steps++) {
      if (steps > 60_000) throw new Error('stuck');
      const { seat, action } = hoarderAction(game, random);
      const next = act(game, seat, action, { random });
      if (next.hand.draw.length > game.hand.draw.length && next.hand.number === game.hand.number) reshuffles++;
      game = next;
      if (steps % 5 === 0) expect(everyCard(game)).toEqual(allCards(game.hand.decks));
    }
    expect(reshuffles).toBeGreaterThan(0);
    expect(game.results.map(result => result.winner)).toEqual(Array(7).fill(null));
  }, 30_000);

  it.each([2, 3, 4, 5, 6, 8, 10])('never loses or duplicates a card with %i players', players => {
    for (let seed = 1; seed <= 3; seed++) {
      const random = seeded(seed * 100 + players);
      let game = newGame(players, { express: seed === 3 }, seed);
      let steps = 0;
      while (game.phase !== 'over') {
        if (++steps > 30_000) throw new Error(`stuck in hand ${game.hand.number}`);
        // sometimes a player misses a turn, and in one game someone leaves
        if (random(200) === 0) game = apply(game, { type: 'skip', turn: game.hand.turn.id }, context({ random }));
        else if (seed === 2 && steps === 100) game = apply(game, { type: 'remove', seat: game.hand.turn.seat }, context({ random }));
        else {
          const { seat, action } = botAction(game, random);
          game = act(game, seat, action, { random });
        }
        if (steps % 5 === 0 || game.phase !== 'playing') expect(everyCard(game)).toEqual(allCards(game.hand.decks));
      }
      if (game.gone.length < players - 1) expect(game.results).toHaveLength(seed === 3 ? 5 : 7);
      game.results.forEach(({ winner, points }) => { if (winner) expect(points[winner]).toBe(0); });
    }
  }, 30_000);
});

describe('putting back a discard that was just taken', () => {
  const start = setUp({ hands: { a: `${SETS} KD`, b: '2S', c: '3S', d: '4S' }, drew: false, by: 'd' });
  const put = (game: Game) => ({ type: 'putBack' as const, ...now(game) });

  it('leaves everything as it was, with the answers of the others', () => {
    const asked = claim(start, 'b', true);
    const taken = drawn(asked, 'discard');
    expect(taken.hand.offer).toBeNull();
    const back = act(taken, 'a', put(taken));
    expect(back.hand).toEqual({ ...asked.hand, turn: { ...asked.hand.turn, step: 2 }, undo: null });
    expect(back.events.at(-1)).toMatchObject({ type: 'putBack', seat: 'a', card: c('QD', 1) });
    // drawing from the deck instead gives it to whoever asked
    expect(drawn(back).hand.hands.b).toContain(c('QD', 1));
  });

  it('is not possible after doing anything else, or for a card from the deck', () => {
    const fromDeck = drawn(start);
    expect(refusal(fromDeck, 'a', put(fromDeck))).toBe('cannotUndo');
    expect(refusal(start, 'a', put(start))).toBe('cannotUndo');
    const taken = drawn(start, 'discard');
    expect(refusal(taken, 'b', put(taken))).toBe('notYourTurn');
    const down = act(taken, 'a', { ...lay('7H 7S 7C', '9H 9S 9C'), ...now(taken) });
    expect(refusal(down, 'a', put(down))).toBe('cannotUndo');
  });
});

describe('taking back a discard', () => {
  const start = setUp({ hands: { a: `${SETS} KD`, b: '2S 5S', c: '3S 6S', d: '4S 8S' } });
  const thrown = discard(start, c('KD'));
  const ask = (game: Game, seat = 'a', changes?: Partial<Context>) => act(game, seat, { type: 'askUndo', undo: game.hand.undo!.id }, changes);
  const answer = (game: Game, seat: Seat, agree: boolean, changes?: Partial<Context>) => act(game, seat, { type: 'answerUndo', undo: game.hand.undo!.id, agree }, changes);
  const all = (game: Game) => ['b', 'c', 'd'].reduce((state, seat) => answer(state, seat, true), game);
  const same = (game: Game) => {
    const { turn, undo, ...hand } = game.hand;
    return { ...hand, undo: undo ?? null, turn: { ...turn, id: 0, step: 0 } };
  };

  it('goes back to before it, once everyone agrees', () => {
    const asked = ask(thrown);
    expect(answer(answer(asked, 'b', true), 'd', true).hand.undo).not.toBeNull();
    const back = all(asked);
    expect(same(back)).toEqual(same(start));
    expect(back.hand.turn.id).toBeGreaterThan(thrown.hand.turn.id); // nothing late can arrive
    expect(back.events.at(-1)).toMatchObject({ type: 'tookBack', seat: 'a', card: c('KD') });
    expect(discard(back, c('9H')).hand.turn.seat).toBe('b');
  });

  it('is over as soon as the next player draws, as that tells everyone something', () => {
    const undo = thrown.hand.undo!.id;
    for (const from of ['deck', 'discard'] as const) {
      const drew = drawn(thrown, from);
      expect(drew.hand.undo).toBeNull();
      expect(refusal(drew, 'a', { type: 'askUndo', undo })).toBe('stale');
    }
    const taken = drawn(thrown, 'discard');
    expect(act(taken, 'b', { type: 'putBack', ...now(taken) }).hand.undo).toBeNull();
  });

  it('forgets who asked for it early', () => {
    const wanted = claim(thrown, 'd', true);
    expect(same(all(ask(wanted)))).toEqual(same(start));
  });

  it('keeps that the player just laid down, and may only put back what they took after nothing else', () => {
    const taken = drawn(setUp({ hands: { a: `${SETS} KD 2D`, b: '2S', c: '3S' }, drew: false }), 'discard');
    const down = act(taken, 'a', { ...lay('7H 7S 7C', '9H 9S 9C'), ...now(taken) });
    const again = ['b', 'c'].reduce((state, seat) => answer(state, seat, true), ask(discard(down, c('KD'))));
    expect(again.hand.turn).toMatchObject({ laidDown: true, drawn: { card: c('QD', 1), from: 'discard' } });
    expect(again.hand.turn.took).toBeUndefined();
    const sameTurn = ['b', 'c'].reduce((state, seat) => answer(state, seat, true), ask(discard(taken, c('KD'))));
    expect(same(sameTurn)).toEqual(same(taken));
  });

  it('leaves the discard when someone refuses, and cannot be asked again', () => {
    const kept = answer(answer(ask(thrown), 'b', true), 'c', false);
    expect(kept.hand).toEqual({ ...thrown.hand, undo: null });
    expect(kept.events.at(-1)).toMatchObject({ type: 'keptDiscard', seat: 'a' });
    expect(refusal(kept, 'a', { type: 'askUndo', undo: thrown.hand.undo!.id })).toBe('stale');
  });

  it('stops the game while everyone answers', () => {
    const asked = ask(thrown, 'a', { now: 5_000 });
    expect(refusal(asked, 'b', { type: 'draw', ...now(asked), from: 'deck' })).toBe('waitForUndo');
    expect(refusal(asked, 'c', { type: 'claim', offer: asked.hand.offer!.id, want: true })).toBe('waitForUndo');
    expect(system(asked, { type: 'skip', turn: asked.hand.turn.id })).toBe(asked);
    expect(system(asked, { type: 'tick' }, { now: 5_000 + UNDO_TIME - 1 })).toBe(asked);
    const kept = system(asked, { type: 'tick' }, { now: 5_000 + UNDO_TIME });
    expect(kept.hand).toEqual({ ...thrown.hand, undo: null });
  });

  it('is only for the player who did it, and only the others answer', () => {
    const undo = thrown.hand.undo!.id;
    expect(refusal(thrown, 'b', { type: 'askUndo', undo })).toBe('stale');
    expect(refusal(thrown, 'b', { type: 'answerUndo', undo, agree: true })).toBe('stale');
    const asked = ask(thrown);
    expect(refusal(asked, 'a', { type: 'askUndo', undo })).toBe('stale'); // a double tap
    expect(refusal(asked, 'a', { type: 'answerUndo', undo, agree: true })).toBe('cannotUndo');
  });

  it('does not wait for someone who is offline', () => {
    const online = (seat: Seat) => seat !== 'c';
    const asked = answer(answer(ask(thrown), 'b', true), 'd', true);
    expect(same(system(asked, { type: 'tick' }, { online }))).toEqual(same(start));
  });

  it('is over when someone leaves, or the hand ends', () => {
    const asked = ask(thrown);
    const left = system(asked, { type: 'remove', seat: 'd' });
    expect(left.hand).toMatchObject({ undo: null, turn: { seat: 'b' } });
    expect(system(thrown, { type: 'skip', turn: thrown.hand.turn.id }).hand.undo).toBeNull();
    const last = discard(setUp({ hands: { a: 'KD', b: '2S', c: '3S' } }), c('KD'));
    expect(last).toMatchObject({ phase: 'scores', hand: { undo: null } });
  });

  it('is not for a discard that the app made', () => {
    expect(system(start, { type: 'skip', turn: start.hand.turn.id }).hand.undo).toBeNull();
  });
});
