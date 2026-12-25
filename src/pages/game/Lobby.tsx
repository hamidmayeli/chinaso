import { HelpButton } from '../../components/ConnectionHelp';
import RoomCode from '../../components/RoomCode';
import { Bottom, Choice, Header, Icon, Screen } from '../../components/ui';
import { decksFor, MIN_PLAYERS } from '../../game/cards';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type RoomProps } from './types';

export default function Lobby({ view, roomId, host, onMenu }: RoomProps & { onMenu: () => void }) {
  const { t } = useLanguage();
  const { players, options } = view;
  const session = host?.session;
  return (
    <Screen>
      <Header title={t('room')} onMenu={onMenu}>{t('scanToJoin', { site: window.location.host })}</Header>
      <RoomCode roomId={roomId} />
      {host && <HelpButton className="min-h-11 self-center px-3 text-[15px] font-semibold underline underline-offset-4" />}
      <div className="flex-1" />
      <Bottom>
        <div className="text-[15px] font-semibold">{t('lobbyCount', { n: players.length, decks: decksFor(players.length) })}</div>
        <ul className="flex flex-col gap-1.5">
          {players.map((player, i) => (
            <li key={player.id} className="flex min-h-11 items-center rounded-xl bg-felt ps-3">
              <div className="min-w-0 flex-1 truncate font-bold">
                <bdi>{player.name}</bdi>{' '}
                <span className="font-normal text-soft">
                  {[player.isHost && t('host'), player.id === view.you && !player.isHost && t('you'), !player.online && t('offline')].filter(Boolean).join(', ')}
                </span>
              </div>
              {session && (
                <>
                  <SeatButton label={t('moveUp', { name: player.name })} path="M6 14l6-6 6 6" disabled={i === 0} onClick={() => session.movePlayer(player.id, -1)} />
                  <SeatButton label={t('moveDown', { name: player.name })} path="M6 10l6 6 6-6" disabled={i === players.length - 1} onClick={() => session.movePlayer(player.id, 1)} />
                  {!player.isHost && <SeatButton label={t('removePlayer', { name: player.name })} path="M6 6l12 12M18 6L6 18" onClick={() => session.removePlayer(player.id)} />}
                </>
              )}
            </li>
          ))}
        </ul>
        {session ? (
          <>
            <Choice dark label={t('sevenHands')} value={options.express ? 1 : 0} onChange={express => session.setOptions({ ...options, express: express === 1 })}
              options={[{ value: 0, label: t('sevenHands') }, { value: 1, label: t('express') }]} />
            <div className="text-[15px] font-semibold">{t('claimTime')}</div>
            <Choice dark label={t('claimTime')} value={options.claimSeconds} onChange={claimSeconds => session.setOptions({ ...options, claimSeconds })}
              options={[...[5, 8, 15].map(n => ({ value: n as number | null, label: t('seconds', { n }) })), { value: null, label: t('noLimit') }]} />
            {players.length < MIN_PLAYERS && <p className="text-center text-[15px] text-soft">{t('needPlayers')}</p>}
            <button type="button" className="btn btn-main min-h-14 text-lg" disabled={players.length < MIN_PLAYERS} onClick={session.startGame}>{t('startGame')}</button>
          </>
        ) : <p role="status" className="py-2 text-center">{t('waitForHost', { name: nameOf(view, players.find(p => p.isHost)?.id ?? null) })}</p>}
      </Bottom>
    </Screen>
  );
}

function SeatButton({ label, path, onClick, disabled }: { label: string; path: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-11 shrink-0 place-items-center disabled:opacity-30">
      <Icon path={path} className="size-5" />
    </button>
  );
}
