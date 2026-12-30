import type { ReactNode } from 'react';
import { cardsNamed } from '../games/cards';
import { KINDS, RULES, type GameKind } from '../games/registry';
import type { TextKey } from '../i18n/en';
import { useLanguage } from '../i18n/useLanguage';
import { CardFace } from './Card';
import { capital, kindName } from './names';
import PlayCard from './PlayCard';
import { Crown } from './Suit';

const TURNS = ['-rotate-14 translate-y-1', '-translate-y-0.5', 'rotate-14 translate-y-1'];
const fan = (cards: ReactNode[]) => cards.map((card, i) => <span key={i} className={`-mx-1.5 w-9 ${TURNS[i]}`}>{card}</span>);

const pictures: Record<GameKind, { color: string; picture: ReactNode }> = {
  chinaso: { color: '#0a6670', picture: fan(cardsNamed('8H * 10H').map(id => <CardFace key={id} id={id} className="w-full shadow" />)) },
  hokm: { color: '#17653f', picture: <>{fan(cardsNamed('QH AS KC').map(id => <PlayCard key={id} id={id} className="w-full" />))}<Crown className="absolute -top-1.5 w-7" /></> },
  shelem: { color: '#4a2c6b', picture: fan(cardsNamed('10D AD 5D').map(id => <PlayCard key={id} id={id} className="w-full" />)) },
  pasur: { color: '#7a3a1e', picture: fan(cardsNamed('7C JD 4H').map(id => <PlayCard key={id} id={id} className="w-full" />)) },
};

/** The games as tiles, in the colours of their tables. */
export default function GamePicker({ value, onChange }: { value: GameKind; onChange: (kind: GameKind) => void }) {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={t('whichGame')} className="grid grid-cols-2 gap-2.5">
      {KINDS.map(kind => {
        const { min, max } = RULES[kind].players;
        return (
          <button key={kind} type="button" aria-pressed={kind === value} onClick={() => onChange(kind)} style={{ background: pictures[kind].color }}
            className={`flex min-w-0 flex-col items-center rounded-2xl px-2 pt-3.5 pb-2.5 text-center text-white ${kind === value ? 'ring-4 ring-saffron' : 'ring-1 ring-white/35'}`}>
            <span dir="ltr" aria-hidden="true" className="relative flex justify-center">{pictures[kind].picture}</span>
            <span className="mt-1.5 font-title text-2xl leading-tight">{kindName(t, kind)}</span>
            <span className="text-[13px] leading-snug">{t(`about${capital(kind)}` as TextKey)}</span>
            <span className="text-[13px] font-semibold">{t('playersRange', { min, max })}</span>
          </button>
        );
      })}
    </div>
  );
}
