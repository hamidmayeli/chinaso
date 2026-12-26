import { SUITS, type CardId, type Suit } from '../game/cards';
import type { Seat } from './rules';
import { suitOf, type Play } from './tricks';

/** Plays a hand of a trick game to its end in the bot's head: quickly, and with simple but sensible moves. */
export type Imagined = {
  hands: Record<Seat, CardId[]>;
  /** Of these only the last card can be played. */
  piles?: Record<Seat, CardId[][]>;
  trick: Play[];
  turn: Seat;
  mustTrump?: boolean; // the first card
};
export type TrickRules = {
  trump: Suit;
  size: number; // cards in a trick
  next: (trick: Play[], turn: Seat) => Seat;
  leads: (winner: Seat) => Seat;
  sideOf: (seat: Seat) => number;
  worth: (card: CardId) => number; // points in the card itself
};

// looked up millions of times
const STRENGTH = Array.from({ length: 52 }, (_, card) => (card % 13 === 0 ? 14 : (card % 13) + 1));
const SUIT = Array.from({ length: 52 }, (_, card) => Math.floor(card / 13));

/** A simple but sensible card for the place that has the turn. */
function simpleCard(cards: CardId[], trick: Play[], trump: number, mustTrump: boolean, isLast: boolean, isFriend: boolean, winning: CardId, worth: (card: CardId) => number): CardId {
  const led = trick.length > 0 ? SUIT[trick[0].card] : -1;
  let canFollow = false;
  let hasTrump = false;
  for (const card of cards) {
    if (SUIT[card] === led) canFollow = true;
    if (SUIT[card] === trump) hasTrump = true;
  }
  const toBeat = led < 0 ? 0 : STRENGTH[winning] + (SUIT[winning] === trump ? 100 : 0);
  let found = cards[0];
  let top = -Infinity;
  for (const card of cards) {
    const suit = SUIT[card];
    const strength = STRENGTH[card];
    const isTrump = suit === trump;
    if (canFollow && suit !== led) continue;
    let value: number;
    if (led < 0) {
      if (mustTrump && hasTrump && !isTrump) continue;
      // an ace is a sure trick, and otherwise the strongest card that isn't worth much
      value = (strength === 14 ? 50 : strength - worth(card) * 2) - (isTrump && !mustTrump ? 15 : 0);
    } else if (isFriend) value = worth(card) * 4 - strength - (isTrump ? 40 : 0);
    else {
      const power = isTrump ? strength + 100 : suit === led ? strength : 0;
      if (power > toBeat) value = 1000 + (isLast ? worth(card) * 4 - power : isTrump && led !== trump ? -strength : strength);
      else value = -strength - (isTrump ? 20 : 0) - worth(card) * 2;
    }
    if (value > top) [found, top] = [card, value];
  }
  return found;
}

/** `onTrick` hears of every trick, and returns true when nothing after it matters. The given state stays as it is. */
export function playOut(from: Imagined, rules: TrickRules, first: CardId | null, onTrick: (side: number, cards: Play[]) => boolean) {
  const trump = SUITS.indexOf(rules.trump);
  const hands: Record<Seat, CardId[]> = {};
  for (const seat in from.hands) hands[seat] = from.hands[seat].slice();
  const piles: Record<Seat, CardId[][]> = {};
  if (from.piles) for (const seat in from.piles) piles[seat] = from.piles[seat].map(pile => pile.slice());
  const powerOf = (card: CardId, led: number) => (SUIT[card] === trump ? 100 : SUIT[card] === led ? 0 : -100) + STRENGTH[card];
  let { turn, mustTrump = false } = from;
  let trick = from.trick.slice();
  let winning = 0;
  for (let i = 1; i < trick.length; i++) if (powerOf(trick[i].card, SUIT[trick[0].card]) > powerOf(trick[winning].card, SUIT[trick[0].card])) winning = i;
  for (let next = first; ; next = null) {
    const own = piles[turn];
    const cards = own ? own.flatMap(pile => (pile.length > 0 ? [pile[pile.length - 1]] : [])) : hands[turn];
    if (cards.length === 0) return;
    const isFriend = trick.length > 0 && rules.sideOf(trick[winning].seat) === rules.sideOf(turn);
    const card = next ?? simpleCard(cards, trick, trump, mustTrump, trick.length === rules.size - 1, isFriend, trick[winning]?.card, rules.worth);
    mustTrump = false;
    if (own) own.find(pile => pile[pile.length - 1] === card)!.pop();
    else cards.splice(cards.indexOf(card), 1);
    trick.push({ seat: turn, card });
    const led = SUIT[trick[0].card];
    if (powerOf(card, led) > powerOf(trick[winning].card, led)) winning = trick.length - 1;
    if (trick.length < rules.size) {
      turn = rules.next(trick, turn);
      continue;
    }
    const winner = trick[winning].seat;
    if (onTrick(rules.sideOf(winner), trick)) return;
    trick = [];
    winning = 0;
    turn = rules.leads(winner);
  }
}

/** Everybody saw who couldn't follow suit, so they have none of it. */
export type Voids = Partial<Record<Seat, Suit[]>>;
export function noteVoid(voids: Voids, trick: Play[], { seat, card }: Play) {
  if (trick.length === 0) return;
  const led = suitOf(trick[0].card);
  if (suitOf(card) !== led && !voids[seat]?.includes(led)) voids[seat] = [...voids[seat] ?? [], led];
}
export const mayHave = (voids: Voids, seat: Seat) => (card: CardId) => !voids[seat]?.includes(suitOf(card));
