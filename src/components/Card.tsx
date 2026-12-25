import type { ReactNode } from 'react';
import { cardOf, type CardId, type Suit } from '../game/cards';
import { jokerRank, type Meld } from '../game/sets';

const symbols: Record<Suit | 'joker', ReactNode> = {
  hearts: <path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z" />,
  diamonds: <path d="M12 2l8 10-8 10-8-10z" />,
  spades: <path d="M12 2c5 6 9 9 9 13a4.500 4.500 0 0 1-8 2l1.500 5h-5l1.500-5a4.500 4.500 0 0 1-8-2c0-4 4-7 9-13z" />,
  clubs: <path d="M12 2.300a4.700 4.700 0 0 1 3.600 7.700 4.700 4.700 0 1 1-2.600 6.200L14.500 22h-5l1.500-5.800a4.700 4.700 0 1 1-2.600-6.200A4.700 4.700 0 0 1 12 2.300z" />,
  joker: <path d="M12 2l3 6.600 7.200.7-5.400 4.800 1.600 7.100L12 17.400l-6.400 3.800 1.600-7.100L1.800 9.300 9 8.600z" />,
};

// the same letters in both languages, as on real cards
const letters: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
const letterOf = (rank: number) => letters[rank] ?? String(rank);

/** A card as wide as `className` makes it. `standsFor` is the rank that a joker takes in its set, and `spot` its name for useCardMotion. */
export function CardFace({ id, standsFor = null, spot, className = '' }: { id: CardId; standsFor?: number | null; spot?: string; className?: string }) {
  const card = cardOf(id);
  const color = card.joker ? 'bg-saffron text-ink'
    : `bg-white ${card.suit === 'hearts' || card.suit === 'diamonds' ? 'text-pip' : 'text-ink'}`;
  const rank = card.joker ? standsFor : card.rank;
  return (
    <span aria-hidden="true" data-spot={spot} className={`@container block aspect-[10/13] shrink-0 rounded-[14%/11%] ${color} ${className}`}>
      <span className="flex h-full flex-col items-center justify-center gap-[4cqw] font-bold">
        {rank !== null && <span className="text-[50cqw] leading-none">{letterOf(rank)}</span>}
        <svg viewBox="0 0 24 24" fill="currentColor" className={rank === null ? 'w-[52cqw]' : 'w-[38cqw]'}>
          {symbols[card.joker ? 'joker' : card.suit]}
        </svg>
      </span>
    </span>
  );
}

const WIDEST_SET = 330;

/** A set's cards in a row. Straights run from low to high, left to right, in every language. */
export function MeldCards({ meld, width = 34 }: { meld: Meld; width?: number }) {
  const rank = jokerRank(meld);
  const fitting = Math.min(width, Math.floor(WIDEST_SET / meld.cards.length) - 2);
  return (
    <span dir="ltr" className="flex gap-0.5">
      {meld.cards.map(id => (
        <span key={id} style={{ width: fitting }}><CardFace id={id} standsFor={rank} className="w-full" /></span>
      ))}
    </span>
  );
}
