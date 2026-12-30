import { cardOf, isJoker, type CardId, type Suit } from '../cards';

/** Three or more cards of one rank. */
export type Trio = { kind: 'trio'; rank: number; cards: CardId[] };
/** `cards[i]` stands for rank `low + i`. An ace is 1 at the low end and 14 at the high end. */
export type Straight = { kind: 'straight'; suit: Suit; low: number; cards: CardId[] };
export type Meld = Trio | Straight;

/** Which end of a straight a card goes to. It makes no difference in a trio. */
export type End = 'low' | 'high';

const ACE_HIGH = 14;
const LONGEST = 13; // the ace is either high or low, not both

const highOf = (straight: Straight) => straight.low + straight.cards.length - 1;
const hasRoom = (straight: Straight, end: End) =>
  straight.cards.length < LONGEST && (end === 'low' ? straight.low > 1 : highOf(straight) < ACE_HIGH);

const sameRank = (position: number, rank: number) => (position === ACE_HIGH ? 1 : position) === rank;

const extend = (straight: Straight, card: CardId, end: End): Straight => (end === 'low'
  ? { ...straight, low: straight.low - 1, cards: [card, ...straight.cards] }
  : { ...straight, cards: [...straight.cards, card] });

function readStraight(naturals: { id: CardId; suit: Suit; rank: number }[], joker: CardId | undefined): Meld[] {
  const [{ suit }] = naturals;
  if (naturals.some(card => card.suit !== suit)) return [];
  for (const ace of [1, ACE_HIGH]) {
    const placed = naturals
      .map(({ id, rank }) => ({ id, at: rank === 1 ? ace : rank }))
      .sort((a, b) => a.at - b.at);
    const cards: CardId[] = [];
    let spare = joker;
    let valid = true;
    for (const { id, at } of placed) {
      const next = placed[0].at + cards.length;
      if (at === next + 1 && spare !== undefined) {
        cards.push(spare);
        spare = undefined;
      } else if (at !== next) valid = false;
      cards.push(id);
    }
    if (!valid) continue;
    const straight: Straight = { kind: 'straight', suit, low: placed[0].at, cards };
    if (spare === undefined) return [straight];
    const joining = spare;
    return (['high', 'low'] as const)
      .filter(end => hasRoom(straight, end))
      .map(end => extend(straight, joining, end));
  }
  return [];
}

/**
 * Every way these cards form one set, whatever order they are given in. There are two ways only when a joker fits
 * at both ends of a straight; the high end then comes first.
 */
export function readings(cards: CardId[]): Meld[] {
  const jokers = cards.filter(isJoker);
  if (cards.length < 3 || jokers.length > 1 || new Set(cards).size !== cards.length) return [];
  const naturals = cards.flatMap(id => {
    const card = cardOf(id);
    return card.joker ? [] : [{ id, suit: card.suit, rank: card.rank }];
  });
  const [{ rank }] = naturals;
  if (naturals.every(card => card.rank === rank)) return [{ kind: 'trio', rank, cards: [...cards] }];
  return readStraight(naturals, jokers[0]).filter(meld => meld.cards.length >= 3 && meld.cards.length <= LONGEST);
}

export function readAs(cards: CardId[], end: End): Meld | undefined {
  const found = readings(cards);
  return end === 'low' ? found[found.length - 1] : found[0];
}

/** `swap`: the card takes the joker's place, and the joker moves to `end`. */
export type Placement = { type: 'add' | 'swap'; end: End; meld: Meld };

/** Every way to play one more card on a set that is on the table. */
export function placements(meld: Meld, id: CardId): Placement[] {
  const card = cardOf(id);
  const jokerAt = meld.cards.findIndex(isJoker);
  if (card.joker && jokerAt >= 0) return [];

  if (meld.kind === 'trio') {
    if (!card.joker && card.rank !== meld.rank) return [];
    return [{ type: 'add', end: 'high', meld: { ...meld, cards: [...meld.cards, id] } }];
  }

  if (!card.joker && card.suit !== meld.suit) return [];
  const ends = (['high', 'low'] as const).filter(end => hasRoom(meld, end));

  if (!card.joker && jokerAt >= 0 && sameRank(meld.low + jokerAt, card.rank)) {
    const swapped: Straight = { ...meld, cards: meld.cards.map((other, i) => (i === jokerAt ? id : other)) };
    return ends.map(end => ({ type: 'swap', end, meld: extend(swapped, meld.cards[jokerAt], end) }));
  }
  return ends
    .filter(end => card.joker || sameRank(end === 'low' ? meld.low - 1 : highOf(meld) + 1, card.rank))
    .map(end => ({ type: 'add', end, meld: extend(meld, id, end) }));
}

/** The card a joker stands for in a straight, or null for other cards. */
export function jokerRank(meld: Meld): number | null {
  const at = meld.cards.findIndex(isJoker);
  if (at < 0) return null;
  if (meld.kind === 'trio') return meld.rank;
  const position = meld.low + at;
  return position === ACE_HIGH ? 1 : position;
}
