import { CardFace, MeldCards } from '../../components/Card';
import { Dialog } from '../../components/ui';
import { useSecondsLeft } from '../../components/useSecondsLeft';
import { useMeldName } from '../../components/useMeldName';
import { cardOf, isJoker, type CardId } from '../../games/cards';
import { groupMeld, type Group } from '../../games/chinaso/layout';
import type { End, Meld } from '../../games/chinaso/sets';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';

export type EndOption = { end: End; meld: Meld };

/** Which rank `id` takes in a straight. */
function rankIn(meld: Meld, id: CardId) {
  if (meld.kind === 'trio') return meld.rank;
  const position = meld.low + meld.cards.indexOf(id);
  return position === 14 ? 1 : position;
}

/** Shows both possible results when a joker, or an ace, fits at either end of a straight. */
export function EndDialog({ options, onPick, onClose }: { options: EndOption[]; onPick: (end: End) => void; onClose: () => void }) {
  const { t, rank } = useLanguage();
  const read = useMeldName();
  const joker = options[0].meld.cards.find(isJoker);
  // the low end belongs on the left, as in the straight itself
  const sorted = [...options].sort((a, b) => (a.end === b.end ? 0 : a.end === 'low' ? -1 : 1));
  // without a joker that moves, it is an ace
  const moves = joker !== undefined && rankIn(options[0].meld, joker) !== rankIn(options[1].meld, joker);
  return (
    <Dialog title={t(moves ? 'jokerWhere' : 'aceWhere')} onClose={onClose}>
      <div dir="ltr" className="flex flex-wrap gap-2.5">
        {sorted.map(({ end, meld }) => (
          <button key={end} type="button" data-spot="button:end" aria-label={moves ? t('asCard', { rank: rank(rankIn(meld, joker)) }) : read(meld)} onClick={() => onPick(end)}
            className="flex min-w-36 flex-1 flex-col items-center gap-2 overflow-hidden rounded-[14px] bg-mist px-1 py-3 text-[15px] font-bold">
            {meld.cards.length > 4 ? <LongMeld meld={meld} end={end} /> : <MeldCards meld={meld} width={34} />}
            {moves && t('asCard', { rank: rank(rankIn(meld, joker)) })}
          </button>
        ))}
      </div>
      <button type="button" className="btn text-ink" onClick={onClose}>{t('cancel')}</button>
    </Dialog>
  );
}

/** Only the end that differs, as a longer straight doesn't fit twice. */
function LongMeld({ meld, end }: { meld: Meld; end: End }) {
  const cards = end === 'low' ? meld.cards.slice(0, 4) : meld.cards.slice(-4);
  return (
    <span className="flex items-center gap-0.5">
      {end === 'high' && '…'}
      {cards.map(id => <CardFace key={id} id={id} standsFor={cardOf(id).joker ? rankIn(meld, id) : null} className="w-7" />)}
      {end === 'low' && '…'}
    </span>
  );
}

/** Someone wants their discard back, which needs everyone's agreement. */
export function UndoDialog({ view, undo, onAnswer }: { view: PlayProps['view']; undo: NonNullable<PlayProps['game']['undo']>; onAnswer: (agree: boolean) => void }) {
  const { t, num, card } = useLanguage();
  const seconds = useSecondsLeft(view.at, undo.remainingMs);
  return (
    <Dialog title={t('undoTitle', { card: card(undo.card) })} onClose={() => onAnswer(false)}>
      <div className="flex items-center gap-3.5">
        <CardFace id={undo.card} className="w-[52px] shrink-0 ring-1 ring-[#9fb4b7]" />
        <p className="min-w-0 flex-1">{t('undoText', { name: nameOf(view, undo.seat) })}</p>
        {seconds !== null && <span className="font-title text-[44px] leading-none text-pip">{num(seconds)}</span>}
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-light flex-1" onClick={() => onAnswer(false)}>{t('refuse')}</button>
        <button type="button" className="btn btn-main flex-1" onClick={() => onAnswer(true)}>{t('agree')}</button>
      </div>
    </Dialog>
  );
}

export function LayDownDialog({ groups, left, isFirst, onLay, onClose }: { groups: Group[]; left: number; isFirst: boolean; onLay: () => void; onClose: () => void }) {
  const { t } = useLanguage();
  const read = useMeldName();
  return (
    <Dialog title={t('layTitle')} onClose={onClose}>
      {groups.map(group => {
        const meld = groupMeld(group);
        return <span key={group.cards.join()} role="img" aria-label={read(meld)} className="self-start rounded-lg bg-mist p-1.5"><MeldCards meld={meld} width={44} /></span>;
      })}
      <p>{left > 0 ? t('layKeep', { n: left }) : t('layAll')}</p>
      {left > 0 && isFirst && <p>{t('layAfter')}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-light flex-1" onClick={onClose}>{t('notYet')}</button>
        <button type="button" data-spot="button:lay-confirm" className="btn btn-main flex-1" onClick={onLay}>{t('layDown')}</button>
      </div>
    </Dialog>
  );
}
