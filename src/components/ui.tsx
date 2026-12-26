import { use, useId, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { Notice } from './notice';

/** A page as wide as a phone. `fixed` fills the screen exactly, so that only its parts scroll. */
export function Screen({ children, fixed = false, ref }: { children: ReactNode; fixed?: boolean; ref?: Ref<HTMLDivElement> }) {
  const notice = use(Notice);
  return (
    <div ref={ref} className={`mx-auto flex w-full max-w-[480px] flex-col gap-2.5 bg-felt px-3 pt-[max(0.75rem,env(safe-area-inset-top))] ${fixed ? 'screen-fixed overflow-hidden select-none' : 'min-h-dvh'}`}>
      <div role="status" className={notice ? 'shrink-0 rounded-xl bg-ink px-3 py-1.5 text-center text-sm font-semibold' : 'hidden'}>{notice}</div>
      {children}
    </div>
  );
}

/** The darker part at the bottom, within reach of the thumb. */
export function Bottom({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-3 flex min-h-0 flex-col gap-2.5 rounded-t-[20px] bg-deep px-3 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

export function Header({ title, children, onMenu }: { title: string; children?: ReactNode; onMenu?: () => void }) {
  const { t } = useLanguage();
  return (
    <header className="flex shrink-0 items-center gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-[25px]">{title}</h1>
        <div className="text-[15px] leading-snug text-soft">{children}</div>
      </div>
      {onMenu && (
        <button type="button" aria-label={t('menu')} onClick={onMenu} className="grid size-11 shrink-0 place-items-center rounded-xl bg-line">
          <Icon path="M4 7h16M4 12h16M4 17h16" />
        </button>
      )}
    </header>
  );
}

export function Icon({ path, className = 'size-5.5' }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={path} />
    </svg>
  );
}

/** A sheet from the bottom of the screen. The browser keeps the focus inside, and closes it with Escape. */
export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // a layout effect closes it while it is still on the page, so that the focus goes back to where it was
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={event => {
        if (event.target !== event.currentTarget) return; // meant for a dialog inside this one
        event.preventDefault();
        onClose();
      }}
      className="sheet mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-white px-4 pt-5.5 pb-[max(1.125rem,env(safe-area-inset-bottom))] text-ink"
    >
      <div className="flex flex-col gap-3.5">
        <h2 id={titleId} className="text-3xl">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

/** One choice out of a few. */
export function Choice<T extends string | number | null>({ label, options, value, onChange, dark = false }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; dark?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={`flex gap-1 rounded-xl p-0 ${dark ? 'bg-felt' : 'bg-mist'}`}>
      {options.map(option => (
        <button
          key={String(option.value)} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}
          className={`min-h-11 flex-1 rounded-[10px] px-3 text-sm font-semibold whitespace-nowrap ${
            option.value === value ? (dark ? 'bg-white text-ink' : 'bg-ink text-white') : (dark ? 'text-white' : 'text-ink')}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function LanguageChoice({ dark = false }: { dark?: boolean }) {
  const { t, language, setLanguage } = useLanguage();
  return (
    <Choice label={t('language')} dark={dark} value={language} onChange={setLanguage}
      options={[{ value: 'en', label: 'English' }, { value: 'fa', label: 'فارسی' }]} />
  );
}

/** A page with one message, and what can be done about it. */
export function Message({ text, children, alert = false }: { text: string; children?: ReactNode; alert?: boolean }) {
  return (
    <Screen>
      <p role={alert ? 'alert' : 'status'} className="mt-[22vh] text-center text-lg text-balance">{text}</p>
      <div className="mx-auto mt-4 flex w-full max-w-72 flex-col gap-2.5">{children}</div>
    </Screen>
  );
}
