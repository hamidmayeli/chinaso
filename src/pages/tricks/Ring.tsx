import type { ReactNode } from 'react';
import PlayCard from '../../components/PlayCard';
import type { Seat } from '../../games/rules';
import { inOrder } from '../../games/table';
import type { Play } from '../../games/tricks';
import { useLanguage } from '../../i18n/useLanguage';

/** Places around the table. The game goes anticlockwise, so the next player sits to the right. */
type Place = 'bottom' | 'right' | 'top' | 'left' | 'topRight' | 'topLeft';
const PLACES: Record<number, Place[]> = { 2: ['bottom', 'top'], 3: ['bottom', 'topRight', 'topLeft'], 4: ['bottom', 'right', 'top', 'left'] };

const chips: Record<Place, string> = {
  bottom: 'w-[31cqw] bottom-0 left-1/2 -translate-x-1/2', top: 'w-[31cqw] top-0 left-1/2 -translate-x-1/2',
  right: 'w-[24cqw] right-0 top-1/2 -translate-y-1/2', left: 'w-[24cqw] left-0 top-1/2 -translate-y-1/2',
  topRight: 'w-[27cqw] right-0 top-[10%]', topLeft: 'w-[27cqw] left-0 top-[10%]',
};
/** Where a played card lies, in cards from the middle, and how it is turned. */
const cards: Record<Place, [x: number, y: number, turn: number]> = {
  bottom: [0, 0.42, 2], top: [0, -0.42, -3], right: [0.78, 0, 6], left: [-0.78, 0, -5], topRight: [0.6, -0.24, 7], topLeft: [-0.6, -0.24, -6],
};

export type RingPlayer = { id: Seat; name: string; note: ReactNode; badge?: ReactNode; isDim?: boolean; keepNote?: boolean };

/** The table from above, with yourself at the bottom. */
export default function Ring({ you, seats, players, turn, trick, winner, children }: {
  you: Seat; seats: Seat[]; players: RingPlayer[]; turn: Seat | null; trick: Play[]; winner: Seat | null; children?: ReactNode;
}) {
  const { card } = useLanguage();
  const order = inOrder({ seats }, you);
  const placeOf = (seat: Seat) => PLACES[seats.length][order.indexOf(seat)];
  return (
    <div dir="ltr" className="relative min-h-38 flex-1 [container-type:size]">
      <div aria-hidden="true" className="absolute inset-x-5 inset-y-4 rounded-[50%] border-[6px] border-line/50 bg-deep/70 shadow-[inset_0_6px_24px_rgb(0_0_0/0.35)]" />
      <span aria-hidden="true" data-spot="center" className="absolute top-1/2 left-1/2 size-px" />
      <ul>
        {players.map(({ id, name, note, badge, isDim, keepNote }) => {
          const isTurn = id === turn;
          return (
            <li key={id} data-spot={`seat:${id}`} aria-current={isTurn || undefined}
              className={`turn-chip absolute z-1 max-w-32 rounded-xl px-1.5 py-1 text-center leading-tight shadow-md ${chips[placeOf(id)]} ${isTurn ? 'turn-glow bg-white text-ink' : 'bg-line text-white'} ${isDim ? 'opacity-70' : ''}`}>
              {badge && <span className="absolute -top-3.5 -right-2 rotate-20">{badge}</span>}
              <span dir="auto" className="block truncate text-sm font-bold">{name}</span>
              {/* there is no room for both this and the cards on a low table */}
              <span dir="auto" className={`block truncate text-[12px] ${keepNote ? '' : '[@container(max-height:210px)]:sr-only'}`}>{note}</span>
            </li>
          );
        })}
      </ul>
      <ul className="[--w:min(19cqw,26cqh)]">
        {/* your own card lies on top, or its corner would be covered */}
        {trick.map(({ seat, card: id }, i) => {
          const [x, y, turned] = cards[placeOf(seat)];
          const name = players.find(player => player.id === seat)?.name;
          return (
            <li key={id} data-by={seat} style={{ width: 'var(--w)', transform: `translate(calc(-50% + var(--w) * ${x}), calc(-50% + var(--w) * ${y * 1.4})) rotate(${turned}deg)`, zIndex: seat === you ? 9 : i + 2 }}
              className="absolute top-1/2 left-1/2">
              <span className="sr-only">{name}: {card(id)}</span>
              <PlayCard id={id} spot={`trick:${id}`} className={`w-full transition-[filter] ${winner === null ? '' : winner === seat ? 'ring-4 ring-saffron' : 'brightness-70'}`} />
            </li>
          );
        })}
      </ul>
      {children && <div className="absolute inset-0 z-3 grid place-items-center">{children}</div>}
    </div>
  );
}
