import type { ReactNode } from 'react';
import { useSecondsLeft } from '../../components/useSecondsLeft';
import type { TableEvent } from '../../games/table';
import { useLanguage } from '../../i18n/useLanguage';
import type { HostSession } from '../../multiplayer/hostSession';
import { nameOf, type RoomProps } from '../game/types';

/** What happens now, unless everyone has to wait for someone. */
export default function StatusLine({ view, game, host, children }: Pick<RoomProps, 'view' | 'host'> & { game: { events: TableEvent[]; players: { id: string; auto: boolean; gone: boolean }[] }; children: ReactNode }) {
  const { t, list } = useLanguage();
  const last = game.events.at(-1);
  const isNews = last && game.players.find(player => player.id === last.seat)?.auto;
  return (
    <div role="status" className="min-h-6 shrink-0 text-center leading-snug font-semibold">
      {view.paused ? (
        <div className="flex items-center gap-2 text-start">
          <p className="flex-1">{t('paused')} <span className="font-normal">{t('waitingFor', { names: list(view.players.filter(player => !player.online && !game.players.some(({ id, gone }) => gone && id === player.id)).map(player => player.name)) })}</span></p>
          {host && <button type="button" className="btn btn-main shrink-0" onClick={host.session.continueGame}>{t('goOn')}</button>}
        </div>
      ) : view.away ? <Away view={view} /> : <p>{children}</p>}
      {!view.paused && isNews && <p className="text-sm font-normal text-soft">{t(last.type === 'left' ? 'evLeftTeam' : 'evPlayedFor', { name: nameOf(view, last.seat) })}</p>}
    </div>
  );
}

/** For the host, at the bottom of the table in place of their own buttons, as it is someone else's turn. */
export function PlayNow({ session }: { session: HostSession }) {
  const { t } = useLanguage();
  return <button type="button" className="btn btn-main" onClick={session.skipNow}>{t('playNow')}</button>;
}

function Away({ view }: Pick<RoomProps, 'view'>) {
  const { t } = useLanguage();
  const { seat, skipInMs } = view.away!;
  const seconds = useSecondsLeft(view.at, skipInMs);
  const name = nameOf(view, seat);
  return <p>{seconds === null ? t('playingAway', { name }) : t('waitingAway', { name, n: seconds })}</p>;
}
