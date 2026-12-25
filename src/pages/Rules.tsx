import { useNavigate } from 'react-router';
import GameTabs from '../components/GameTabs';
import { useKind } from '../components/useKind';
import { Bottom, Header, Screen } from '../components/ui';
import { useBack } from '../components/useBack';
import { useLanguage } from '../i18n/useLanguage';
import RulesText from './RulesText';

export default function Rules() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { back, replace } = useBack('/');
  const kind = useKind();
  return (
    <Screen>
      <Header title={t('howToPlay')} />
      <GameTabs value={kind} onChange={other => replace(`/rules?game=${other}`)} />
      <RulesText kind={kind} />
      <div className="sticky bottom-0 mt-auto">
        <Bottom>
          <div className="flex gap-2">
            <button type="button" className="btn btn-quiet flex-1" onClick={back}>{t('back')}</button>
            <button type="button" className="btn btn-main flex-1" onClick={() => void navigate(`/learn?game=${kind}`)}>{t('learn')}</button>
          </div>
        </Bottom>
      </div>
    </Screen>
  );
}
