import { Component, type ReactNode } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { Message } from './ui';

/** The game is saved after every change, so a reload brings it back. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Crashed /> : this.props.children;
  }
}

function Crashed() {
  const { t } = useLanguage();
  return (
    <Message alert text={t('crashed')}>
      <button type="button" className="btn btn-main" onClick={() => window.location.reload()}>{t('reload')}</button>
      <button type="button" className="btn" onClick={() => window.location.assign(import.meta.env.BASE_URL)}>{t('toHome')}</button>
    </Message>
  );
}
