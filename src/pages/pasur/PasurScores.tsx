import type { ReactNode } from 'react';
import Celebration from '../../components/Celebration';
import PlayCard from '../../components/PlayCard';
import ReadyName from '../../components/ReadyName';
import { SuitIcon } from '../../components/Suit';
import { Bottom, Header, Screen } from '../../components/ui';
import { cardNamed } from '../../games/cards';
import type { Count } from '../../games/pasur/engine';
import { useLanguage } from '../../i18n/useLanguage';
import ScoresButtons from '../game/ScoresButtons';
import { nameOf, type PlayProps } from '../game/types';

const small = (name: string) => <span className="inline-block w-7 short:w-5"><PlayCard id={cardNamed(name)} className="w-full" /></span>;
const pictures: Record<Exclude<keyof Count, 'clubs' | 'total'>, ReactNode> = {
  clubPoints: <SuitIcon suit="clubs" className="size-6" />, tenOfDiamonds: small('10D'), twoOfClubs: small('2C'), aces: small('AS'), jacks: small('JH'),
  surs: <SuitIcon suit="joker" className="size-6 text-saffron" />,
};
const rows = Object.keys(pictures) as (keyof typeof pictures)[];

export default function PasurScores({ view, game, act, host, onMenu }: PlayProps<'pasur'> & { onMenu: () => void }) {
  const { t, num, list } = useLanguage();
  const isOver = game.phase === 'over';
  const last = game.results.at(-1);
  // the game may also have ended because everyone else left
  const counts = last?.hand === game.hand.number ? last.counts : null;
  const isWon = isOver && game.winners.length > 0;
  const best = counts ? Math.max(...counts.map(count => count.total)) : 0;
  const leaders = counts ? game.sides.filter((_, side) => counts[side].total === best) : [];
  const names = (seats: string[]) => list(seats.map(seat => nameOf(view, seat)));
  const title = isWon ? t('winsGame', { names: names(game.winners), one: game.winners.length })
    : !counts ? t('nobodyLeft') : leaders.length > 1 ? t('evenHand') : t('winHand', { names: names(leaders[0].seats), one: leaders[0].seats.length });
  const mostClubs = counts ? Math.max(...counts.map(count => count.clubs)) : 0;
  const isThird = counts?.some(count => count.clubPoints > 0 && count.clubs < mostClubs);
  const cell = 'px-1 text-center';
  return (
    <Screen>
      {isWon && <Celebration />}
      <Header title={t('roundTitle', { n: game.hand.number })} onMenu={onMenu}>{t(isOver ? 'gameOver' : 'roundOver')}</Header>
      <div className="-mx-3 mt-1 bg-saffron px-4 py-4 text-center text-ink short:py-1.5">
        <h2 className={`text-4xl text-balance [overflow-wrap:anywhere] ${title.length > 30 ? 'short:text-lg' : 'short:text-2xl'}`}>{title}</h2>
        {!isOver && counts && <p className="font-semibold short:hidden">{t('firstTo', { n: game.target })}</p>}
      </div>
      <table className="w-full table-fixed border-separate border-spacing-y-1 text-lg">
        <thead>
          <tr>
            <th scope="col" className="w-[28%]"><span className="sr-only">{t('forWhat')}</span></th>
            {game.sides.map(({ seats }) => (
              <th key={seats[0]} scope="col" className={`${cell} align-bottom text-[15px] leading-tight`}>
                {seats.map(seat => <ReadyName key={seat} name={nameOf(view, seat)} isReady={!isOver && !!game.players.find(({ id }) => id === seat)?.ready} className="justify-center" />)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {counts && rows.map(row => (
            <tr key={row} className="h-11 bg-deep short:h-7.5">
              <th scope="row" className="rounded-s-xl ps-2 text-start text-[13px] leading-tight font-semibold"><span className="flex items-center gap-1.5"><span className="grid w-7 shrink-0 place-items-center">{pictures[row]}</span>{t(row)}</span></th>
              {counts.map((count, side) => (
                <td key={side} className={`${cell} last:rounded-e-xl ${count[row] > 0 ? 'font-bold' : 'text-soft'}`}>
                  {num(count[row])}{row === 'clubPoints' && <span className="block text-[12px] leading-none short:ms-1.5 short:inline-block font-normal text-soft">{t('cardCount', { n: count.clubs })}</span>}
                </td>
              ))}
            </tr>
          ))}
          {counts && (
            <tr className="h-10 short:h-8">
              <th scope="row" className="ps-2 text-start text-[15px]">{t('thisRound')}</th>
              {counts.map((count, side) => <td key={side} className={`${cell} font-bold`}>{t('gotPoints', { n: count.total })}</td>)}
            </tr>
          )}
          <tr className="h-12 bg-white short:h-9 text-ink">
            <th scope="row" className="rounded-s-xl ps-2 text-start text-[15px]">{t('total')}</th>
            {game.sides.map(({ seats, points }) => <td key={seats[0]} className={`${cell} text-2xl font-bold last:rounded-e-xl ${game.winners.includes(seats[0]) ? 'bg-saffron' : ''}`}>{num(points)}</td>)}
          </tr>
        </tbody>
      </table>
      {isThird && <p className="text-center text-sm font-semibold text-balance">{t('thirdClubs')}</p>}
      <div className="flex-1" />
      <Bottom><ScoresButtons view={view} game={game} act={act} host={host} /></Bottom>
    </Screen>
  );
}
