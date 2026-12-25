import { useLanguage } from '../i18n/useLanguage';

/** One player, or a team. A name that is too long loses its own end, in whichever language it is. */
export default function SideNames({ names, className = '' }: { names: string[]; className?: string }) {
  const { t, list } = useLanguage();
  const and = list(['|', '|']).split(/\u2068?\|\u2069?/)[1];
  return (
    <span className={`flex min-w-0 whitespace-pre ${className}`}>
      {names.flatMap((name, i) => [
        ...(i > 0 ? [<span key={`and${i}`} className="shrink-0">{and}</span>] : []),
        <span key={i} dir="auto" className={`names ${name === t('you2') ? 'shrink-0' : 'min-w-0'}`}>{name}</span>,
      ])}
    </span>
  );
}
