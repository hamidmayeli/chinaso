import { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Bottom, Header, Screen } from '../components/ui';
import { useLanguage } from '../i18n/useLanguage';
import RulesText from './RulesText';

export default function Rules() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { key } = useLocation();
  // 'default' means that the visit started on this page
  const isLeaving = useRef(false);
  const back = () => {
    if (isLeaving.current) return; // a double tap would go back too far
    isLeaving.current = true;
    void (key === 'default' ? navigate('/', { replace: true }) : navigate(-1));
  };
  return (
    <Screen>
      <Header title={t('howToPlay')} />
      <RulesText />
      <div className="sticky bottom-0 mt-auto">
        <Bottom>
          <button type="button" className="btn btn-main" onClick={back}>{t('back')}</button>
        </Bottom>
      </div>
    </Screen>
  );
}
