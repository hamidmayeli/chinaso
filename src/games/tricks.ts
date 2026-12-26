import { cardOf, DECK_SIZE, SUITS, type CardId, type Suit } from '../game/cards';
import type { Seat } from './rules';

export type Play = { seat: Seat; card: CardId };

/** A whole trick stays on the table for a moment. */
export const COLLECT_AFTER = 1_700;

export const suitOf = (id: CardId): Suit => SUITS[Math.floor((id % DECK_SIZE) / 13)];
/** 2 to 14: the ace is high. */
export function strengthOf(id: CardId) {
  const card = cardOf(id);
  if (card.joker) return 0;
  return card.rank === 1 ? 14 : card.rank;
}

/** One deck without jokers; with three players also without the 2 of clubs, so that it can be shared out evenly. */
export const trickDeck = (players: number): CardId[] =>
  Array.from({ length: 52 }, (_, id) => id).filter(id => players !== 3 || id !== 2 * 13 + 1);

/** The cards that may be played now. */
export function legalCards(cards: CardId[], trick: Play[]): CardId[] {
  if (trick.length === 0) return cards;
  const same = cards.filter(card => suitOf(card) === suitOf(trick[0].card));
  return same.length > 0 ? same : cards;
}

/** The play that wins, also of an unfinished trick. */
export function bestPlay(trick: Play[], trump: Suit | null): Play {
  const value = ({ card }: Play) => (suitOf(card) === trump ? 100 : suitOf(card) === suitOf(trick[0].card) ? 0 : -100) + strengthOf(card);
  return trick.reduce((best, play) => (value(play) > value(best) ? play : best));
}

const isRedSuit = (suit: Suit) => suit === 'hearts' || suit === 'diamonds';

/** Trumps in front, then the other suits, strongest card first. Suits of one colour are only next to each other if it can't be helped. */
export function sortTrickCards(cards: CardId[], trump: Suit | null): CardId[] {
  let left = SUITS.filter(suit => cards.some(card => suitOf(card) === suit));
  const order: Suit[] = [];
  while (left.length > 0) {
    const last = order.at(-1);
    const sameColour = (suit: Suit) => left.filter(other => isRedSuit(other) === isRedSuit(suit)).length;
    // of three suits, the odd one goes in the middle; of two, the one that came after the trumps stays in front
    const rank = (suit: Suit) => sameColour(suit) * 2 + Number(trump !== null && isRedSuit(suit) !== isRedSuit(trump));
    const next = last ? left.find(suit => isRedSuit(suit) !== isRedSuit(last)) ?? left[0]
      : left.find(suit => suit === trump) ?? left.toSorted((a, b) => rank(b) - rank(a))[0];
    order.push(next);
    left = left.filter(suit => suit !== next);
  }
  return cards.toSorted((a, b) => order.indexOf(suitOf(a)) - order.indexOf(suitOf(b)) || strengthOf(b) - strengthOf(a));
}

/** The suit with the most and best cards. */
export function bestTrump(cards: CardId[]): Suit {
  const value = (suit: Suit) => cards.filter(card => suitOf(card) === suit).reduce((sum, card) => sum + 10 + strengthOf(card), 0);
  return SUITS.reduce((best, suit) => (value(suit) > value(best) ? suit : best));
}

/** A sensible card for a player who isn't there: win cheaply if the trick isn't the team's yet, or else give the lowest. */
export function autoCard(cards: CardId[], trick: Play[], trump: Suit | null, isFriend: (seat: Seat) => boolean): CardId {
  const cost = (card: CardId) => strengthOf(card) + (suitOf(card) === trump ? 20 : 0);
  const legal = [...legalCards(cards, trick)].sort((a, b) => cost(a) - cost(b));
  if (trick.length === 0) return legal.findLast(card => suitOf(card) !== trump) ?? legal[0];
  if (isFriend(bestPlay(trick, trump).seat)) return legal[0];
  return legal.find(card => bestPlay([...trick, { seat: '', card }], trump).card === card) ?? legal[0];
}
