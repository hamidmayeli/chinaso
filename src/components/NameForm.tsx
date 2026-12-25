import { useState, type ReactNode } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { Header, Screen } from './ui';

const KEY = 'chinaso.name';

function lastName() {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

/** Asks for a name, and suggests the one used last time. */
export default function NameForm({ title, button, onSubmit, onBack, children }: {
  children?: ReactNode; title: string; button: string; onSubmit: (name: string) => void; onBack: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(lastName);
  return (
    <Screen>
      <Header title={title} />
      {children}
      <form className={`${children ? 'mt-2' : 'mt-[10vh]'} flex flex-col gap-3`} onSubmit={event => {
        event.preventDefault();
        const clean = name.trim();
        if (!clean) return;
        try {
          localStorage.setItem(KEY, clean);
        } catch {
          // it has to be typed again next time
        }
        onSubmit(clean);
      }}>
        <label htmlFor="name" className="font-semibold">{t('yourName')}</label>
        <input id="name" value={name} onChange={event => setName(event.target.value)} maxLength={16} autoComplete="given-name" autoFocus={!children} dir="auto"
          className="h-14 rounded-xl bg-white px-4 text-xl font-semibold text-ink" />
        <button type="submit" className="btn btn-main min-h-14 text-lg" disabled={!name.trim()}>{button}</button>
        <button type="button" className="btn" onClick={onBack}>{t('back')}</button>
      </form>
    </Screen>
  );
}
