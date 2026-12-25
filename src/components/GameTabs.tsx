import { KINDS, type GameKind } from '../games/registry';
import { useLanguage } from '../i18n/useLanguage';
import { kindName } from './names';
import { Choice } from './ui';

export default function GameTabs({ value, onChange }: { value: GameKind; onChange: (kind: GameKind) => void }) {
  const { t } = useLanguage();
  return <div className="rounded-xl bg-deep"><Choice dark label={t('whichGame')} value={value} onChange={onChange} options={KINDS.map(kind => ({ value: kind, label: kindName(t, kind) }))} /></div>;
}
