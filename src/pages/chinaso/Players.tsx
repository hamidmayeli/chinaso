import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';

/** Who is at the table, with the current player lit up. */
export default function Players({ view, game }: Pick<PlayProps, 'view' | 'game'>) {
  const { t, num } = useLanguage();
  const seated = game.players.filter(player => !player.gone);
  const columns = seated.length <= 5 ? seated.length : Math.ceil(seated.length / 2);
  return (
    <ul className="grid shrink-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {seated.map(({ id, cards, down }) => {
        const online = view.players.find(player => player.id === id)?.online;
        const playing = id === game.turn.seat;
        return (
          <li key={id} data-spot={`seat:${id}`} aria-current={playing || undefined}
            className={`turn-chip min-w-0 rounded-[10px] px-1 py-1 text-center leading-snug ${playing ? 'bg-white text-ink' : 'bg-deep'}`}>
            <div dir="auto" className="truncate text-sm font-bold">{nameOf(view, id)}</div>
            <div className={`truncate text-[13px] ${playing ? 'text-ink' : 'text-soft'}`}>
              {!online ? t('offline') : down ? t('cardsDown', { n: cards }) : num(cards)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
