import { cardOf, type CardId } from '../games/cards';
import { jokerRank, type Meld } from '../games/chinaso/sets';
import { letterOf } from './names';
import { SuitIcon } from './Suit';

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
        <SuitIcon suit={card.joker ? 'joker' : card.suit} className={rank === null ? 'w-[52cqw]' : 'w-[38cqw]'} />
      </span>
    </span>
  );
}

const WIDEST_SET = 330;

/** A set's cards in a row, together no wider than `room`. Straights run from low to high, left to right, in every language. */
export function MeldCards({ meld, width = 34, room = WIDEST_SET }: { meld: Meld; width?: number; room?: number }) {
  const rank = jokerRank(meld);
  const fitting = Math.min(width, Math.floor(room / meld.cards.length) - 2);
  return (
    <span dir="ltr" className="flex gap-0.5">
      {meld.cards.map(id => (
        <span key={id} style={{ width: fitting }}><CardFace id={id} standsFor={rank} className="w-full" /></span>
      ))}
    </span>
  );
}
