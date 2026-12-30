import { describe, expect, it } from 'vitest';
import { c, cs, seeded } from '../../test/cards';
import { act, botAction, newGame, now, system } from '../../test/games';
import { shuffle } from '../deal';
import type { Game, Seat } from './engine';
import { viewFor } from './view';

/** The same game as far as `you` can tell: every card that `you` can't see has changed places. */
function shuffleHidden(game: Game, you: Seat, random: (below: number) => number): Game {
  const next = structuredClone(game);
  const { hand } = next;
  const others = next.seats.filter(seat => seat !== you && hand.hands[seat]);
  const hidden = shuffle([...hand.draw, ...hand.aside, ...others.flatMap(seat => hand.hands[seat])], random);
  hand.draw = hand.draw.map(() => hidden.pop()!);
  hand.aside = hand.aside.map(() => hidden.pop()!);
  for (const seat of others) hand.hands[seat] = hand.hands[seat].map(() => hidden.pop()!);
  if (hand.turn.seat !== you && hand.turn.drawn?.from === 'deck') hand.turn.drawn.card = -1;
  if (hand.offer) for (const seat of others) if (seat in hand.offer.answers) hand.offer.answers[seat] = !hand.offer.answers[seat];
  return next;
}

describe('what a player may see', () => {
  it.each([2, 4, 7, 10])('never depends on hidden cards or answers, all through a game of %i', players => {
    const random = seeded(players);
    let game = newGame(players, {}, players);
    for (let step = 0; game.phase !== 'over' && step < 30_000; step++) {
      if (step === 150 && players > 2) game = system(game, { type: 'remove', seat: game.seats[1] });
      if (step % 7 === 0) {
        const you = game.seats[random(players)];
        const view = JSON.stringify(viewFor(game, you, 0));
        expect(view).toBe(JSON.stringify(viewFor(shuffleHidden(game, you, random), you, 0)));
        // PeerJS refuses JSON messages from 16300 bytes; names and the like come on top
        expect(view.length).toBeLessThan(13_000);
      }
      const { seat, action } = botAction(game, random);
      game = act(game, seat, action, { random });
    }
    expect(game.phase).toBe('over');
  }, 30_000);

  it('says whether someone answered only to themselves', () => {
    const game = newGame(3);
    const { offer, turn } = game.hand;
    const [me, other] = game.seats.filter(seat => seat !== turn.seat);
    const next = act(game, me, { type: 'claim', offer: offer!.id, want: true });
    expect(viewFor(next, me, 0).offer).toMatchObject({ canClaim: true, answer: true });
    expect(viewFor(next, other, 0)).toEqual(viewFor(game, other, 0));
  });

  it('shows everyone\'s cards once the hand is over, and not before', () => {
    let game = newGame(3);
    const { turn } = game.hand;
    const [me, other] = game.seats.filter(seat => seat !== turn.seat);
    expect(viewFor(game, me, 0).shown).toBeNull();
    // everyone else leaves in the middle of a hand
    const alone = system(system(game, { type: 'remove', seat: turn.seat }), { type: 'remove', seat: other });
    expect(alone.phase).toBe('over');
    expect(viewFor(alone, me, 0).shown).toBeNull();

    const last = c('KD');
    game.hand = { ...game.hand, offer: null, down: [...game.seats], turn: { ...turn, drawn: { card: last, from: 'deck' } } };
    game.hand.hands = { [turn.seat]: [last], [me]: cs('7H 7S 7C 2D'), [other]: cs('9S') };
    game = act(game, turn.seat, { type: 'discard', ...now(game), card: last });
    for (const you of game.seats) {
      const { shown } = viewFor(game, you, 0);
      expect(shown![me].loose).toEqual(cs('2D'));
      expect(shown![me].sets).toHaveLength(1);
      expect(shown![other]).toEqual({ sets: [], loose: cs('9S') });
    }
    // someone who leaves now has shown their cards already
    expect(viewFor(system(game, { type: 'remove', seat: me }), other, 0).shown![me].loose).toEqual(cs('2D'));
    // a score screen that was saved before the cards were kept
    delete game.hand.shown;
    expect(viewFor(game, me, 0).shown).toBeNull();
    expect(viewFor(system(game, { type: 'nextHand' }), me, 0).shown).toBeNull();
  });
});
