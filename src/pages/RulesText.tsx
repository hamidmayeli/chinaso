import { HANDS } from '../game/hands';
import { handNeed } from '../i18n/format';
import { rules } from '../i18n/rules';
import { useLanguage } from '../i18n/useLanguage';

export default function RulesText() {
  const { t, language } = useLanguage();
  return (
    <div className="flex flex-col gap-4">
      {rules[language].map(({ title, points }, i) => (
        <section key={title}>
          <h3 className="font-title text-xl">{title}</h3>
          <ul className="list-disc ps-5 leading-relaxed">{points.map(point => <li key={point}>{point}</li>)}</ul>
          {i === 1 && (
            <ol className="mt-2 flex flex-col gap-0.5">
              {HANDS.map((hand, n) => (
                <li key={n} className="flex justify-between gap-3">
                  <span><b>{t('handTitle', { n: n + 1 })}:</b> {handNeed(t, hand)}</span>
                  <span className="shrink-0">{t('cardCount', { n: hand.cards })}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  );
}
