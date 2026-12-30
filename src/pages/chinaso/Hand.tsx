import { CardFace, MeldCards } from '../../components/Card';
import { Choice, Icon } from '../../components/ui';
import { useMeldName } from '../../components/useMeldName';
import type { CardId } from '../../games/cards';
import { fitsGroup, groupMeld, looseCards, type Group, type Layout } from '../../games/chinaso/layout';
import { useLanguage } from '../../i18n/useLanguage';

/** The groups made so far, waiting to be laid down. */
export function Tray({ groups, picked, onTap }: { groups: Group[]; picked: CardId[]; onTap: (group: Group) => void }) {
  const { t } = useLanguage();
  const read = useMeldName();
  if (groups.length === 0) return null;
  return (
    <div className="flex shrink-0 flex-wrap gap-1.5 short:flex-nowrap short:overflow-x-auto">
      {groups.map(group => {
        const meld = groupMeld(group);
        const kind = t(meld.kind === 'trio' ? 'groupTrio' : 'groupStraight');
        return (
          <button key={group.cards.join()} type="button" data-spot={`group:${group.cards.join()}`} aria-label={t(fitsGroup(group, picked) ? 'addToGroup' : 'ungroup', { kind, cards: read(meld) })} onClick={() => onTap(group)}
            className="flex shrink-0 flex-col items-center gap-0.5 rounded-[11px] bg-felt px-1 pt-1 pb-0.5 text-[13px] font-semibold">
            <MeldCards meld={meld} width={32} />
            {kind}
          </button>
        );
      })}
    </div>
  );
}

/** The cards that are not in a group, seven in a row and never on top of each other. */
export function Hand({ layout, picked, onTap, onSort, onMove }: {
  layout: Layout; picked: CardId[]; onTap: (id: CardId) => void; onSort: (by: 'rank' | 'suit') => void; onMove: (by: -1 | 1) => void;
}) {
  const { t, card } = useLanguage();
  const loose = looseCards(layout);
  const title = t(layout.groups.length > 0 ? 'moreCards' : 'yourCards', { n: loose.length });
  return (
    <>
      <div className="flex min-h-11 shrink-0 items-center justify-between gap-2">
        <div className="text-[15px] font-semibold">{title}</div>
        {picked.length === 1 ? (
          <div dir="ltr" className="flex gap-1.5">
            <MoveButton label={t('moveLeft')} path="M15 5l-7 7 7 7" onClick={() => onMove(-1)} />
            <MoveButton label={t('moveRight')} path="M9 5l7 7-7 7" onClick={() => onMove(1)} />
          </div>
        ) : (
          <Choice dark label={title} value={layout.sort} onChange={by => { if (by !== 'own') onSort(by); }}
            options={[{ value: 'rank', label: t('sortRank') }, { value: 'suit', label: t('sortSuit') }]} />
        )}
      </div>
      <div dir="ltr" className="shrink-0 pt-2.5 pb-1">
        <div className="grid grid-cols-7 gap-[5px]">
          {loose.map(id => {
            const isPicked = picked.includes(id);
            return (
              <button key={id} type="button" aria-label={card(id)} aria-pressed={isPicked} data-fresh={layout.fresh.includes(id)} onClick={() => onTap(id)}
                className={`lift rounded-[14%/11%] shadow-[0_2px_0_rgb(4_38_43/0.45)] ${isPicked ? '-translate-y-1.5 ring-3 ring-saffron'
                  : layout.fresh.includes(id) ? 'ring-3 ring-fresh' : ''}`}>
                <CardFace id={id} spot={`card:${id}`} className="w-full" />
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

function MoveButton({ label, path, onClick }: { label: string; path: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid h-11 w-14 place-items-center rounded-xl bg-line">
      <Icon path={path} />
    </button>
  );
}
