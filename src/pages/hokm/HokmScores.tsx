import Celebration from '../../components/Celebration';
import { isRed } from '../../components/names';
import ReadyName from '../../components/ReadyName';
import { Crown, SuitIcon } from '../../components/Suit';
import { Bottom, Header, Screen } from '../../components/ui';
import { nextSeat } from '../../games/table';
import { useLanguage } from '../../i18n/useLanguage';
import ScoresButtons from '../game/ScoresButtons';
import { nameOf, type PlayProps } from '../game/types';

export default function HokmScores({ view, game, act, host, onMenu }: PlayProps<'hokm'> & { onMenu: () => void }) {
  const { t, num, list } = useLanguage();
  const isOver = game.phase === 'over';
  const result = game.results.at(-1);
  // the game may also have ended because everyone else left
  const isFinished = result?.hand === game.hand.number;
  const sideNames = (side: number) => list(game.sides[side].seats.map(seat => nameOf(view, seat)));
  const size = game.sides[0].seats.length;
  const isKot = isFinished && result.points > 1;
  const isWon = isOver && game.winners.length > 0;
  const title = isWon ? t('winsGame', { names: list(game.winners.map(seat => nameOf(view, seat))), one: size })
    : !isFinished ? t('nobodyLeft') : isKot ? t(result.points === 3 ? 'hakemKot' : 'kot') : t('winHand', { names: sideNames(result.side), one: size });
  const isThird = isFinished && result.tricks.some((n, i) => i !== result.side && n > result.tricks[result.side]);
  const isStaying = isFinished && game.sides[result.side].seats.includes(result.hakem);
  const next = isFinished && !isOver ? (isStaying ? result.hakem : nextSeat({ seats: game.players.map(player => player.id) }, result.hakem)) : null;

  return (
    <Screen>
      {(isKot || isWon) && <Celebration />}
      <Header title={t('roundTitle', { n: game.hand.number })} onMenu={onMenu}>{t(isOver ? 'gameOver' : 'roundOver')}</Header>
      <div className="-mx-3 mt-1 bg-saffron px-4 py-5 text-center text-ink short:py-3">
        <h2 className={`text-balance [overflow-wrap:anywhere] ${title.length > 30 ? 'text-4xl short:text-2xl' : title.length > 14 ? 'text-4xl' : 'text-[60px]'}`}>{title}</h2>
        {isFinished && (isKot || isWon) && <p className="mt-1 text-lg font-semibold text-balance">{isWon && isKot && `${t(result.points === 3 ? 'hakemKot' : 'kot')} `}{t('winHand', { names: sideNames(result.side), one: size })}</p>}
        {isThird && <p className="mt-1 font-semibold">{t('thirdWins')}</p>}
        {isFinished && (
          <p className="mt-2 flex items-center justify-center gap-2 font-semibold">
            <span className={`grid size-9 place-items-center rounded-lg bg-white ${isRed(result.trump) ? 'text-pip' : 'text-ink'}`}><SuitIcon suit={result.trump} /></span>
            {t('trumps', { suit: t(result.trump) })}
          </p>
        )}
      </div>

      <table className="w-full border-separate border-spacing-y-1.5">
        <thead className="text-[15px] text-soft">
          <tr>
            <th scope="col" className="ps-3.5 text-start font-normal">{t('firstTo', { n: game.target })}</th>
            <th scope="col" className="w-18 text-end font-normal">{t('tricksEach')}</th>
            <th scope="col" className="w-20 pe-3.5 text-end font-normal">{t('total')}</th>
          </tr>
        </thead>
        <tbody>
          {game.sides.map(({ seats, points }, side) => (
            <tr key={side} className={`h-14 ${isFinished && result.side === side ? 'bg-white text-ink' : 'bg-deep'}`}>
              <th scope="row" className="max-w-0 rounded-s-xl ps-3.5 text-start text-lg leading-tight">
                {seats.map(seat => <ReadyName key={seat} name={nameOf(view, seat)} isReady={!isOver && !!game.players.find(({ id }) => id === seat)?.ready} />)}
              </th>
              <td className="text-end text-lg">{isFinished ? num(result.tricks[side]) : '–'}</td>
              <td className="rounded-e-xl pe-3.5 text-end text-2xl font-bold">
                {isFinished && result.side === side && <span dir="ltr" className="me-1.5 inline-block text-sm">{t('gotPoints', { n: result.points })}</span>}{num(points)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {next && <p className="flex items-center justify-center gap-2 text-center"><Crown className="w-7" />{t(isStaying ? 'staysHakem' : 'newHakem', { name: nameOf(view, next) })}</p>}
      <div className="flex-1" />
      <Bottom><ScoresButtons view={view} game={game} act={act} host={host} /></Bottom>
    </Screen>
  );
}
