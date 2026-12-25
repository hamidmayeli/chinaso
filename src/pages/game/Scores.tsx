import { MeldCards } from '../../components/Card';
import { Bottom, Header, Screen } from '../../components/ui';
import { HANDS, schedule } from '../../game/hands';
import { handNeed } from '../../i18n/format';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from './types';

/** After each hand, and at the end of the game. */
export default function Scores({ view, game, act, host, onMenu }: PlayProps & { onMenu: () => void }) {
  const { t, num, list } = useLanguage();
  const isOver = game.phase === 'over';
  const result = game.results.at(-1);
  // the game may also have ended because everyone else left, in the middle of a hand
  const isFinished = result?.hand === game.hand.number;
  const nextNumber = isOver ? undefined : schedule(view.options.express)[game.results.length];
  const me = game.players.find(player => player.id === view.you);
  const ranking = [...game.players].sort((a, b) => Number(a.gone) - Number(b.gone) || a.total - b.total);
  const winnerNames = game.winners.map(seat => nameOf(view, seat));
  const winnerSets = isFinished && result.chinaso ? game.table.filter(set => set.owner === result.winner) : [];

  const ending = !isFinished ? null
    : result.winner === null ? t('nobodyWon')
      : t(result.chinaso ? 'chinasoText' : 'wentOut', { name: nameOf(view, result.winner) });
  const title = isOver ? (winnerNames.length > 1 ? t('winTogether', { names: list(winnerNames) }) : t('wins', { name: winnerNames[0] ?? '' }))
    : result?.chinaso ? t('chinaso') : null;

  return (
    <Screen>
      <Header title={t('handTitle', { n: game.hand.number })} onMenu={onMenu}>{t(isOver ? 'gameOver' : 'handOver')}</Header>
      {title ? (
        <div className="-mx-3 mt-1 bg-saffron px-4 py-5 text-center text-ink">
          <h2 className={`text-balance [overflow-wrap:anywhere] ${title.length > 14 ? 'text-5xl' : 'text-[66px]'}`}>{title}</h2>
          {isOver && isFinished && result.chinaso && <p className="font-title text-2xl">{t('chinaso')}</p>}
          {ending && <p className="mt-1 text-lg leading-snug font-semibold text-balance">{ending}</p>}
          {winnerSets.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {winnerSets.map(set => <span key={set.id} className="rounded-[9px] bg-deep p-1"><MeldCards meld={set.meld} width={28} /></span>)}
            </div>
          )}
        </div>
      ) : <p className="py-2 text-lg font-semibold">{ending}</p>}

      <table className="w-full border-separate border-spacing-y-1.5">
        <thead className="text-[15px] text-soft">
          <tr>
            <th scope="col" className="ps-3.5 text-start font-normal">{t('lowestWins')}</th>
            <th scope="col" className="w-20 text-end font-normal">{t('thisHand')}</th>
            <th scope="col" className="w-20 pe-3.5 text-end font-normal">{t('total')}</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map(player => {
            const lit = isOver ? game.winners.includes(player.id) : player.id === result?.winner;
            const points = isFinished ? result.points[player.id] : undefined;
            return (
              <tr key={player.id} className={`h-12 ${lit ? 'bg-white text-ink' : 'bg-deep'} ${player.gone ? 'opacity-60' : ''}`}>
                <th scope="row" className="max-w-0 truncate rounded-s-xl ps-3.5 text-start text-lg">
                  <bdi>{nameOf(view, player.id)}</bdi>
                  {!isOver && player.ready && <span className="ms-2 text-sm font-normal">{t('ready')}</span>}
                </th>
                <td className="text-end text-lg">{points === undefined ? '–' : num(points)}</td>
                <td className="rounded-e-xl pe-3.5 text-end text-xl font-bold">{num(player.total)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {game.results.length > 1 && (
        <details className="rounded-xl bg-deep px-3.5 py-1">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{t('allHands')}</summary>
          <div className="overflow-x-auto pb-2">
            <table className="w-full text-[15px]">
              <thead className="text-soft">
                <tr>
                  <td />
                  {game.results.map(({ hand }) => <th key={hand} scope="col" className="px-1.5 text-end font-normal">{num(hand)}</th>)}
                </tr>
              </thead>
              <tbody>
                {ranking.map(player => (
                  <tr key={player.id}>
                    <th scope="row" className="max-w-24 truncate pe-2 text-start"><bdi>{nameOf(view, player.id)}</bdi></th>
                    {game.results.map(({ hand, points }) => <td key={hand} className="px-1.5 py-0.5 text-end">{points[player.id] === undefined ? '–' : num(points[player.id])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <div className="flex-1" />
      <Bottom>
        {nextNumber !== undefined && (
          <p className="text-center text-soft">{t('nextHand', { n: nextNumber, need: handNeed(t, HANDS[nextNumber - 1]) })}</p>
        )}
        {isOver ? (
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
        )}
      </Bottom>
    </Screen>
  );
}
