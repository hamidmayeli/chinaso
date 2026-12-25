import Celebration from '../../components/Celebration';
import { isRed } from '../../components/names';
import ReadyName from '../../components/ReadyName';
import { Crown, SuitIcon } from '../../components/Suit';
import { Bottom, Header, Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/useLanguage';
import ScoresButtons from '../game/ScoresButtons';
import { nameOf, type PlayProps } from '../game/types';

const titles = {
  made: 'outMade', allTricks: 'outAll', failed: 'outFailed', failedDouble: 'outFailed', shelem: 'outShelem', shelemFailed: 'outShelemFailed',
} as const;

export default function ShelemScores({ view, game, act, host, onMenu }: PlayProps<'shelem'> & { onMenu: () => void }) {
  const { t, num, list } = useLanguage();
  const isOver = game.phase === 'over';
  const last = game.results.at(-1);
  // the game may also have ended because everyone else left
  const result = last?.hand === game.hand.number ? last : null;
  const isWon = isOver && game.winners.length > 0;
  const outcome = result && t(titles[result.outcome], { names: nameOf(view, result.bidder) });
  const title = isWon ? t('winsGame', { names: list(game.winners.map(seat => nameOf(view, seat))), one: game.winners.length }) : outcome ?? t('nobodyLeft');
  return (
    <Screen>
      {(isWon || result?.outcome === 'shelem' || result?.outcome === 'allTricks') && <Celebration />}
      <Header title={t('roundTitle', { n: game.hand.number })} onMenu={onMenu}>{t(isOver ? 'gameOver' : 'roundOver')}</Header>
      <div className="-mx-3 mt-1 bg-saffron px-4 py-5 text-center text-ink short:py-3">
        <h2 className={`text-balance [overflow-wrap:anywhere] ${title.length > 30 ? 'text-4xl short:text-2xl' : title.length > 14 ? 'text-4xl' : 'text-[60px]'}`}>{title}</h2>
        {isWon && outcome && <p className="mt-1 text-lg font-semibold text-balance">{outcome}</p>}
        {result?.outcome === 'failedDouble' && <p className="mt-1 font-semibold text-balance">{t('outDouble')}</p>}
        {result && (
          <p className="mt-2 flex items-center justify-center gap-2 font-semibold">
            <span className={`grid size-9 place-items-center rounded-lg bg-white ${isRed(result.trump) ? 'text-pip' : 'text-ink'}`}><SuitIcon suit={result.trump} /><span className="sr-only">{t('trumps', { suit: t(result.trump) })}</span></span>
            {t('bidWas', { bid: result.bid === 'shelem' ? t('shelemWord') : result.bid })}
          </p>
        )}
      </div>
      <table className="w-full border-separate border-spacing-y-1.5">
        <thead className="text-[15px] text-soft">
          <tr>
            <th scope="col" className="ps-3.5 text-start font-normal">{t('firstTo', { n: game.target })}</th>
            <th scope="col" className="w-16 text-end font-normal">{t('takenColumn')}</th>
            <th scope="col" className="w-32 pe-3.5 text-end font-normal">{t('total')}</th>
          </tr>
        </thead>
        <tbody>
          {game.sides.map(({ seats, points }, side) => {
            const got = result?.points[side] ?? 0;
            return (
              <tr key={side} className={`h-14 ${game.winners.some(seat => seats.includes(seat)) || (!isOver && result && got > 0 && side === result.side) ? 'bg-white text-ink' : 'bg-deep'}`}>
                <th scope="row" className="max-w-0 rounded-s-xl ps-3.5 text-start text-lg leading-tight">
                  <span className="flex items-center gap-1.5"><span className="min-w-0">{seats.map(seat => <ReadyName key={seat} name={nameOf(view, seat)} isReady={!isOver && !!game.players.find(({ id }) => id === seat)?.ready} />)}</span>{result?.side === side && <Crown className="w-5 shrink-0" />}</span>
                </th>
                <td className="text-end text-lg">{result ? num(result.taken[side]) : '–'}</td>
                <td className="rounded-e-xl pe-3.5 text-end">
                  <span dir="ltr" className="inline-flex items-baseline gap-1.5">
                    {result && <span className="text-sm">{got > 0 ? t('gotPoints', { n: got }) : num(got)}</span>}<b className="text-2xl">{num(points)}</b>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex-1" />
      <Bottom><ScoresButtons view={view} game={game} act={act} host={host} /></Bottom>
    </Screen>
  );
}
