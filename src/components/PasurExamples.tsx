import { cardsNamed } from '../games/cards';
import { exampleSurs, exampleTakes, pasurExamples } from '../i18n/pasurRules';
import { useLanguage } from '../i18n/useLanguage';
import PlayCard from './PlayCard';
import { SuitIcon } from './Suit';

/** Pictures for the rules of Pasur. */
const box = 'mt-2.5 rounded-xl bg-deep p-3 text-white';

function Take({ played, table, takes }: { played: string; table: string; takes: string }) {
  const { language, card, list } = useLanguage();
  const names = (cards: string) => list(cardsNamed(cards).map(card));
  return (
    <span role="img" aria-label={`${names(played)} ${pasurExamples[language].takes} ${names(takes)}`} dir="ltr" className="flex shrink-0 items-center gap-1">
      <span className="w-9"><PlayCard id={cardsNamed(played)[0]} className="w-full" /></span>
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
      {table.split(' ').map((name, i) => <span key={name} className="w-9"><PlayCard id={cardsNamed(table)[i]} className={`w-full ${takes.split(' ').includes(name) ? 'ring-3 ring-saffron' : 'opacity-60'}`} /></span>)}
    </span>
  );
}

export function TakeExamples() {
  const { language } = useLanguage();
  return (
    <ul className={`${box} flex flex-col gap-3`}>
      {exampleTakes.map(([key, played, table, takes]) => (
        <li key={key} className="flex items-center gap-3">
          <Take played={played} table={table} takes={takes} />
          <span className="min-w-0 text-sm leading-snug"><bdi>{pasurExamples[language][key]}</bdi></span>
        </li>
      ))}
    </ul>
  );
}

export function SurExample() {
  const { language, num } = useLanguage();
  return (
    <ul className={`${box} flex flex-col gap-3`}>
      {exampleSurs.map(([key, played, takes, points]) => (
        <li key={key} className="flex items-center gap-3">
          <Take played={played} table={takes} takes={takes} />
          <span className="min-w-0 text-sm leading-snug font-semibold">{pasurExamples[language][key].replace('{n}', num(points))}</span>
        </li>
      ))}
    </ul>
  );
}

export function PasurPoints() {
  const { language, num, card } = useLanguage();
  const texts = pasurExamples[language];
  return (
    <ul className={`${box} flex gap-1.5 text-center`}>
      {([['', 7], ['10D', 3], ['2C', 2], ['AS', 1], ['JH', 1]] as const).map(([name, points]) => (
        <li key={name} className="flex min-w-0 flex-1 flex-col items-center rounded-lg bg-line px-0.5 pt-2 pb-1.5">
          <span className="grid h-13 place-items-center">
            {name ? <span role="img" aria-label={card(cardsNamed(name)[0])} className="w-9"><PlayCard id={cardsNamed(name)[0]} className="w-full" /></span> : <SuitIcon suit="clubs" className="size-10" />}
          </span>
          <span className="mt-1 text-[13px] leading-tight">{!name ? texts.most : points === 1 ? texts.each : ''}</span>
          <b className="mt-auto font-title text-3xl leading-none font-normal text-saffron">{num(points)}</b>
        </li>
      ))}
    </ul>
  );
}
