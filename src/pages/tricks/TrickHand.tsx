import PlayCard from '../../components/PlayCard';
import type { CardId } from '../../games/cards';
import { useLanguage } from '../../i18n/useLanguage';
import type { PullProps } from './usePull';

const IN_A_ROW = 7;

/** Your own cards, in at most two rows. The corners stay in sight when they don't fit next to each other. */
export default function TrickHand({ cards, picked, legal, fresh = [], onTap, pull }: {
  cards: CardId[]; picked: CardId[]; legal: CardId[] | null; fresh?: CardId[]; onTap: (card: CardId) => void; pull: PullProps;
}) {
  const { card } = useLanguage();
  const perRow = cards.length <= IN_A_ROW ? IN_A_ROW : Math.ceil(cards.length / 2);
  const columns = Math.min(perRow, cards.length);
  return (
    <div dir="ltr" className="grid shrink-0 justify-center gap-y-1.5 pt-2" style={{ gridTemplateColumns: `${columns > 1 ? `repeat(${columns - 1}, minmax(0, 50px)) ` : ''}minmax(46px, 50px)` }}>
      {cards.map(id => {
        const isPicked = picked.includes(id);
        const isOut = legal !== null && !legal.includes(id);
        return (
          <button key={id} type="button" aria-label={card(id)} aria-pressed={isPicked} aria-disabled={isOut || undefined} onClick={() => onTap(id)} {...pull(id)}
            className={`lift min-w-0 rounded-lg ${isPicked ? 'z-1 -translate-y-2.5' : ''}`}>
            <PlayCard id={id} spot={`card:${id}`} className={`w-[46px] ${isPicked ? 'ring-3 ring-saffron' : fresh.includes(id) ? 'ring-3 ring-fresh' : ''} ${isOut ? 'brightness-60' : ''}`} />
          </button>
        );
      })}
    </div>
  );
}
