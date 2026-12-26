import { useEffect, useState } from 'react';
import { Notice } from '../../components/notice';
import { useLanguage } from '../../i18n/useLanguage';
import type { TextKey } from '../../i18n/en';
import type { ActionRefusal } from '../../multiplayer/protocol';
import { AwayDialog, RequestDialog } from './HostDialogs';
import { useGameLook } from '../../components/useGameLook';
import { SCREENS } from '../screens';
import Lobby from './Lobby';
import Menu from './Menu';
import type { RoomProps } from './types';

/** Everything that happens in a room, on the host's phone and on the guests'. */
export default function Room({ notice, joinable = true, ...props }: RoomProps & { notice?: string | null; joinable?: boolean }) {
  const { view, host, refusal } = props;
  const [showMenu, setShowMenu] = useState(false);
  const onMenu = () => setShowMenu(true);
  const { game } = view;
  const { Table, Scores } = SCREENS[view.kind];
  useGameLook(view.kind);
  const request = host?.requests[0];
  return (
    <Notice value={notice ?? null}>
      {!game ? <Lobby {...props} onMenu={onMenu} />
        : game.phase === 'playing' ? <Table {...props} game={game} onMenu={onMenu} />
          : <Scores {...props} game={game} onMenu={onMenu} />}
      <RefusalNotice refusal={refusal} />
      {showMenu && <Menu {...props} joinable={joinable} onClose={() => setShowMenu(false)} />}
      {request && <RequestDialog key={request.connId} view={view} request={request} session={host.session} />}
      {host && !request && !showMenu && view.away && <AwayDialog key={game?.turn.id} view={view} session={host.session} />}
    </Notice>
  );
}

const texts: Partial<Record<ActionRefusal, TextKey>> = { waitForClaims: 'refusedWait', waitForUndo: 'refusedUndo', paused: 'refusedPaused', sameCard: 'keepCard', followSuit: 'refusedFollow', trumpFirst: 'refusedTrump', mustTake: 'refusedTake' };

function RefusalNotice({ refusal }: Pick<RoomProps, 'refusal'>) {
  const { t } = useLanguage();
  const [hidden, setHidden] = useState(refusal); // the one that has been shown
  useEffect(() => {
    if (!refusal) return;
    const id = setTimeout(() => setHidden(refusal), 3000);
    return () => clearTimeout(id);
  }, [refusal]);
  // a stale request is only a tap that came too late
  const refused = refusal && refusal !== hidden && refusal.reason !== 'stale' ? t(texts[refusal.reason] ?? 'refusedOther') : null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-10 mx-auto max-w-[440px] px-4">
      {refused && <p className="rounded-xl bg-ink px-4 py-2.5 text-center text-[15px] font-semibold text-white shadow-lg">{refused}</p>}
    </div>
  );
}
