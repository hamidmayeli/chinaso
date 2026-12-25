import { cardOf, SUITS, type CardId } from './cards';
import { readAs, readings, type End, type Meld } from './sets';

/** How a player arranges their own hand. It stays on their phone. */
export type Group = { cards: CardId[]; end: End };
export type Layout = {
  hand: number; // the number of the hand it belongs to
  sort: 'rank' | 'suit' | 'own';
  order: CardId[]; // every card, also the grouped ones
  groups: Group[];
  fresh: CardId[]; // just arrived
};

export const emptyLayout: Layout = { hand: 0, sort: 'rank', order: [], groups: [], fresh: [] };

const JOKER = 100;
const rankOf = (id: CardId) => {
  const card = cardOf(id);
  return card.joker ? JOKER : card.rank;
};
const suitOf = (id: CardId) => {
  const card = cardOf(id);
  return card.joker ? JOKER : SUITS.indexOf(card.suit);
};

export function sortCards(cards: CardId[], by: 'rank' | 'suit') {
  const [first, second] = by === 'rank' ? [rankOf, suitOf] : [suitOf, rankOf];
  return [...cards].sort((a, b) => first(a) - first(b) || second(a) - second(b) || a - b);
}

/** Follows the cards that the host says are in the hand. The same object if nothing changed. */
export function follow(before: Layout, cards: CardId[], hand = before.hand): Layout {
  // a new hand starts sorted and without groups, also if some of the same cards come back
  const layout = hand === before.hand ? before : { ...emptyLayout, hand, sort: before.sort === 'own' ? 'rank' as const : before.sort };
  const added = cards.filter(id => !layout.order.includes(id));
  const removed = layout.order.filter(id => !cards.includes(id));
  if (added.length === 0 && removed.length === 0) return layout;
  const order = [...layout.order.filter(id => cards.includes(id)), ...added];
  return {
    hand,
    sort: layout.sort,
    order: layout.sort === 'own' ? order : sortCards(order, layout.sort),
    groups: layout.groups
      .map(group => (group.cards.every(id => cards.includes(id)) ? group : { ...group, cards: group.cards.filter(id => cards.includes(id)) }))
      .filter(group => readAs(group.cards, group.end)),
    // a whole new hand is not news
    fresh: added.length > 2 ? [] : added.length > 0 ? added : layout.fresh.filter(id => cards.includes(id)),
  };
}

export const looseCards = ({ order, groups }: Layout) =>
  order.filter(id => !groups.some(group => group.cards.includes(id)));

export const groupMeld = ({ cards, end }: Group): Meld => readAs(cards, end)!;

export function sortLayout(layout: Layout, by: 'rank' | 'suit'): Layout {
  return { ...layout, sort: by, order: sortCards(layout.order, by) };
}

/** Moves a loose card one place among the loose cards. */
export function moveCard(layout: Layout, id: CardId, by: -1 | 1): Layout {
  const loose = looseCards(layout);
  const other = loose[loose.indexOf(id) + by];
  if (other === undefined || !loose.includes(id)) return layout;
  const order = layout.order.map(card => (card === id ? other : card === other ? id : card));
  return { ...layout, sort: 'own', order };
}

export const addGroup = (layout: Layout, cards: CardId[], end: End): Layout => ({
  ...layout,
  groups: [...layout.groups.filter(group => !group.cards.some(id => cards.includes(id))), { cards, end }],
});

/** Whether the picked cards can go into this group. */
export const fitsGroup = (group: Group, picked: CardId[]) =>
  picked.length > 0 && readings([...group.cards, ...picked]).length > 0;

export const removeGroup = (layout: Layout, group: Group): Layout =>
  ({ ...layout, groups: layout.groups.filter(other => other !== group) });

const KEY = 'chinaso.hand';

export function loadLayout(seat: string): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as (Layout & { seat: string }) | null;
    const { hand, sort, order, groups } = saved ?? {};
    if (saved?.seat !== seat || !Array.isArray(order) || !Array.isArray(groups)) return emptyLayout;
    return { hand: hand ?? 0, sort: sort ?? 'rank', order, groups: groups.filter(group => readAs(group.cards, group.end)), fresh: [] };
  } catch {
    return emptyLayout;
  }
}

export function saveLayout(seat: string, layout: Layout) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...layout, seat }));
  } catch {
    // the hand is only arranged until this page closes
  }
}
