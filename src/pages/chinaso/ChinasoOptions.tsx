import { Choice } from '../../components/ui';
import type { Options } from '../../games/chinaso/engine';
import { useLanguage } from '../../i18n/useLanguage';

export default function ChinasoOptions({ options, onChange }: { options: Options; onChange: (options: Options) => void }) {
  const { t } = useLanguage();
  return (
    <>
      <Choice dark label={t('sevenHands')} value={options.express ? 1 : 0} onChange={express => onChange({ ...options, express: express === 1 })}
        options={[{ value: 0, label: t('sevenHands') }, { value: 1, label: t('express') }]} />
      <div className="text-[15px] font-semibold">{t('claimTime')}</div>
      <Choice dark label={t('claimTime')} value={options.claimSeconds} onChange={claimSeconds => onChange({ ...options, claimSeconds })}
        options={[...[5, 8, 15].map(n => ({ value: n as number | null, label: t('seconds', { n }) })), { value: null, label: t('noLimit') }]} />
    </>
  );
}
