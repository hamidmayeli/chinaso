import { Fragment } from 'react';
import ReadyName from '../../components/ReadyName';
import { CardFace, MeldCards } from '../../components/Card';
import { Bottom, Header, Screen } from '../../components/ui';
import { useMeldName } from '../../components/useMeldName';
import { HANDS, schedule } from '../../games/chinaso/hands';
import { sortCards } from '../../games/chinaso/layout';
import type { Leftover } from '../../games/chinaso/leftover';
import { readAs } from '../../games/chinaso/sets';
import { handNeed } from '../../i18n/format';
import { useLanguage } from '../../i18n/useLanguage';
import ScoresButtons from '../game/ScoresButtons';
import { nameOf, type PlayProps } from '../game/types';

const WIDTH = 28;
const ROOM = 298; // within a row, on a screen of 360 px

/** What a player still held: the sets, which are free, and then the cards that count. */
function LeftCards({ name, cards: { sets, loose } }: { name: string; cards: Leftover }) {
  const { t, card } = useLanguage();
  const meldName = useMeldName();
  return (
    <ul aria-label={t('cardsOf', { name })} className="flex flex-wrap items-center gap-1">
      {sets.map(set => {
        const meld = readAs(set, 'high');
        return meld && (
          <li key={set[0]} className="rounded-[7px] border-2 border-saffron p-0.5">
            <span className="sr-only">{t('freeSet', { cards: meldName(meld) })}</span><MeldCards meld={meld} width={WIDTH} room={ROOM} />
          </li>
        );
      })}
      {sortCards(loose, 'rank').map(id => (
        <li key={id} style={{ width: WIDTH }}><span className="sr-only">{card(id)}</span><CardFace id={id} className="w-full" /></li>
      ))}
    </ul>
  );
}

/** After each hand, and at the end of the game. */
export default function ChinasoScores({ view, game, act, host, onMenu }: PlayProps & { onMenu: () => void }) {
  const { t, num, list } = useLanguage();
  const isOver = game.phase === 'over';
  const result = game.results.at(-1);
  // the game may also have ended because everyone else left, in the middle of a hand
  const isFinished = result?.hand === game.hand.number;
  const nextNumber = isOver ? undefined : schedule(view.options.express)[game.results.length];
  const ranking = [...game.players].sort((a, b) => Number(a.gone) - Number(b.gone) || a.total - b.total);
  const shown = isFinished ? game.shown ?? null : null; // an older host doesn't send it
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

      <table className="w-full border-separate border-spacing-0">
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
            const color = `${lit ? 'bg-white text-ink' : 'bg-deep'} ${player.gone ? 'opacity-60' : ''}`;
            const cards = shown?.[player.id];
            const name = nameOf(view, player.id);
            return (
              <Fragment key={player.id}>
                <tr aria-hidden="true" className="h-1.5"><td colSpan={3} /></tr>
                <tr className={`h-12 ${color}`}>
                  <th scope="row" className={`max-w-0 ps-3.5 text-start text-lg ${cards ? 'rounded-ss-xl' : 'rounded-s-xl'}`}>
                    <ReadyName name={name} isReady={!isOver && player.ready} />
                  </th>
                  <td className="text-end text-lg">{points === undefined ? '–' : num(points)}</td>
                  <td className={`pe-3.5 text-end text-xl font-bold ${cards ? 'rounded-se-xl' : 'rounded-e-xl'}`}>{num(player.total)}</td>
                </tr>
                {cards && (
                  <tr className={color}>
                    <td colSpan={3} className="rounded-b-xl px-3.5 pb-2.5">
                      {player.id === result?.winner ? t('noCardsLeft') : <LeftCards name={name} cards={cards} />}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {shown && Object.values(shown).some(({ sets }) => sets.length > 0) && <p className="text-center text-sm text-soft">{t('framesAreFree')}</p>}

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
                    <th scope="row" className="max-w-24 pe-2"><span dir="auto" className="names block">{nameOf(view, player.id)}</span></th>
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
        <ScoresButtons view={view} game={game} act={act} host={host} />
      </Bottom>
    </Screen>
  );
}
