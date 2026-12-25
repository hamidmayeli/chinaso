import { useEffect, useState, useSyncExternalStore } from 'react';
import { ConnectionHelp } from '../components/ConnectionHelp';
import NameForm from '../components/NameForm';
import { Header, Message, Screen } from '../components/ui';
import { useWakeLock } from '../components/useWakeLock';
import type { TextKey } from '../i18n/en';
import { useLanguage } from '../i18n/useLanguage';
import { createGuestSession, savedName, type GuestStatus } from '../multiplayer/guestSession';
import { openGuest } from '../multiplayer/transport';
import { updateNow } from '../pwa';
import Room from './game/Room';

const problems = {
  service: 'netService',
  'not-found': 'netNotFound',
  taken: 'netService',
  unsupported: 'netUnsupported',
  lost: 'netLost',
  full: 'roomFull',
  started: 'roomStarted',
  removed: 'removedByHost',
  replaced: 'openElsewhere',
  declined: 'declined',
  version: 'wrongVersion',
  ended: 'roomEnded',
  left: 'youLeft',
} as const satisfies Partial<Record<GuestStatus, TextKey>>;
const isProblem = (status: GuestStatus): status is keyof typeof problems => status in problems;

/** To the home page without the code in its address. */
const goHome = () => window.location.assign(import.meta.env.BASE_URL);

export default function Join({ roomId }: { roomId: string }) {
  const { t } = useLanguage();
  // someone who comes back needn't give their name again
  const [name, setName] = useState(() => savedName(roomId));
  if (name !== null) return <GuestRoom roomId={roomId} name={name} />;
  return <NameForm title={t('chinaso').replace('!', '')} button={t('join')} onSubmit={setName} onBack={goHome} />;
}

function GuestRoom({ roomId, name }: { roomId: string; name: string }) {
  const { t } = useLanguage();
  const [session] = useState(() => createGuestSession({ roomId, name, open: openGuest }));
  const { status, view, seats, refusal } = useSyncExternalStore(session.subscribe, session.getSnapshot);
  useWakeLock(status === 'joined' || status === 'reconnecting');

  useEffect(() => {
    session.start();
    return () => session.close();
  }, [session]);

  const home = <button type="button" className="btn" onClick={goHome}>{t('toHome')}</button>;
  if (isProblem(status)) {
    const canRetry = ['service', 'taken', 'not-found', 'lost', 'declined', 'started', 'full'].includes(status);
    return (
      <Message alert text={t(problems[status])}>
        {canRetry && <button type="button" className="btn btn-main" onClick={session.retry}>{t('tryAgain')}</button>}
        {status === 'replaced' && <button type="button" className="btn btn-main" onClick={session.retry}>{t('playHere')}</button>}
        {status === 'version' && <button type="button" className="btn btn-main" onClick={() => void updateNow()}>{t('updateNow')}</button>}
        {home}
        {['service', 'taken', 'not-found', 'lost'].includes(status) && <ConnectionHelp />}
      </Message>
    );
  }
  if (status === 'choosing') {
    return (
      <Screen>
        <Header title={t('whoAreYou')}>{t('whoAreYouText')}</Header>
        <ul className="mt-4 flex flex-col gap-2">
          {seats.map(seat => (
            <li key={seat.id}><button type="button" className="btn btn-light w-full text-lg" onClick={() => session.askSeat(seat.id)}><bdi>{seat.name}</bdi></button></li>
          ))}
        </ul>
        {home}
      </Screen>
    );
  }
  if (status === 'asking') return <Message text={t('askingHost')}>{home}</Message>;
  if (!view) return <Message text={t(status === 'reconnecting' ? 'hostSilent' : 'connecting')}>{home}<ConnectionHelp whenSlow /></Message>;
  return (
    <Room view={view} roomId={roomId} act={session.act} refusal={refusal} onLeave={session.leave}
      notice={status === 'reconnecting' ? t('reconnecting') : null} />
  );
}
