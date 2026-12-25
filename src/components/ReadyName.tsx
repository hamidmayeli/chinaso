import { useLanguage } from '../i18n/useLanguage';

/** A name on the scores page, and whether that player is ready. However long the name is, the tick stays in sight. */
export default function ReadyName({ name, isReady, className = '' }: { name: string; isReady: boolean; className?: string }) {
  const { t } = useLanguage();
  return (
    <span className={`flex min-w-0 items-center gap-1.5 ${className}`}>
      <span dir="auto" className="names min-w-0">{name}</span>
      {isReady && <span role="img" aria-label={t('ready')} className="grid size-4.5 shrink-0 place-items-center rounded-full bg-saffron text-ink"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4.500 4.500L19 7" /></svg></span>}
    </span>
  );
}
