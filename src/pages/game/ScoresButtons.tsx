import { useLanguage } from '../../i18n/useLanguage';
import type { RoomProps } from './types';

/** On to the next hand, or to a new game. */
export default function ScoresButtons({ view, game, act, host }: Pick<RoomProps, 'view' | 'act' | 'host'> & { game: NonNullable<RoomProps['view']['game']> }) {
  const { t } = useLanguage();
  const isOver = game.phase === 'over';
  const me = game.players.find(player => player.id === view.you);
  return isOver ? (
    host ? <button type="button" className="btn btn-main min-h-14 text-lg" onClick={host.session.newGame}>{t('newGame')}</button>
      : <p className="py-2 text-center">{t('waitNewGame')}</p>
  ) : view.paused ? (
    <>
      <p role="status" className="text-center font-semibold">{t('paused')}</p>
      {host && <button type="button" className="btn btn-main" onClick={host.session.continueGame}>{t('goOn')}</button>}
    </>
  ) : !me?.ready ? (
    <button type="button" className="btn btn-main min-h-14 text-lg" onClick={() => act({ type: 'ready', hand: game.hand.number })}>{t('imReady')}</button>
  ) : (
    <>
      <p role="status" className="py-1 text-center">{t('waitingReady')}</p>
      {host && <button type="button" className="btn btn-quiet" onClick={host.session.nextHand}>{t('startAnyway')}</button>}
    </>
  );
}
