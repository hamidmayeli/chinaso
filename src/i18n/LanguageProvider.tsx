import { useEffect, useState, type ReactNode } from 'react';
import type { Language } from './format';
import { LanguageContext } from './useLanguage';

const KEY = 'chinaso.language';

function savedLanguage(): Language {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'fa') return saved;
  } catch {
    // blocked
  }
  return navigator.language.startsWith('fa') ? 'fa' : 'en';
}

export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(savedLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(KEY, language);
    } catch {
      // only for this visit then
    }
  }, [language]);

  return <LanguageContext value={{ language, setLanguage }}>{children}</LanguageContext>;
}
