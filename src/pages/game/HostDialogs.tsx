import { useState } from 'react';
import { Dialog } from '../../components/ui';
import { useSecondsLeft } from '../../components/useSecondsLeft';
import { useLanguage } from '../../i18n/useLanguage';
import type { HostSession, SeatRequest } from '../../multiplayer/hostSession';
import type { RoomView } from '../../multiplayer/protocol';
import { RemoveDialog } from './Menu';
import { isTeamGame, nameOf } from './types';

/** A phone that locks for a moment is no reason to interrupt the host. */
const SHOW_AT = 25;

/** The current player is offline: wait, skip, or remove them. */
export function AwayDialog({ view, session }: { view: RoomView; session: HostSession }) {
  const { t } = useLanguage();
  const away = view.away!;
  const seconds = useSecondsLeft(view.at, away.skipInMs);
  const [removing, setRemoving] = useState(false);
  const name = nameOf(view, away.seat);
  if (removing) return <RemoveDialog view={view} name={name} onRemove={() => session.removePlayer(away.seat)} onClose={() => setRemoving(false)} />;
  if (seconds === null || seconds > SHOW_AT) return null;
  return (
    <Dialog title={t('awayTitle', { name })} onClose={session.keepWaiting}>
      <p className="text-[17px]">{t(isTeamGame(view.kind) ? 'awayTextTeam' : 'awayText', { n: seconds })}</p>
      {!isTeamGame(view.kind) && away.missed > 0 && <p>{t('awayMissed', { n: away.missed })}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-light flex-1" onClick={session.keepWaiting}>{t('keepWaiting')}</button>
        <button type="button" className="btn btn-main flex-1" onClick={session.skipNow}>{t(isTeamGame(view.kind) ? 'playNow' : 'skipNow')}</button>
      </div>
      <button type="button" className="btn btn-danger min-h-11" onClick={() => setRemoving(true)}>{t('removePlayer', { name })}</button>
    </Dialog>
  );
}

/** A phone without a token asks for a seat. The host can see who is holding it. */
export function RequestDialog({ view, request, session }: { view: RoomView; request: SeatRequest; session: HostSession }) {
  const { t } = useLanguage();
  const name = nameOf(view, request.seat);
  return (
    <Dialog title={t('seatTitle', { name })} onClose={() => session.answerRequest(request.connId, false)}>
      <p>{t('seatText', { guest: request.name, name })}</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-light flex-1" onClick={() => session.answerRequest(request.connId, false)}>{t('refuse')}</button>
        <button type="button" className="btn btn-main flex-1" onClick={() => session.answerRequest(request.connId, true)}>{t('letIn')}</button>
      </div>
    </Dialog>
  );
}
