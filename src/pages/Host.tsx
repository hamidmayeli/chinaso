import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import GamePicker from '../components/GamePicker';
import { newBots } from '../components/names';
import NameForm from '../components/NameForm';
import { Dialog, Message } from '../components/ui';
import { useGameLook } from '../components/useGameLook';
import { useWakeLock } from '../components/useWakeLock';
import type { GameKind } from '../games/registry';
import { useLanguage } from '../i18n/useLanguage';
import { createHostSession, type HostSession } from '../multiplayer/hostSession';
import { loadGame } from '../multiplayer/savedGame';
import { openHost } from '../multiplayer/transport';
import Room from './game/Room';

const BOTS = 3;

/** Opens a room or a game with bots, or carries on with the saved one, also after a reload. */
export default function Host() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [session, setSession] = useState<HostSession | null>(() => {
    const saved = loadGame();
    return saved && createHostSession({ open: openHost, saved });
  });

  const withBots = useSearchParams()[0].has('bots');
  const [kind, setKind] = useState<GameKind>('chinaso');
  useGameLook(session ? null : kind);

  // Not at once: React mounts twice in development, and the service would see two phones ask for the same code
  useEffect(() => {
    if (!session) return;
    const id = setTimeout(session.open);
    return () => {
      clearTimeout(id);
      session.close();
    };
  }, [session]);

  const isLeaving = useRef(false);
  // Goes back over this page's history entries, or the Back button on the home page would open the room again
  const goHome = useCallback(() => {
    if (isLeaving.current) return; // a double tap would go back too far
    isLeaving.current = true;
    const { guard, usr } = (window.history.state ?? {}) as { guard?: boolean; usr?: { fromHome?: boolean } | null };
    const toHome = () => void navigate('/', { replace: true });
    if (usr?.fromHome) window.history.go(guard ? -2 : -1);
    else if (guard) {
      window.addEventListener('popstate', toHome, { once: true });
      window.history.back();
    } else toHome();
  }, [navigate]);
  if (session) return <HostRoom session={session} isLeaving={isLeaving} onHome={goHome} />;
  return (
    <NameForm title={t(withBots ? 'playBots' : 'openRoom')} button={t(withBots ? 'goOnSolo' : 'openRoom')} onBack={goHome}
      onSubmit={hostName => setSession(createHostSession({ open: openHost, hostName, kind, solo: withBots ? newBots(t, [hostName], BOTS) : undefined }))}>
      <GamePicker value={kind} onChange={setKind} />
    </NameForm>
  );
}

function HostRoom({ session, isLeaving, onHome }: { session: HostSession; isLeaving: RefObject<boolean>; onHome: () => void }) {
  const { t } = useLanguage();
  const { status, roomId, isSolo, view, requests, saved, joinable, refusal } = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const [leaving, setLeaving] = useState(false);
  const isOpen = status === 'open';
  useWakeLock(isOpen);

  // Reloading or going back would interrupt the game for everyone
  useEffect(() => {
    if (!isOpen) return;
    const interrupts = !isSolo || !saved;
    const askBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    if (interrupts) window.addEventListener('beforeunload', askBeforeUnload);
    // Going back can't be stopped, so it first only leads from an extra history entry to the same page
    const guard = () => {
      const state = window.history.state as { guard?: boolean } | null;
      if (!state?.guard) window.history.pushState({ ...state, guard: true }, ''); // it is still there after a reload
    };
    const askBeforeBack = () => {
      if (isLeaving.current) return;
      guard();
      setLeaving(true);
    };
    guard();
    window.addEventListener('popstate', askBeforeBack);
    return () => {
      window.removeEventListener('beforeunload', askBeforeUnload);
      window.removeEventListener('popstate', askBeforeBack);
    };
  }, [isOpen, isLeaving, isSolo, saved]);

  if (status === 'replaced') {
    return (
      <Message alert text={t('openElsewhere')}>
        <button type="button" className="btn btn-main" onClick={() => window.location.reload()}>{t('playHere')}</button>
        <button type="button" className="btn" onClick={onHome}>{t('toHome')}</button>
      </Message>
    );
  }
  if (status === 'opening') {
    return (
      <Message text={t(view.game || view.players.length > 1 ? 'reopening' : 'opening')}>
        <button type="button" className="btn" onClick={onHome}>{t('back')}</button>
      </Message>
    );
  }
  if (!isOpen) {
    return (
      <Message alert text={t(status === 'unsupported' ? 'netUnsupported' : status === 'taken' ? 'netTaken' : 'netService')}>
        <button type="button" className="btn btn-main" onClick={session.open}>{t('tryAgain')}</button>
        {status === 'taken' && <button type="button" className="btn btn-quiet" onClick={session.useNewCode}>{t('newCode')}</button>}
        <button type="button" className="btn" onClick={onHome}>{t('toHome')}</button>
      </Message>
    );
  }
  return (
    <>
      <Room view={view} roomId={roomId} act={session.act} refusal={refusal} host={{ session, requests, isSolo }} joinable={joinable}
        notice={saved ? null : t('notSaved')} onLeave={() => setLeaving(true)} />
      {leaving && (
        <Dialog title={t('hostLeaveTitle')} onClose={() => setLeaving(false)}>
          <p>{t(!isSolo ? 'hostLeaveText' : saved ? 'soloLeaveText' : 'soloUnsaved')}</p>
          <button type="button" className="btn btn-main" onClick={() => setLeaving(false)}>{t('stay')}</button>
          {saved && <button type="button" className="btn btn-light" onClick={onHome}>{t('hostPause')}</button>}
          <button type="button" className="btn btn-danger" onClick={() => {
            session.end();
            onHome();
          }}>{t(isSolo ? 'soloEnd' : 'hostEnd')}</button>
        </Dialog>
      )}
    </>
  );
}
