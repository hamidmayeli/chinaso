import { useEffect, useRef } from 'react';
import { MeldCards } from '../../components/Card';
import { useMeldName } from '../../components/useMeldName';
import type { CardId } from '../../games/cards';
import type { TableSet } from '../../games/chinaso/engine';
import { placements } from '../../games/chinaso/sets';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';

/** Everyone's sets. With a card picked, the sets that it fits light up and move to the top. */
export default function TableSets({ view, game, picked, canHide, onPlay }: Pick<PlayProps, 'view' | 'game'> & {
  picked: CardId | null; canHide: boolean; onPlay: (set: TableSet) => void;
}) {
  const { t } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const fits = (set: TableSet) => picked !== null && placements(set.meld, picked).length > 0;

  useEffect(() => {
    if (picked !== null && box.current) box.current.scrollTop = 0;
  }, [picked]);

  const owners = [...new Set(game.table.map(set => set.owner))]
    .map(owner => ({ owner, sets: game.table.filter(set => set.owner === owner).sort((a, b) => Number(fits(b)) - Number(fits(a))) }))
    .sort((a, b) => Number(b.sets.some(fits)) - Number(a.sets.some(fits)));

  return (
    <div ref={box} className={`flex-1 overflow-y-auto py-0.5 ${canHide ? 'min-h-0' : 'min-h-20'}`}>
      {owners.length === 0 && <p className="pt-3 text-center text-[15px] text-soft">{t('noSets')}</p>}
      <div className="flex flex-col gap-2">
        {owners.map(({ owner, sets }) => {
          const name = owner === view.you ? t('you') : nameOf(view, owner);
          return (
            <section key={owner} aria-label={t('setsOf', { name })}>
              <div className="pb-1 text-sm font-semibold text-soft first-letter:uppercase"><bdi>{name}</bdi></div>
              <div className="flex flex-wrap gap-1.5">
                {sets.map(set => <SetOnTable key={set.id} set={set} name={name} picked={fits(set) ? picked : null} onPlay={onPlay} />)}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function SetOnTable({ set, name, picked, onPlay }: { set: TableSet; name: string; picked: CardId | null; onPlay: (set: TableSet) => void }) {
  const { t } = useLanguage();
  const cards = useMeldName()(set.meld);
  if (picked === null) {
    return <span role="img" data-spot={`set:${set.id}`} data-size={set.meld.cards.length} aria-label={t('setLabel', { name, cards })} className="rounded-[9px] bg-deep p-1"><MeldCards meld={set.meld} /></span>;
  }
  const isSwap = placements(set.meld, picked)[0].type === 'swap';
  return (
    <button type="button" aria-label={t(isSwap ? 'swapOnSet' : 'playOnSet', { name, cards })} data-spot={`set:${set.id}`} data-size={set.meld.cards.length} onClick={() => onPlay(set)}
      className="m-0.5 rounded-[9px] bg-deep p-1 ring-3 ring-saffron">
      <MeldCards meld={set.meld} />
    </button>
  );
}
