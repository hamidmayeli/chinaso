import type { ReactNode } from 'react';
import { ChinasoExample, DiscardExample, HandExample, JokerExample, PointsExample, SetExamples } from '../components/Examples';
import { HANDS } from '../game/hands';
import { handNeed } from '../i18n/format';
import { rules, type RulesSection } from '../i18n/rules';
import { useLanguage } from '../i18n/useLanguage';

const examples: Partial<Record<RulesSection['id'], ReactNode>> = {
  sets: <><SetExamples /><Hands /></>,
  discards: <DiscardExample />,
  jokers: <JokerExample />,
  goingOut: <ChinasoExample />,
  points: <PointsExample />,
};

export default function RulesText() {
  const { language } = useLanguage();
  return (
    <div className="flex flex-col gap-5">
      {rules[language].map(({ id, title, points }) => (
        <section key={id}>
          <h3 className="font-title text-xl">{title}</h3>
          <ul className="list-disc ps-5 leading-relaxed">{points.map(point => <li key={point}>{point}</li>)}</ul>
          {examples[id]}
        </section>
      ))}
    </div>
  );
}

function Hands() {
  const { t } = useLanguage();
  return (
    <ol className="mt-2.5 flex flex-col gap-1.5">
      {HANDS.map((hand, n) => (
        <li key={n} className="rounded-xl bg-deep px-3 py-2 text-white">
          <div className="mb-1.5 flex justify-between gap-3 text-[15px]">
            <span><b>{t('handTitle', { n: n + 1 })}:</b> {handNeed(t, hand)}</span>
            <span className="shrink-0">{t('cardCount', { n: hand.cards })}</span>
          </div>
          <HandExample hand={hand} />
        </li>
      ))}
    </ol>
  );
}
