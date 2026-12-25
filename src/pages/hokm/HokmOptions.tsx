import { Choice } from '../../components/ui';
import type { HokmOptions as Options } from '../../games/hokm/engine';
import { useLanguage } from '../../i18n/useLanguage';

export default function HokmOptions({ options, onChange }: { options: Options; onChange: (options: Options) => void }) {
  const { t, num } = useLanguage();
  return (
    <>
      <div className="text-[15px] font-semibold">{t('target')}</div>
      <Choice dark label={t('target')} value={options.target} onChange={target => onChange({ target })} options={[3, 5, 7].map(n => ({ value: n, label: num(n) }))} />
    </>
  );
}
