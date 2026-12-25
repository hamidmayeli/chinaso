import { Choice } from '../../components/ui';
import type { PasurOptions as Options } from '../../games/pasur/engine';
import { useLanguage } from '../../i18n/useLanguage';

export default function PasurOptions({ options, onChange }: { options: Options; onChange: (options: Options) => void }) {
  const { t, num } = useLanguage();
  return (
    <>
      <div className="text-[15px] font-semibold">{t('target')}</div>
      <Choice dark label={t('target')} value={options.target} onChange={target => onChange({ target })} options={([51, 62, 104] as const).map(n => ({ value: n, label: num(n) }))} />
    </>
  );
}
