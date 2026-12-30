import { cardOf, type CardId } from '../games/cards';
import { isRed, letterOf } from './names';
import { SuitIcon } from './Suit';

/** A card with its corner in sight when others lie on top, and a drawn jack, queen or king. */
export default function PlayCard({ id, spot, className = '' }: { id: CardId; spot?: string; className?: string }) {
  const card = cardOf(id);
  if (card.joker) return null;
  const { rank, suit } = card;
  return (
    <span aria-hidden="true" data-spot={spot} className={`@container relative block aspect-[5/7] shrink-0 overflow-hidden rounded-[13%/9.500%] bg-white shadow-[0_1px_3px_rgb(0_0_0/0.45)] ${isRed(suit) ? 'text-pip' : 'text-ink'} ${className}`}>
      <span className="absolute top-[4cqw] left-[6cqw] flex flex-col items-center font-bold">
        <span className={`leading-none ${rank === 10 ? 'text-[36cqw] tracking-[-0.080em]' : 'text-[42cqw]'}`}>{letterOf(rank)}</span>
        <SuitIcon suit={suit} className="mt-[2cqw] w-[25cqw]" />
      </span>
      {rank > 10 ? <Court rank={rank} red={isRed(suit)} />
        : <SuitIcon suit={suit} className={`absolute right-[7cqw] bottom-[7cqw] ${rank === 1 ? 'w-[60cqw]' : 'w-[46cqw]'}`} />}
    </span>
  );
}

const SKIN = '#f6d3b3';
const GOLD = '#ffc83d';

/** From the shoulders up: the king with a beard, the queen with long hair, the jack with a feather. */
function Court({ rank, red }: { rank: number; red: boolean }) {
  const [robe, trim, hair] = red ? ['#c2183a', '#7d0f2a', '#8a4b1f'] : ['#1f4f7a', '#12304d', '#2b2420'];
  return (
    <svg viewBox="0 0 60 72" className="absolute right-0 bottom-0 w-[76cqw]" strokeLinejoin="round">
      {rank === 12 && <path d="M16 30c0-14 6-19 15-19s15 5 15 19c0 9 2 15 5 20H11c3-5 5-11 5-20z" fill={hair} />}
      <path d="M4 72c0-14 9-20 27-20s27 6 27 20z" fill={robe} />
      <path d="M22 52l9 11 9-11-4-3H26z" fill={GOLD} />
      <path d="M31 63v9M20 56l-5 16M42 56l5 16" stroke={trim} strokeWidth="2.500" fill="none" />
      <path d="M26 42h10v9l-5 5-5-5z" fill="#e8bd98" />
      <ellipse cx="31" cy="33" rx="10.500" ry="12.500" fill={SKIN} />
      {rank === 13 && <path d="M20 33c0 13 4 20 11 20s11-7 11-20c-2 5-5 6-11 6s-9-1-11-6z" fill={hair} />}
      {rank === 12 && <path d="M20 32c1-8 5-10 11-10s10 2 11 10c-4-1-7-4-9-7-2 4-7 6-13 7z" fill={hair} />}
      {rank === 11 && <path d="M20 40c-5-3-5-14-1-19h24c4 5 4 16-1 19 0-6 0-9-2-13-6 1-12 1-18 0-2 4-2 7-2 13z" fill={hair} />}
      <circle cx="27" cy="33" r="1.500" fill="#12292d" />
      <circle cx="35" cy="33" r="1.500" fill="#12292d" />
      <path d={rank === 13 ? 'M27.500 42.500h7' : 'M28 39.500c2 1.700 4 1.700 6 0'} stroke={rank === 13 ? SKIN : '#b0413e'} strokeWidth="1.800" strokeLinecap="round" fill="none" />
      {rank === 13 && <path d="M18 22L15 7l8 6 8-10 8 10 8-6-3 15z" fill={GOLD} stroke="#9a6a00" strokeWidth="1.500" />}
      {rank === 12 && <path d="M20 19l-1-8 6 4 6-8 6 8 6-4-1 8z" fill={GOLD} stroke="#9a6a00" strokeWidth="1.500" />}
      {rank === 11 && <><path d="M16 22c0-9 7-12 16-12s15 4 14 12c-9-3-21-3-30 0z" fill={robe} stroke={trim} strokeWidth="1.500" /><path d="M41 13C44 5 50 2 56 3c-1 6-6 11-14 13z" fill={GOLD} /></>}
      {rank !== 11 && <circle cx="31" cy={rank === 13 ? 15.500 : 14.500} r="2" fill={red ? '#1f4f7a' : '#c2183a'} />}
    </svg>
  );
}
