import { cardsNamed } from '../games/cards';
import { exampleBid, exampleScores, shelemExamples } from '../i18n/shelemRules';
import { useLanguage } from '../i18n/useLanguage';
import PlayCard from './PlayCard';

/** Pictures for the rules of Shelem. */
const box = 'mt-2.5 rounded-xl bg-deep p-3 text-white';
const parts = [['aces', 40, 'AS', 10], ['tens', 40, '10H', 10], ['fives', 20, '5D', 5], ['tricks', 60, '', 5], ['aside', 5, '', 5]] as const;

export function ShelemValues() {
  const { language, num } = useLanguage();
  const texts = shelemExamples[language];
  return (
    <figure className={box}>
      <ul className="flex gap-1.5 text-center">
        {parts.map(([key, all, name, each]) => (
          <li key={key} className="flex min-w-0 flex-1 flex-col items-center rounded-lg bg-line px-0.5 pt-2 pb-1.5">
            <span aria-hidden="true" className="flex h-13 items-center">
              {name ? <span className="w-9"><PlayCard id={cardsNamed(name)[0]} className="w-full" /></span>
                : [-10, 0, 10].slice(0, key === 'aside' ? 2 : 3).map(turn => <span key={turn} style={{ rotate: `${turn}deg` }} className="card-back -mx-2.5 h-10 w-7 rounded-md border-2! shadow-none!" />)}
            </span>
            <span className="mt-1 text-[13px] leading-tight">{texts[key]}</span>
            {key !== 'aside' && <span dir="ltr" className="text-[13px] text-soft">× {num(each)}</span>}
            <b className="mt-auto font-title text-2xl leading-none font-normal text-saffron">{num(all)}</b>
          </li>
        ))}
      </ul>
      <figcaption dir="ltr" className="mt-2 text-center font-semibold">{parts.map(part => num(part[1])).join(' + ')} = {num(parts.reduce((sum, part) => sum + part[1], 0))}</figcaption>
    </figure>
  );
}

export function ShelemScoreExample() {
  const { language, num } = useLanguage();
  const texts = shelemExamples[language];
  const signed = (n: number) => <span dir="ltr" className="inline-block">{n > 0 ? '+' : ''}{num(n)}</span>;
  return (
    <table className={`${box} block`}>
      <caption className="mb-1.5 font-semibold">{texts.bid.replace('{n}', num(exampleBid))}</caption>
      <thead className="text-[13px] text-soft"><tr>{(['takes', 'gets', 'others'] as const).map(key => <th key={key} scope="col" className="w-1/3 min-w-24 font-normal">{texts[key]}</th>)}</tr></thead>
      <tbody>
        {exampleScores.map(([taken, own, others]) => (
          <tr key={taken} className="text-center">
            <td className="py-1 text-lg">{num(taken)}</td>
            <td className={`font-title text-2xl leading-none ${own > 0 ? 'text-saffron' : 'text-[#ffb3bf]'}`}>{signed(own)}</td>
            <td className="text-lg">{signed(others)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The four cards of a trick between two players, when you lead. The third one takes it. */
export function DuelExample() {
  const { language, card } = useLanguage();
  const texts = shelemExamples[language];
  return (
    <ol className={`${box} flex gap-2 text-center`}>
      {([['first', '8C'], ['second', 'KC'], ['third', 'AC'], ['fourth', '3C']] as const).map(([key, name], i) => {
        const [id] = cardsNamed(name);
        return (
          <li key={key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span role="img" aria-label={card(id)} className="relative w-12">
              {i > 1 && <span aria-hidden="true" className="absolute inset-0 translate-1 rounded-lg bg-white/60" />}
              <PlayCard id={id} className={`relative w-full ${key === 'third' ? 'ring-3 ring-saffron' : ''}`} />
            </span>
            <span className="text-[13px] leading-tight">{texts[key]}</span>
          </li>
        );
      })}
    </ol>
  );
}
