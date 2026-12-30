import type { ReactNode } from 'react';
import { cardsNamed } from '../games/cards';
import type { HandRule } from '../games/chinaso/hands';
import { readAs } from '../games/chinaso/sets';
import { exampleTexts, rightSets, wrongSets } from '../i18n/examples';
import { useLanguage } from '../i18n/useLanguage';
import { CardFace, MeldCards } from './Card';
import { Icon } from './ui';
import { useMeldName } from './useMeldName';

/** Pictures for the rules, drawn with the game's own cards. They bring their own background, as the rules are on dark and on white. */
const box = 'mt-2.5 rounded-xl bg-deep p-3 text-white';

/** A set, given as in `cardsNamed`. */
function Meld({ cards, width = 30 }: { cards: string; width?: number }) {
  const read = useMeldName();
  const meld = readAs(cardsNamed(cards), 'high')!;
  return <span role="img" aria-label={read(meld)} className="shrink-0"><MeldCards meld={meld} width={width} /></span>;
}

function Loose({ cards, width = 30 }: { cards: string; width?: number }) {
  const { card, list } = useLanguage();
  const ids = cardsNamed(cards);
  return (
    <span role="img" aria-label={list(ids.map(card))} dir="ltr" className="flex shrink-0 gap-0.5">
      {ids.map(id => <span key={id} style={{ width }}><CardFace id={id} className="w-full" /></span>)}
    </span>
  );
}

function Row({ isRight, children, text }: { isRight: boolean; children: ReactNode; text: string }) {
  const { t } = useLanguage();
  return (
    <li className="flex items-center gap-2.5">
      <span className={`grid size-6 shrink-0 place-items-center rounded-full ${isRight ? 'bg-fresh text-ink' : 'bg-pip'}`}>
        <span className="sr-only">{t(isRight ? 'right' : 'wrong')}</span>
        <Icon path={isRight ? 'M5 13l5 5L20 7' : 'M6 6l12 12M18 6L6 18'} className="size-4" />
      </span>
      {children}
      <span className="min-w-0 text-sm leading-snug">{text}</span>
    </li>
  );
}

export function SetExamples() {
  const texts = exampleTexts[useLanguage().language];
  return (
    <ul className={`${box} flex flex-col gap-2`}>
      {rightSets.map(([key, cards]) => <Row key={key} isRight text={texts[key]}><Meld cards={cards} /></Row>)}
      {wrongSets.map(([key, cards]) => <Row key={key} isRight={false} text={texts[key]}><Loose cards={cards} /></Row>)}
    </ul>
  );
}

const TRIOS = ['7H 7S 7C', 'KD KS KC', '4H 4C 4D', '10S 10H 10D'];
const STRAIGHTS = ['3H 4H 5H', '9S 10S JS', '2D 3D 4D'];

/** The sets that a hand requires, with example cards. */
export function HandExample({ hand, width = 23 }: { hand: Pick<HandRule, 'trios' | 'straights'>; width?: number }) {
  return (
    <span className="flex flex-wrap gap-x-2.5 gap-y-1.5">
      {[...TRIOS.slice(0, hand.trios), ...STRAIGHTS.slice(0, hand.straights)].map(cards => <Meld key={cards} cards={cards} width={width} />)}
    </span>
  );
}

/** Who gets a discard: a small table seen from above. */
export function DiscardExample() {
  const { num, language } = useLanguage();
  const texts = exampleTexts[language];
  // the last one can't have their own discard back
  const names = [texts.playsNow, num(1), num(2), texts.discarded];
  const seats = ['top-0 left-1/2 -translate-x-1/2', 'top-1/2 right-0 -translate-y-1/2', 'bottom-0 left-1/2 -translate-x-1/2', 'top-1/2 left-0 -translate-y-1/2'];
  return (
    <figure className={box}>
      <div dir="ltr" className="relative mx-auto h-44 w-64">
        <svg aria-hidden="true" viewBox="0 0 256 176" className="absolute inset-0 text-line" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M172 26a92 62 0 0 1 40 34M212 116a92 62 0 0 1-40 34" />
          <path d="M213 48v13h-13M184 151h-13v-12" />
        </svg>
        <CardFace id={cardsNamed('QC')[0]} className="absolute top-1/2 left-1/2 w-10 -translate-1/2" />
        {seats.map((place, i) => (
          <span key={place} dir="auto" className={`absolute grid h-10 min-w-16 place-items-center rounded-[10px] px-2 text-sm font-bold ${place} ${i === 0 ? 'bg-white text-ink' : 'bg-line'}`}>
            {names[i]}
          </span>
        ))}
      </div>
      <figcaption className="mt-2 text-sm leading-snug">{texts.discardOrder}</figcaption>
    </figure>
  );
}

const Arrow = () => <Icon path="M12 5v14M6 13l6 6 6-6" className="size-5 text-fresh" />;

export function JokerExample() {
  const texts = exampleTexts[useLanguage().language];
  return (
    <figure className={`${box} flex flex-col items-center gap-1.5`}>
      <span className="flex items-center gap-3"><Meld cards="8H * 10H" /><b className="text-xl">+</b><Loose cards="9H" /></span>
      <Arrow />
      <Meld cards="8H 9H 10H *" />
      <figcaption className="text-center text-sm leading-snug">{texts.swap}</figcaption>
    </figure>
  );
}

export function ChinasoExample() {
  const texts = exampleTexts[useLanguage().language];
  return (
    <figure className={`${box} flex flex-col gap-2`}>
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <Meld cards="7H 7S 7C" width={23} /><Meld cards="KD KS KC" width={23} /><Meld cards="2D 3D 4D" width={23} />
        <b>+</b><Loose cards="QS" width={23} />
      </span>
      <figcaption className="text-sm leading-snug">{texts.chinaso}</figcaption>
    </figure>
  );
}

export function PointsExample() {
  const { num } = useLanguage();
  return (
    <ul className={`${box} flex justify-between gap-1.5`}>
      {([['2C', 2], ['9D', 9], ['JS', 10], ['QH', 10], ['KC', 10], ['AS', 20], ['*', 50]] as const).map(([card, points]) => (
        <li key={card} className="flex flex-col items-center gap-1 font-bold"><Loose cards={card} width={34} />{num(points)}</li>
      ))}
    </ul>
  );
}
