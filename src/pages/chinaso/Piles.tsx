import { CardFace } from '../../components/Card';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';

/** The deck and the discard pile. They are buttons while you have to draw. */
export default function Piles({ view, game, onDraw }: Pick<PlayProps, 'view' | 'game'> & { onDraw: ((from: 'deck' | 'discard') => void) | null }) {
  const { t, card } = useLanguage();
  const top = game.topDiscard;
  const by = game.offer?.by;
  const box = 'flex min-w-0 flex-1 items-center justify-center gap-4 rounded-[14px] px-2 py-2 text-start text-[15px] leading-tight font-bold';
  const look = (live: boolean) => `${box} ${live ? 'live-pile bg-white text-ink' : 'bg-deep text-white'}`;
  const deck = (
    <>
      <span data-spot="deck" aria-hidden="true" className="card-back h-[62px] w-[46px] shrink-0 rounded-[9px]" />
      <span>{t('deck')}<br /><span className="font-semibold">{t('left', { n: game.deckCount })}</span></span>
    </>
  );
  const discard = (
    <>
      {top === null ? <span data-spot="discard" className="h-[62px] w-[48px] shrink-0 rounded-[9px] border-2 border-dashed border-line" />
        // a new element for each card, as useCardMotion still needs the old one
        : <CardFace key={top} id={top} spot="discard" className="w-[48px] ring-1 ring-[#9fb4b7]" />}
      <span className="min-w-0">
        {onDraw && game.canTakeDiscard ? t('take') : t('discardPile')}
        {by && <><br /><bdi className="block truncate font-semibold">{by === view.you ? t('yours') : nameOf(view, by)}</bdi></>}
      </span>
    </>
  );
  const canTake = onDraw !== null && game.canTakeDiscard;
  const canDraw = onDraw !== null && game.canDrawFromDeck;
  return (
    <div className="flex shrink-0 gap-2">
      {canDraw ? <button type="button" aria-label={t('drawDeck')} onClick={() => onDraw('deck')} className={look(true)}>{deck}</button>
        : <div className={look(false)}>{deck}</div>}
      {canTake ? <button type="button" aria-label={t('takeCard', { card: card(top!) })} onClick={() => onDraw('discard')} className={look(true)}>{discard}</button>
        : <div className={look(false)}><span className="sr-only">{top !== null && card(top)}</span>{discard}</div>}
    </div>
  );
}
