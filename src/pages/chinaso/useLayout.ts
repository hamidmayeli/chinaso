import { useEffect, useState } from 'react';
import type { CardId } from '../../games/cards';
import { emptyLayout, follow, loadLayout, saveLayout, type Layout } from '../../games/chinaso/layout';

/** How this player arranged their hand, kept up to date with the cards the host says they have. `isKept`: also after a reload. */
export function useLayout(seat: string, cards: CardId[], hand: number, isKept: boolean) {
  const [layout, setLayout] = useState<Layout>(() => (isKept ? loadLayout(seat) : emptyLayout));
  const followed = follow(layout, cards, hand);
  if (followed !== layout) setLayout(followed);
  useEffect(() => { if (isKept) saveLayout(seat, followed); }, [seat, followed, isKept]);
  return [followed, setLayout] as const;
}
