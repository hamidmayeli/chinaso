import { useState, type ReactNode } from 'react';
import { isRed } from '../../components/names';
import { SuitIcon } from '../../components/Suit';
import { SUITS, type Suit } from '../../games/cards';
import { useLanguage } from '../../i18n/useLanguage';

export function TrumpBadge({ suit }: { suit: Suit }) {
  const { t } = useLanguage();
  return (
    <span role="img" aria-label={t('trumps', { suit: t(suit) })} className={`grid size-11 shrink-0 place-items-center rounded-xl bg-white ${isRed(suit) ? 'text-pip' : 'text-ink'}`}>
      <SuitIcon suit={suit} className="size-7" />
    </span>
  );
}

/** The suit fills the screen for a moment when it is named, but not if that was before this page was open. */
export function TrumpReveal({ hand, suit }: { hand: number; suit: Suit | null }) {
  const [known] = useState(suit && hand);
  if (!suit || hand === known) return null;
  return <Reveal key={hand}><span className={`grid size-44 place-items-center rounded-full bg-white ${isRed(suit) ? 'text-pip' : 'text-ink'}`}><SuitIcon suit={suit} className="size-28" /></span></Reveal>;
}

export const Reveal = ({ children }: { children: ReactNode }) => <div aria-hidden="true" className="trump-reveal">{children}</div>;

export function Panel({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-white p-2.5 text-ink shadow-xl">{children}</div>;
}

export function TrumpChoice({ value, onPick }: { value?: Suit | null; onPick: (suit: Suit) => void }) {
  const { t } = useLanguage();
  return (
    <Panel>
      <div role="group" aria-label={t('nameTrumps')} className="grid grid-cols-2 gap-2">
        {SUITS.map(suit => (
          <button key={suit} type="button" aria-label={t(suit)} aria-pressed={value === undefined ? undefined : value === suit} data-spot={value === suit ? undefined : `suit:${suit}`} onClick={() => onPick(suit)} className={`grid size-14 place-items-center rounded-xl ${value === suit ? 'bg-saffron' : 'bg-mist'} ${isRed(suit) ? 'text-pip' : 'text-ink'}`}>
            <SuitIcon suit={suit} className="size-9" />
          </button>
        ))}
      </div>
    </Panel>
  );
}

/** While the others wait for the trumps. */
export function SuitWave() {
  return (
    <div aria-hidden="true" className="flex gap-2">
      {SUITS.map((suit, i) => <span key={suit} className={`suit-wave ${isRed(suit) ? 'text-[#ff8d9f]' : 'text-white'}`} style={{ animationDelay: `${i * 0.15}s` }}><SuitIcon suit={suit} className="size-7" /></span>)}
    </div>
  );
}
