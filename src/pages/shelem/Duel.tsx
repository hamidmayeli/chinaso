import type { ReactNode } from 'react';
import PlayCard from '../../components/PlayCard';
import { Crown } from '../../components/Suit';
import type { CardId } from '../../games/cards';
import { groundOf, ownerOf, type Place, type ShelemView } from '../../games/shelem/engine';
import type { Seat } from '../../games/rules';
import type { PullProps } from '../tricks/usePull';
import { useLanguage } from '../../i18n/useLanguage';

/** Where a played card lies, in cards from the middle, and how it is turned: each player's own side, the hand's card on the left. */
const spots = { hand: [-0.52, 4], ground: [0.52, -4] } as const;

/** The table for two: everyone's three piles in front of them, and the trick beside or between them. */
export default function Duel({ you, game, turn, picked, legal, onTap, pull, nameOf, note, isDim, children }: {
  you: Seat; game: ShelemView; turn: Place | null; picked: CardId[]; legal: CardId[] | null; onTap: (card: CardId) => void; pull: PullProps;
  nameOf: (place: Place) => string; note: (seat: Seat) => ReactNode; isDim: (seat: Seat) => boolean; children?: ReactNode;
}) {
  const { card, t } = useLanguage();
  const { trick, winner, hand } = game;
  const other = game.players.find(player => player.id !== you)!.id;

  const chip = (seat: Seat) => (
    <div data-spot={`seat:${seat}`} aria-current={turn === seat || undefined}
      className={`turn-chip relative flex h-7 min-w-24 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm ${turn === seat ? 'turn-glow bg-white text-ink' : 'bg-line text-white'} ${isDim(seat) ? 'opacity-70' : ''}`}>
      <span dir="auto" className="max-w-24 truncate font-bold">{nameOf(seat)}</span>
      <span dir="auto" className="shrink-0 text-[13px]">{note(seat)}</span>
      {hand.stage !== 'bid' && hand.bidder === seat && <span className="absolute -top-3 -right-3 rotate-20"><Crown className="w-7" /></span>}
    </div>
  );
  const ground = (seat: Seat) => {
    const place = groundOf(seat);
    const isTurn = turn === place;
    return (
      <ul data-spot={`seat:${place}`} aria-label={nameOf(place)} aria-current={isTurn || undefined}
        className={`turn-chip flex justify-center gap-1.5 rounded-xl p-1 ${isTurn ? 'turn-glow bg-white/25' : 'bg-black/20'}`}>
        {game.grounds.find(one => one.seat === seat)!.piles.map(({ top, count }, i) => {
          const isPicked = top !== null && picked.includes(top);
          const isOut = seat === you && legal !== null && (top === null || !legal.includes(top));
          const face = top === null ? null
            : <PlayCard key={top} id={top} spot={`top:${top}`} className={`turns-up w-full ${isPicked ? 'ring-3 ring-saffron' : ''} ${isOut ? 'brightness-60' : ''}`} />;
          return (
            <li key={i} className="relative w-(--w)">
              {/* the edges of the cards below */}
              {count > 1 && <span aria-hidden="true" className="absolute inset-0 translate-x-[3px] translate-y-[3px] rounded-lg bg-white/60" />}
              {count === 0 ? <span aria-hidden="true" className="block aspect-[5/7] rounded-lg border-2 border-dashed border-white/25" />
                : face === null ? <span role="img" aria-label={t('faceDown')} className="card-back relative block aspect-[5/7] rounded-lg border-2! shadow-none!" />
                  : seat === you ? <button key={top} type="button" aria-label={card(top!)} aria-pressed={isPicked} aria-disabled={isOut || undefined} onClick={() => onTap(top!)} {...pull(top!)} className={`lift relative block w-full rounded-lg ${isPicked ? '-translate-y-1.5' : ''}`}>{face}</button>
                    : <span role="img" aria-label={card(top!)} className="relative block">{face}</span>}
            </li>
          );
        })}
      </ul>
    );
  };
  return (
    <div dir="ltr" className="relative min-h-38 flex-1 [container-type:size]">
      <div className="duel absolute inset-0 grid">
        <div className="grid place-items-center [grid-area:them]">{chip(other)}</div>
        <div className="grid place-items-center [grid-area:theirs]">{ground(other)}</div>
        <div className="relative [grid-area:trick]">
          <span aria-hidden="true" data-spot="center" className="absolute top-1/2 left-1/2 size-px" />
          <ul>
            {/* your own cards lie on top, or their corners would be covered */}
            {trick.map(({ seat: place, card: id }, i) => {
              const seat = ownerOf(place);
              const [x, turned] = spots[place === seat ? 'hand' : 'ground'];
              return (
                <li key={id} data-by={place} className="absolute top-1/2 left-1/2 w-(--w)" style={{ zIndex: i + (seat === you ? 9 : 2), transform: `translate(calc(-50% + var(--w) * ${x}), calc(-50% + var(--w) * var(--y) * ${seat === you ? 1 : -1})) rotate(${turned}deg)` }}>
                  <span className="sr-only">{nameOf(place)}: {card(id)}</span>
                  <PlayCard id={id} spot={`trick:${id}`} className={`w-full transition-[filter] ${winner === null ? '' : winner === place ? 'ring-4 ring-saffron' : 'brightness-70'}`} />
                </li>
              );
            })}
          </ul>
        </div>
        <div className="grid place-items-center [grid-area:mine]">{ground(you)}</div>
        <div className="grid place-items-center [grid-area:me]">{chip(you)}</div>
      </div>
      {children && <div className="absolute inset-0 z-3 grid place-items-center">{children}</div>}
    </div>
  );
}
