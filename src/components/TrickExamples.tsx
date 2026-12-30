import { cardsNamed } from '../games/cards';
import { exampleTricks, hokmExamples } from '../i18n/hokmRules';
import { useLanguage } from '../i18n/useLanguage';
import PlayCard from './PlayCard';
import { Crown } from './Suit';

/** Pictures for the rules of the trick games. */
const box = 'mt-2.5 rounded-xl bg-deep p-3 text-white';

export function TrickExamples() {
  const { language, card, list } = useLanguage();
  return (
    <ul className={`${box} flex flex-col gap-3`}>
      {exampleTricks.map(([key, , cards, best]) => (
        <li key={key} className="flex items-center gap-3">
          <span role="img" aria-label={list(cardsNamed(cards).map(card))} dir="ltr" className="flex shrink-0 gap-1">
            {cards.split(' ').map((name, i) => <span key={name} className="w-9"><PlayCard id={cardsNamed(cards)[i]} className={`w-full ${name === best ? 'ring-3 ring-saffron' : 'opacity-75'}`} /></span>)}
          </span>
          <span className="min-w-0 text-sm leading-snug">{hokmExamples[language][key]}</span>
        </li>
      ))}
    </ul>
  );
}

/** Who sits where with four players, and which way the game goes. */
export function SeatsExample() {
  const { language } = useLanguage();
  const texts = hokmExamples[language];
  const seat = 'absolute grid h-10 min-w-20 place-items-center rounded-[10px] px-2 text-sm font-bold';
  return (
    <figure className={box}>
      <div dir="ltr" className="relative mx-auto h-44 w-72">
        <svg aria-hidden="true" viewBox="0 0 288 176" className="absolute inset-0 text-line" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M196 148a92 58 0 0 0 40-34M236 62a92 58 0 0 0-40-34M92 28a92 58 0 0 0-40 34M52 114a92 58 0 0 0 40 34" />
          <path d="M226 118l10-6 5 11M208 24l-13 4 5 12M61 57l-9 7-6-11M79 153l14-5-6-12" />
        </svg>
        <Crown className="absolute top-1/2 left-1/2 w-12 -translate-1/2" />
        <span dir="auto" className={`${seat} bottom-0 left-1/2 -translate-x-1/2 bg-saffron text-ink`}>{texts.you}</span>
        <span dir="auto" className={`${seat} top-0 left-1/2 -translate-x-1/2 bg-saffron text-ink`}>{texts.partner}</span>
        <span dir="auto" className={`${seat} top-1/2 left-0 max-w-24 -translate-y-1/2 bg-line text-center leading-tight`}>{texts.opponent}</span>
        <span dir="auto" className={`${seat} top-1/2 right-0 max-w-24 -translate-y-1/2 bg-line text-center leading-tight`}>{texts.opponent}</span>
      </div>
    </figure>
  );
}

export function HokmPoints() {
  const { language, num } = useLanguage();
  const texts = hokmExamples[language];
  return (
    <ul className={`${box} flex gap-2 text-center`}>
      {([['win', '7–4', 1], ['kot', '7–0', 2], ['hakemKot', '0–7', 3]] as const).map(([key, tricks, points]) => (
        <li key={key} className="flex flex-1 flex-col items-center rounded-lg bg-line px-1 py-2">
          <span dir="ltr" className="text-sm font-semibold">{tricks.split('–').map(n => num(Number(n))).join('–')}</span>
          <b className="font-title text-3xl leading-tight font-normal text-saffron">{num(points)}</b>
          <span className="text-[13px] leading-snug">{texts[key]}</span>
        </li>
      ))}
    </ul>
  );
}

export function PickExample() {
  const { language, card } = useLanguage();
  const texts = hokmExamples[language];
  const [first] = cardsNamed('AC');
  return (
    <figure className={`${box} flex items-center gap-4`}>
      <span role="img" aria-label={card(first)} className="w-14 shrink-0"><PlayCard id={first} className="w-full" /></span>
      <figcaption className="flex flex-col gap-1.5 text-sm">
        <span className="rounded-lg bg-saffron px-2.5 py-1.5 font-semibold text-ink">{texts.keep}</span>
        <span className="rounded-lg bg-line px-2.5 py-1.5 font-semibold">{texts.throw}</span>
      </figcaption>
    </figure>
  );
}
