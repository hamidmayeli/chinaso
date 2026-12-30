import { CardFace } from '../../components/Card';
import { useSecondsLeft } from '../../components/useSecondsLeft';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';

/** Asks whether you want a discard outside your turn. */
export default function Claim({ view, offer, turn, isOpen, onChange, onAnswer }: {
  view: PlayProps['view']; offer: NonNullable<PlayProps['game']['offer']>; turn: PlayProps['game']['turn'];
  isOpen: boolean; onChange: () => void; onAnswer: (want: boolean) => void;
}) {
  const { t, num, card } = useLanguage();
  const seconds = useSecondsLeft(view.at, offer.remainingMs);
  const name = nameOf(view, turn.seat);
  const clock = seconds !== null && <span className="font-title text-[44px] leading-none text-pip">{num(seconds)}</span>;

  if (!isOpen) {
    return (
      <div className="flex shrink-0 items-center gap-3 rounded-[18px] bg-white py-1.5 ps-3 pe-2 text-ink">
        <CardFace key={offer.card} id={offer.card} spot="discard" className="w-9 ring-1 ring-[#9fb4b7]" />
        <span className="min-w-0 flex-1 text-[15px] font-semibold">{t(offer.answer ? 'asked' : 'passed', { card: card(offer.card) })}</span>
        {clock}
        <button type="button" onClick={onChange} className="btn btn-light min-h-11 text-sm">{t('change')}</button>
      </div>
    );
  }
  return (
    <section aria-label={t('claimTitle', { card: card(offer.card) })} className="flex shrink-0 flex-col gap-2.5 rounded-[18px] bg-white p-3 text-ink short:gap-2 short:p-2">
      <div className="flex items-center gap-3.5">
        <CardFace key={offer.card} id={offer.card} spot="discard" className="w-[52px] ring-1 short:w-9 ring-[#9fb4b7]" />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl short:text-lg">{t('claimTitle', { card: card(offer.card) })}</h2>
          <p className="text-[15px] leading-snug short:text-[13px]">{t(turn.hasDrawn ? 'claimNow' : 'claimEarly', { name })}</p>
        </div>
        {clock}
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-light flex-1" onClick={() => onAnswer(false)}>{t('noThanks')}</button>
        <button type="button" data-spot="button:want" className="btn btn-main flex-1" onClick={() => onAnswer(true)}>{t('want')}</button>
      </div>
    </section>
  );
}
