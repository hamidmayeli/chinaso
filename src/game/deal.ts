import { allCards, isJoker, type CardId } from './cards';

/** A fair whole number from 0 up to, but not including, `below`. */
export type Random = (below: number) => number;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Cuts a pile whose first card is on top. If the bottom card of the packet that was cut off is a joker, or the one
 * above it, that joker goes to the cutter.
 */
export function cut(pile: CardId[], at: number): { pile: CardId[]; joker: CardId | null } {
  const packet = pile.slice(0, at);
  const found = [at - 1, at - 2].find(i => i >= 0 && isJoker(packet[i]));
  const joker = found === undefined ? null : packet[found];
  return { pile: [...pile.slice(at), ...packet.filter(id => id !== joker)], joker };
}

export type Deal = {
  hands: Record<string, CardId[]>;
  /** The top card is the last one. */
  draw: CardId[];
  firstDiscard: CardId;
  /** Who got a joker by cutting it. */
  cutJoker: string | null;
};

/** `order` starts at the dealer's left and ends with the dealer. The player on the dealer's right cuts. */
export function deal(order: string[], size: number, decks: number, random: Random): Deal {
  const shuffled = shuffle(allCards(decks), random);
  const margin = Math.floor(shuffled.length / 10);
  const { pile, joker } = cut(shuffled, margin + random(shuffled.length - 2 * margin + 1));
  const cutter = order[(order.length * 2 - 2) % order.length];

  const hands: Record<string, CardId[]> = Object.fromEntries(order.map(seat => [seat, []]));
  if (joker !== null) hands[cutter].push(joker);
  let next = 0;
  for (let round = 1; round <= size; round++) {
    for (const seat of order) {
      if (hands[seat].length < round) hands[seat].push(pile[next++]);
    }
  }
  const firstDiscard = pile[next++];
  return { hands, draw: pile.slice(next).reverse(), firstDiscard, cutJoker: joker === null ? null : cutter };
}
