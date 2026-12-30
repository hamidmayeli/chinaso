import { useState } from 'react';
import { HelpButton } from '../../components/ConnectionHelp';
import GamePicker from '../../components/GamePicker';
import { kindName, newBots } from '../../components/names';
import RoomCode from '../../components/RoomCode';
import { Bottom, Dialog, Header, Icon, Screen } from '../../components/ui';
import { decksFor } from '../../games/cards';
import { RULES } from '../../games/registry';
import { SCREENS } from '../screens';
import { useLanguage } from '../../i18n/useLanguage';
import { isTeamGame, nameOf, type RoomProps } from './types';

export default function Lobby({ view, roomId, host, onMenu }: RoomProps & { onMenu: () => void }) {
  const { t, list } = useLanguage();
  const [isChoosing, setIsChoosing] = useState(false);
  const { players, kind } = view;
  const { min, max } = RULES[kind].players;
  const { OptionsForm } = SCREENS[kind];
  const nameAt = (i: number) => players[i].name;
  const session = host?.session;
  return (
    <Screen>
      <Header title={kindName(t, kind)} onMenu={onMenu}>{host?.isSolo ? t('soloLobby') : t('scanToJoin', { site: window.location.host })}</Header>
      {!host?.isSolo && <RoomCode roomId={roomId} />}
      {host && !host.isSolo && <HelpButton className="min-h-11 self-center px-3 text-[15px] font-semibold underline underline-offset-4" />}
      <div className="flex-1" />
      <Bottom>
        {session && <button type="button" className="btn btn-quiet" onClick={() => setIsChoosing(true)}>{t('changeGame')}</button>}
        <div className="text-[15px] font-semibold">
          {kind === 'chinaso' ? t('lobbyCount', { n: players.length, decks: decksFor(players.length) }) : t('playerCount', { n: players.length })}
        </div>
        <ul className="flex flex-col gap-1.5">
          {players.map((player, i) => (
            <li key={player.id} className="flex min-h-11 items-center rounded-xl bg-felt ps-3">
              <div className="min-w-0 flex-1 truncate font-bold">
                <bdi>{player.name}</bdi>{' '}
                <span className="font-normal text-soft">
                  {[player.isHost && !host?.isSolo && t('host'), player.isBot && t('bot'), player.id === view.you && !player.isHost && t('you'), !player.online && t('offline')].filter(Boolean).join(', ')}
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
        {session && players.length < max && <button type="button" className="btn btn-quiet min-h-11" onClick={() => session.addBot(newBots(t, players.map(p => p.name), 1)[0])}>{t('addBot')}</button>}
        {!host?.isSolo && players.length === max && players.some(p => p.isBot) && <p className="text-[15px] text-soft">{t('botGivesWay')}</p>}
        {isTeamGame(kind) && players.length === 4 && (
          <div className="text-[15px]">
            <p className="font-semibold">{t('teams', { a: list([nameAt(0), nameAt(2)]), b: list([nameAt(1), nameAt(3)]) })}</p>
            {session && <p className="text-soft">{t('teamsHow')}</p>}
          </div>
        )}
        {session ? (
          <>
            <OptionsForm options={view.options as never} onChange={options => session.setOptions({ [kind]: options })} />
            {players.length < min && <p className="text-center text-[15px] text-soft">{t('needPlayers')}</p>}
            {players.length > max && <p role="alert" className="text-center text-[15px]">{t('tooMany', { game: kindName(t, kind), max })}</p>}
            <button type="button" className="btn btn-main min-h-14 text-lg" disabled={players.length < min || players.length > max} onClick={session.startGame}>{t('startGame')}</button>
          </>
        ) : <p role="status" className="py-2 text-center">{t('waitForHost', { name: nameOf(view, players.find(p => p.isHost)?.id ?? null) })}</p>}
      </Bottom>
      {isChoosing && session && (
        <Dialog title={t('whichGame')} onClose={() => setIsChoosing(false)}>
          <GamePicker value={kind} onChange={next => {
            session.setKind(next);
            setIsChoosing(false);
          }} />
          <button type="button" className="btn btn-light" onClick={() => setIsChoosing(false)}>{t('cancel')}</button>
        </Dialog>
      )}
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
