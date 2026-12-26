import { useState } from 'react';
import { HelpButton } from '../../components/ConnectionHelp';
import RoomCode from '../../components/RoomCode';
import { isSoundOn, setSound } from '../../components/sounds';
import { Choice, Dialog, LanguageChoice } from '../../components/ui';
import type { RoomView } from '../../multiplayer/protocol';
import { useLanguage } from '../../i18n/useLanguage';
import RulesText from '../RulesText';
import { isTeamGame, nameOf, type RoomProps } from './types';

export default function Menu({ view, roomId, host, onLeave, onClose, joinable }: RoomProps & { onClose: () => void; joinable: boolean }) {
  const { t } = useLanguage();
  const [sound, setSoundState] = useState(isSoundOn);
  const [page, setPage] = useState<'menu' | 'rules' | 'leave'>('menu');
  const [removing, setRemoving] = useState<string | null>(null);

  if (page === 'rules') {
    return (
      <Dialog title={t('howToPlay')} onClose={() => setPage('menu')}>
        <RulesText kind={view.kind} />
        <button type="button" className="btn btn-main sticky bottom-0" onClick={() => setPage('menu')}>{t('back')}</button>
      </Dialog>
    );
  }
  if (page === 'leave') {
    return (
      <Dialog title={t('leaveTitle')} onClose={() => setPage('menu')}>
        <p>{t(view.game && view.game.phase !== 'over' ? 'leaveText' : 'leaveLobbyText')}</p>
        <div className="flex gap-2">
          <button type="button" className="btn btn-light flex-1 text-pip!" onClick={onLeave}>{t('leave')}</button>
          <button type="button" className="btn btn-main flex-1" onClick={() => setPage('menu')}>{t('stay')}</button>
        </div>
      </Dialog>
    );
  }
  if (removing !== null && host) {
    return (
      <RemoveDialog view={view} name={nameOf(view, removing)} onClose={() => setRemoving(null)} onRemove={() => {
        host.session.removePlayer(removing);
        setRemoving(null);
      }} />
    );
  }
  const gone = new Set(view.game?.players.filter(player => player.gone).map(player => player.id));
  return (
    <Dialog title={t('menu')} onClose={onClose}>
      {view.game && (
        <>
          {!host?.isSolo && <RoomCode roomId={roomId} />}
          {host && !host.isSolo && <HelpButton className="min-h-11 self-center px-3 text-[15px] font-semibold underline underline-offset-4" />}
          {!joinable && <p role="alert" className="text-[15px]">{t('notJoinable')}</p>}
          <section aria-label={t('players')}>
            <ul className="flex flex-col divide-y divide-mist">
              {view.players.filter(player => !gone.has(player.id)).map(player => (
                <li key={player.id} className="flex min-h-11 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold"><bdi>{player.name}</bdi> {player.isBot && <span className="font-normal">{t('bot')}</span>} {!player.online && <span className="font-normal">{t('offline')}</span>}</span>
                  {host && !player.isHost && (
                    <button type="button" aria-label={t('removePlayer', { name: player.name })} className="min-h-11 px-2 text-sm font-bold text-pip" onClick={() => setRemoving(player.id)}>{t('remove')}</button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <LanguageChoice />
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">{t('sound')}</span>
        <div className="w-44">
          <Choice label={t('sound')} value={sound ? 1 : 0} options={[{ value: 1, label: t('on') }, { value: 0, label: t('off') }]} onChange={on => {
            setSound(on === 1);
            setSoundState(on === 1);
          }} />
        </div>
      </div>
      <button type="button" className="btn btn-light" onClick={() => setPage('rules')}>{t('howToPlay')}</button>
      <div className="flex gap-2">
        <button type="button" className="btn btn-danger flex-1" onClick={host ? onLeave : () => setPage('leave')}>{t(host ? 'hostLeave' : 'leave')}</button>
        <button type="button" className="btn btn-main flex-1" onClick={onClose}>{t('close')}</button>
      </div>
    </Dialog>
  );
}

export function RemoveDialog({ view, name, onRemove, onClose }: { view: RoomView; name: string; onRemove: () => void; onClose: () => void }) {
  const { t } = useLanguage();
  const isLast = view.game!.players.filter(player => !player.gone).length <= 2;
  return (
    <Dialog title={t('removePlayer', { name })} onClose={onClose}>
      <p>{t(!isTeamGame(view.kind) ? 'removeText' : isLast ? 'removeTextLast' : 'removeTextTeam')}</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-light flex-1 text-pip!" onClick={onRemove}>{t('remove')}</button>
        <button type="button" className="btn btn-main flex-1" onClick={onClose}>{t('cancel')}</button>
      </div>
    </Dialog>
  );
}
