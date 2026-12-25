/** Every physical card has its own ID: 0-53 in the first deck, 54-107 in the second, and so on. */
export type CardId = number;

export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'] as const;
export type Suit = (typeof SUITS)[number];

/** `rank` is 1 (ace) to 13 (king). */
export type Card = { joker: true } | { joker: false; suit: Suit; rank: number };

export const DECK_SIZE = 54;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;

export function cardOf(id: CardId): Card {
  const index = id % DECK_SIZE;
  if (index >= 52) return { joker: true };
  return { joker: false, suit: SUITS[Math.floor(index / 13)], rank: (index % 13) + 1 };
}

export const isJoker = (id: CardId) => id % DECK_SIZE >= 52;

export function points(id: CardId) {
  const card = cardOf(id);
  if (card.joker) return 50;
  if (card.rank === 1) return 20;
  return Math.min(card.rank, 10);
}

export const sumPoints = (cards: CardId[]) => cards.reduce((sum, id) => sum + points(id), 0);

/** Two decks as on the rules page, and more for bigger groups. Each deck brings two jokers. */
export function decksFor(players: number) {
  if (players <= 5) return 2;
  return players <= 8 ? 3 : 4;
}

export const allCards = (decks: number): CardId[] => Array.from({ length: decks * DECK_SIZE }, (_, id) => id);
