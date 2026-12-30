import type { CardId } from '../cards';
import { HANDS, schedule } from './hands';
import type { Leftover } from './leftover';
import { activeSeats, canDrawFromDeck, canTakeDiscard, mayClaim, mustKeep, totals, winners, type Game, type GameEvent, type Result, type Seat, type TableSet } from './engine';

/** Everything one player may know about the game. This is all that ever leaves the host's phone. */
export type GameView = {
  phase: Game['phase'];
  hand: { number: number; trios: number; straights: number; isLast: boolean; dealer: Seat; decks: number };
  players: { id: Seat; cards: number; down: boolean; gone: boolean; total: number; ready: boolean }[];
  cards: CardId[]; // your own
  table: TableSet[];
  deckCount: number;
  canDrawFromDeck: boolean;
  topDiscard: CardId | null;
  canTakeDiscard: boolean; // for the current player
  turn: { id: number; step: number; seat: Seat; hasDrawn: boolean; keep: CardId | null; canPutBack: boolean };
  offer: { id: number; card: CardId; by: Seat | null; canClaim: boolean; answer: boolean | null; remainingMs: number | null } | null;
  /** A discard that its player may ask to have back. Until they do, only they know. `remainingMs` is null until then. */
  undo: { id: number; seat: Seat; card: CardId; waitingFor: Seat[]; remainingMs: number | null } | null;
  /** Everyone's cards after the hand. Null before that, and when the game stopped in the middle of it. */
  shown: Record<Seat, Leftover> | null;
  results: Result[];
  winners: Seat[];
  events: GameEvent[];
};

export function viewFor(game: Game, you: Seat, now: number): GameView {
  const { hand, phase } = game;
  const { turn, offer, undo = null } = hand;
  const { trios, straights } = HANDS[hand.number - 1];
  const total = totals(game);
  return {
    phase,
    hand: {
      number: hand.number, trios, straights, dealer: hand.dealer, decks: hand.decks,
      isLast: hand.number === schedule(game.options.express).at(-1),
    },
    players: game.seats.map(id => ({
      id,
      cards: hand.hands[id]?.length ?? 0,
      down: hand.down.includes(id),
      gone: game.gone.includes(id),
      total: total[id],
      ready: game.ready.includes(id),
    })),
    cards: hand.hands[you] ?? [],
    table: hand.table,
    deckCount: hand.draw.length,
    canDrawFromDeck: canDrawFromDeck(hand),
    topDiscard: hand.discard.at(-1) ?? null,
    canTakeDiscard: canTakeDiscard(hand),
    turn: {
      id: turn.id, step: turn.step, seat: turn.seat, hasDrawn: turn.drawn !== null,
      // a card taken from the discard pile can't be discarded again in the same turn; everybody saw it
      keep: mustKeep(hand),
      canPutBack: turn.took !== undefined,
    },
    offer: offer && {
      id: offer.id, card: offer.card, by: offer.by,
      canClaim: mayClaim(game, you),
      answer: offer.answers[you] ?? null,
      remainingMs: offer.deadline === null ? null : Math.max(0, offer.deadline - now),
    },
    undo: undo && (undo.asked || undo.seat === you) ? {
      id: undo.id, seat: undo.seat, card: undo.card,
      waitingFor: undo.asked ? activeSeats(game).filter(seat => seat !== undo.seat && !undo.asked!.agreed.includes(seat)) : [],
      remainingMs: undo.asked && Math.max(0, undo.asked.deadline - now),
    } : null,
    shown: hand.shown ?? null,
    results: game.results,
    winners: winners(game),
    events: game.events,
  };
}
