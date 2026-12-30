import { cardOf, isJoker, points, sumPoints, SUITS, type CardId } from '../cards';

/** The cards in a hand when it ends. Only the loose ones count. */
export type Leftover = { sets: CardId[][]; loose: CardId[] };

const RANKS = 13;
const LONGEST = 13; // as on the table: an ace is either high or low
const JOKER = -1;
const JOKER_POINTS = 50;
/** Points come first, and then the fewest sets, so that a long straight stays in one piece. */
const POINT = 1000;

/** Kinds of cards by rank, the ace last: suit + 4 * (rank - 2). */
const ACES = 4 * (RANKS - 1);
/** An ace is both 1 and 14. */
const kindAt = (suit: number, position: number) => suit + (position === 1 ? ACES : 4 * (position - 2));

type Best = { cost: number; take: number[]; isSet: boolean };

/** All sets that have the first card that is left. Everything before it is gone, so only a joker can stand there. */
function setsWith(first: number, counts: number[], jokers: number): number[][] {
  const found: number[][] = [];
  const suit = first % 4;
  const position = Math.floor(first / 4) + 2;
  // a joker may also stand for a card that is there, when that one is needed in another set
  const addStraight = (at: number, set: number[], spare: number) => {
    if (set.length >= 3 && at > position) found.push(set);
    if (at > RANKS + 1 || set.length === LONGEST) return;
    const kind = kindAt(suit, at);
    if (counts[kind] > 0) addStraight(at + 1, [...set, kind], spare);
    if (spare > 0 && at !== position) addStraight(at + 1, [...set, JOKER], 0);
  };
  for (let low = Math.max(1, position - 2); low <= position; low++) addStraight(low, [], Math.min(jokers, 1));
  const addSuit = (kind: number, set: number[]) => {
    if (kind % 4 === 0 && kind > first) {
      if (set.length >= 3) found.push(set);
      if (set.length >= 2 && jokers > 0) found.push([...set, JOKER]);
      return;
    }
    for (let n = kind === first ? 1 : 0; n <= counts[kind]; n++) addSuit(kind + 1, [...set, ...Array<number>(n).fill(kind)]);
  };
  addSuit(first, []);
  return found.sort((a, b) => b.length - a.length);
}

/** Splits a hand into sets and loose cards, so that the loose ones are worth as little as possible. */
export function leftover(cards: CardId[]): Leftover & { points: number } {
  const piles = Array.from({ length: ACES + 4 }, (): CardId[] => []);
  for (const id of cards) {
    const card = cardOf(id);
    if (!card.joker) piles[kindAt(SUITS.indexOf(card.suit), card.rank)].push(id);
  }
  const jokerPile = cards.filter(isJoker);
  const worth = piles.map(pile => (pile.length > 0 ? points(pile[0]) : 0));
  const counts = piles.map(pile => pile.length);
  const known = new Map<string, Best>();

  /** The best thing to do with the first card that is left. Which cards are left is all that matters, not how they came to be. */
  const solve = (from: number, jokers: number): Best => {
    let first = from;
    while (first < counts.length && counts[first] === 0) first++;
    if (first === counts.length) return { cost: jokers * JOKER_POINTS * POINT, take: [], isSet: false };
    const key = `${jokers},${counts.join('')}`;
    const before = known.get(key);
    if (before) return before;
    let best: Best = { cost: Infinity, take: [], isSet: false };
    const attempt = (take: number[], isSet: boolean, cost: number) => {
      let left = jokers;
      for (const kind of take) if (kind === JOKER) left--; else counts[kind]--;
      const total = cost + solve(first, left).cost;
      for (const kind of take) if (kind !== JOKER) counts[kind]++;
      if (total < best.cost) best = { cost: total, take, isSet };
    };
    for (const set of setsWith(first, counts, jokers)) {
      attempt(set, true, 1);
      if (best.cost < POINT) break; // nothing is left, which matters in a very big hand
    }
    if (best.cost >= POINT) attempt([first], false, worth[first] * POINT);
    known.set(key, best);
    return best;
  };

  const sets: CardId[][] = [];
  const loose: CardId[] = [];
  for (;;) {
    const { take, isSet } = solve(0, jokerPile.length);
    if (take.length === 0) break;
    const taken = take.map(kind => {
      if (kind === JOKER) return jokerPile.pop()!;
      counts[kind]--;
      return piles[kind].pop()!;
    });
    if (isSet) sets.push(taken);
    else loose.push(...taken);
  }
  loose.push(...jokerPile);
  return { sets, loose, points: sumPoints(loose) };
}

/** Which of `options` to discard to be left with the fewest points, and of equals the highest card. Jokers go last. */
export function cheapestDiscard(cards: CardId[], options = cards): CardId {
  const naturals = options.filter(card => !isJoker(card));
  return (naturals.length > 0 ? naturals : options)
    .map(card => ({ card, left: leftover(cards.filter(other => other !== card)).points }))
    .sort((a, b) => a.left - b.left || points(b.card) - points(a.card))[0].card;
}
