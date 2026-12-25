import { useEffect, useState } from 'react';
import { help } from '../i18n/help';
import { useLanguage } from '../i18n/useLanguage';
import { Dialog } from './ui';

const SLOW = 10_000;

/** What to try when a phone can't join. */
export function HelpList() {
  const { language } = useLanguage();
  return (
    <ol className="flex flex-col gap-3">
      {help[language].map(({ title, text }) => (
        <li key={title}>
          <h3 className="font-bold">{title}</h3>
          <p className="text-[15px] leading-relaxed">{text}</p>
        </li>
      ))}
    </ol>
  );
}

/** The list on a page about a failed connection. With `whenSlow` it only comes after a while. */
export function ConnectionHelp({ whenSlow = false }: { whenSlow?: boolean }) {
  const { t } = useLanguage();
  const [isShown, setIsShown] = useState(!whenSlow);
  useEffect(() => {
    if (!whenSlow) return;
    const id = setTimeout(() => setIsShown(true), SLOW);
    return () => clearTimeout(id);
  }, [whenSlow]);
  if (!isShown) return null;
  return (
    <section aria-label={t('helpTitle')} className="mt-3 mb-6 rounded-2xl bg-deep px-4 py-3.5">
      <h2 className="mb-2.5 text-2xl">{t('helpTitle')}</h2>
      <HelpList />
    </section>
  );
}

/** For the host, who can do most about it. */
export function HelpButton({ className }: { className: string }) {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setIsOpen(true)}>{t('cantJoin')}</button>
      {isOpen && (
        <Dialog title={t('helpTitle')} onClose={() => setIsOpen(false)}>
          <HelpList />
          <button type="button" className="btn btn-main sticky bottom-0" onClick={() => setIsOpen(false)}>{t('close')}</button>
        </Dialog>
      )}
    </>
  );
}
