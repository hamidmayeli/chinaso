import { useEffect, useState } from 'react';
import type { CardId } from '../../game/cards';
import { follow, loadLayout, saveLayout, type Layout } from '../../game/layout';

/** How this player arranged their hand, kept up to date with the cards the host says they have. */
export function useLayout(seat: string, cards: CardId[], hand: number) {
  const [layout, setLayout] = useState<Layout>(() => loadLayout(seat));
  const followed = follow(layout, cards, hand);
  if (followed !== layout) setLayout(followed);
  useEffect(() => saveLayout(seat, followed), [seat, followed]);
  return [followed, setLayout] as const;
}
