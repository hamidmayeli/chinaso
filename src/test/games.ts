import { cardOf, isJoker, type CardId } from '../games/cards';
import { apply, canDrawFromDeck, canTakeDiscard, mayClaim, mustKeep, startGame, type Context, type Game, type Options, type PlayerAction, type Refusal, type Seat, type SystemAction } from '../games/chinaso/engine';
import { HANDS } from '../games/chinaso/hands';
import { placements, readings, type End } from '../games/chinaso/sets';
import { seeded } from './cards';

export const context = (changes: Partial<Context> = {}): Context =>
  ({ now: 0, random: seeded(1), online: () => true, ...changes });

export function newGame(players = 3, options: Partial<Options> = {}, seed = 1): Game {
  const seats = Array.from({ length: players }, (_, i) => 'abcdefghij'[i]);
  return startGame(seats, { express: false, claimSeconds: 8, ...options }, { random: seeded(seed) });
}

/** Fails the test when the action is refused. */
export function act(game: Game, seat: Seat, action: PlayerAction, changes: Partial<Context> = {}): Game {
  const next = apply(game, action, context(changes), seat);
  if (typeof next === 'string') throw new Error(`${action.type} refused: ${next}`);
  return next;
}
export const refusal = (game: Game, seat: Seat, action: PlayerAction, changes: Partial<Context> = {}): Refusal | null => {
  const next = apply(game, action, context(changes), seat);
  return typeof next === 'string' ? next : null;
};

export const system = (game: Game, action: SystemAction, changes: Partial<Context> = {}) => apply(game, action, context(changes));

/** The turn and step that a request must carry now. */
export const now = ({ hand: { turn } }: Game) => ({ turn: turn.id, step: turn.step });

/** All the cards of a hand, wherever they are. */
export const everyCard = ({ hand }: Game) => [
  ...hand.draw, ...hand.discard, ...hand.aside, ...Object.values(hand.hands).flat(), ...hand.table.flatMap(set => set.meld.cards),
].sort((a, b) => a - b);

/** Sets that can be laid down now, or null. */
function findSets(cards: CardId[], hand: number) {
  const { trios, straights } = HANDS[hand - 1];
  const found: { kind: string; cards: CardId[] }[] = [];
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) for (let k = j + 1; k < cards.length; k++) {
    const [meld] = readings([cards[i], cards[j], cards[k]]);
    if (meld && (meld.kind === 'trio' ? trios : straights) > 0) found.push({ kind: meld.kind, cards: [cards[i], cards[j], cards[k]] });
  }
  const pick = (from: number, needTrios: number, needStraights: number, used: Set<CardId>): CardId[][] | null => {
    if (needTrios + needStraights === 0) return [];
    for (let i = from; i < found.length; i++) {
      const { kind, cards: set } = found[i];
      const isTrio = kind === 'trio';
      if ((isTrio ? needTrios : needStraights) === 0 || set.some(card => used.has(card))) continue;
      const rest = pick(i + 1, needTrios - (isTrio ? 1 : 0), needStraights - (isTrio ? 0 : 1), new Set([...used, ...set]));
      if (rest) return [set, ...rest];
    }
    return null;
  };
  return pick(0, trios, straights, new Set());
}

/** How well a card fits in with the others, for a bot that needs three-of-a-kinds or straights. */
function usefulness(card: CardId, cards: CardId[], hand: number) {
  const mine = cardOf(card);
  if (mine.joker) return 100;
  const { trios, straights } = HANDS[hand - 1];
  return cards.reduce((sum, other) => {
    const theirs = cardOf(other);
    if (other === card || theirs.joker) return sum;
    const near = Math.abs(theirs.rank - mine.rank);
    return sum + (trios && near === 0 ? 3 : 0) + (straights && theirs.suit === mine.suit && near > 0 && near < 3 ? 3 - near : 0);
  }, 0);
}

/** What a simple bot does next: any claim that is open to it, or its turn. */
export function botAction(game: Game, random: (below: number) => number): { seat: Seat; action: PlayerAction } {
  const { hand } = game;
  if (game.phase === 'scores') {
    return { seat: game.seats.find(seat => !game.gone.includes(seat) && !game.ready.includes(seat))!, action: { type: 'ready', hand: hand.number } };
  }
  const { turn, offer } = hand;
  if (offer) {
    const open = game.seats.filter(seat => mayClaim(game, seat) && !(seat in offer.answers));
    if (open.length > 0) {
      const seat = open[random(open.length)];
      const want = isJoker(offer.card) || (hand.hands[seat].length < 18 && usefulness(offer.card, hand.hands[seat], hand.number) >= 3);
      return { seat, action: { type: 'claim', offer: offer.id, want } };
    }
  }
  const { seat } = turn;
  const cards = hand.hands[seat];
  const at = { turn: turn.id, step: turn.step };
  if (!turn.drawn) {
    const canDraw = canDrawFromDeck(hand);
    const top = hand.discard.at(-1);
    const wantTop = top !== undefined && canTakeDiscard(hand) && usefulness(top, cards, hand.number) >= 3;
    return { seat, action: { type: 'draw', ...at, from: !canDraw || wantTop ? 'discard' : 'deck' } };
  }
  if (!hand.down.includes(seat)) {
    const sets = findSets(cards, hand.number);
    if (sets) return { seat, action: { type: 'layDown', ...at, sets: sets.map(set => ({ cards: set, end: (random(2) ? 'low' : 'high') as End })) } };
  } else {
    // more sets than required
    const trio = cards.map(card => cards.filter(other => !isJoker(card) && !isJoker(other) && (other % 54) % 13 === (card % 54) % 13)).find(same => same.length >= 3);
    if (trio && !(offer && trio.length === cards.length)) return { seat, action: { type: 'layDown', ...at, sets: [{ cards: trio, end: 'high' }] } };
    for (const card of cards) for (const set of hand.table) {
      const [placement] = placements(set.meld, card);
      if (placement) return { seat, action: { type: 'play', ...at, card, set: set.id, end: placement.end } };
    }
  }
  const keep = mustKeep(hand);
  const worst = cards.filter(card => card !== keep)
    .map(card => ({ card, value: usefulness(card, cards, hand.number) * 10 + random(10) }))
    .sort((a, b) => a.value - b.value)[0];
  return { seat, action: { type: 'discard', ...at, card: worst.card } };
}

/** A bot that never lays down, and sometimes takes a discard outside its turn. */
export function hoarderAction(game: Game, random: (below: number) => number): { seat: Seat; action: PlayerAction } {
  const { hand } = game;
  const { turn, offer } = hand;
  if (game.phase === 'scores') return botAction(game, random);
  const open = offer ? game.seats.filter(seat => mayClaim(game, seat) && !(seat in offer.answers)) : [];
  if (offer && open.length > 0) return { seat: open[0], action: { type: 'claim', offer: offer.id, want: random(8) === 0 } };
  const at = { turn: turn.id, step: turn.step };
  if (!turn.drawn) return { seat: turn.seat, action: { type: 'draw', ...at, from: canDrawFromDeck(hand) ? 'deck' : 'discard' } };
  const cards = hand.hands[turn.seat].filter(card => card !== mustKeep(hand));
  return { seat: turn.seat, action: { type: 'discard', ...at, card: cards[random(cards.length)] } };
}
