import { useEffect, useState } from 'react';
import PlayCard from '../../components/PlayCard';
import SideNames from '../../components/SideNames';
import { playYourTurn } from '../../components/sounds';
import { Crown } from '../../components/Suit';
import { Bottom, Header, Screen } from '../../components/ui';
import type { CardId } from '../../games/cards';
import type { HokmView } from '../../games/hokm/engine';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';
import { playAdvice } from '../tricks/advice';
import { Panel, SuitWave, TrumpBadge, TrumpChoice, TrumpReveal } from '../tricks/parts';
import StatusLine, { PlayNow } from '../tricks/StatusLine';
import Ring from '../tricks/Ring';
import TrickHand from '../tricks/TrickHand';
import { usePull } from '../tricks/usePull';
import { useTrickMotion } from '../tricks/useTrickMotion';

const TO_WIN = 7;
const CUT_EVERY = 260;
const CUT_REST = 1_400;

export default function HokmTable({ view, game, act, host, onMenu, practice }: PlayProps<'hokm'> & {
  onMenu?: () => void;
  /** In a lesson: follows what the player picks. */
  practice?: (picked: CardId[]) => void;
}) {
  const { t, num, card } = useLanguage();
  const { hand, turn, trick, winner } = game;
  const { hakem, trump, stage } = hand;
  const [selected, setSelected] = useState<CardId[]>([]);
  const cutting = useCut(game);
  const name = (seat: string) => (seat === view.you ? t('you2') : nameOf(view, seat));

  const isTurn = turn.seat === view.you && winner === null && !view.paused;
  const isPlaying = isTurn && stage === 'play';
  const isThrowing = isTurn && stage === 'throw';
  const most = isThrowing ? game.toThrow : 1;
  const picked = selected.filter(id => game.cards.includes(id)).slice(-most);
  const canPlay = isPlaying && picked.length === 1 && game.legal.includes(picked[0]);
  const at = { turn: turn.id };
  // the rest of the cards comes once the trumps are known
  const root = useTrickMotion(`${hand.number} ${game.cards.length > 0}`, stage === 'play' ? turn.seat : null);

  useEffect(() => practice?.(picked));
  const callsMe = isTurn && cutting === null;
  useEffect(() => {
    if (callsMe) playYourTurn();
  }, [callsMe, turn.id]);

  const play = (id: CardId) => {
    act({ type: 'card', ...at, card: id });
    setSelected([]);
  };
  const pull = usePull(isPlaying ? play : null, practice !== undefined);
  const tap = (id: CardId) => setSelected(picked.includes(id) ? picked.filter(other => other !== id) : [...picked, id].slice(-most));

  const advice = (): string => {
    if (cutting !== null) return t('cutting');
    if (winner !== null) return t('takesTrick', { name: nameOf(view, winner) });
    if (!isTurn) return t(({ trump: 'naming', throw: 'throwing', pick: 'picking', play: 'playing' } as const)[stage], { name: nameOf(view, turn.seat) });
    if (stage === 'trump') return `${t('youAreHakem')} ${t('nameTrumps')}`;
    if (stage === 'throw') return t('throwCards', { n: game.toThrow });
    if (stage === 'pick') return t('pickCard');
    return playAdvice(t, trick, game.legal, trump);
  };

  const shown = cutting ?? trick;
  return (
    <Screen fixed ref={root}>
      {!practice && <div className="flex shrink-0 items-start gap-2">
        <div className="min-w-0 flex-1"><Header title={t('roundTitle', { n: hand.number })}>{cutting === null ? t('isHakem', { name: nameOf(view, hakem) }) : ''}</Header></div>
        {trump && cutting === null && <TrumpBadge suit={trump} />}
        {onMenu && <div className="shrink-0"><Header title="" onMenu={onMenu} /></div>}
      </div>}
      <div className="flex shrink-0 items-center gap-1.5">
        <Sides view={view} game={game} />
        {practice && trump && <TrumpBadge suit={trump} />}
      </div>
      <Ring you={view.you} seats={game.players.map(player => player.id)} trick={shown} winner={cutting === null ? winner : null}
        turn={cutting === null && winner === null ? turn.seat : null}
        players={game.players.map(({ id, cards }) => ({
          id, name: name(id), isDim: !view.players.find(player => player.id === id)?.online,
          note: view.players.find(player => player.id === id)?.online ? t('cardCount', { n: cards }) : t('offline'),
          badge: cutting === null && id === hakem ? <><Crown className="w-7" /><span className="sr-only">{t('hakem')}</span></> : null,
        }))}>
        {cutting !== null ? null
          : stage === 'trump' ? (isTurn ? <TrumpChoice onPick={suit => act({ type: 'trump', ...at, suit })} /> : <SuitWave />)
            : stage === 'pick' ? <Stock view={game} isTurn={isTurn} onPick={keep => act({ type: 'pick', ...at, keep })} /> : null}
      </Ring>
      <TrumpReveal hand={hand.number} suit={trump} />

      <div className={practice ? 'short:hidden' : 'shrink-0'}><StatusLine view={view} game={game} host={host}>{advice()}</StatusLine></div>
      {game.picked && <p className="shrink-0 text-sm text-soft">{t('pickedNote', { kept: card(game.picked.kept), thrown: card(game.picked.thrown) })}</p>}

      <Bottom>
        {game.cards.length > 0 && cutting === null ? (
          <TrickHand cards={game.cards} picked={picked} legal={isPlaying ? game.legal : null} fresh={game.picked ? [game.picked.kept] : []} onTap={tap} pull={pull} />
        ) : <p className="py-4 text-center text-soft">{cutting === null ? t('cardsLater') : '\u00a0'}</p>}
        {host && view.away ? <PlayNow session={host.session} /> : isThrowing ? (
          <button type="button" data-spot="button:throw" className="btn btn-main" disabled={picked.length !== most} onClick={() => {
            act({ type: 'throw', ...at, cards: picked });
            setSelected([]);
          }}>{t('throwButton')} ({num(picked.length)}/{num(most)})</button>
        ) : stage === 'play' && (
          <button type="button" data-spot="button:play" className="btn btn-main" disabled={!canPlay} onClick={() => play(picked[0])}>{t('playCard')}</button>
        )}
      </Bottom>
    </Screen>
  );
}

/** In the first hand, the cards that are turned up until an ace shows who is the hakem. Null when that is over. */
function useCut({ cut, hand }: HokmView) {
  const isOn = cut.length > 0 && hand.stage === 'trump';
  const [shown, setShown] = useState(isOn ? 1 : Infinity);
  const isMoving = isOn && shown <= cut.length;
  useEffect(() => {
    if (!isMoving) return;
    const timer = setTimeout(() => setShown(shown + 1), shown === cut.length ? CUT_REST : CUT_EVERY);
    return () => clearTimeout(timer);
  }, [isMoving, shown, cut.length]);
  if (!isMoving) return null;
  // only the newest card of everyone
  const upTo = cut.slice(0, shown);
  return upTo.filter((play, i) => !upTo.slice(i + 1).some(later => later.seat === play.seat));
}

/** Both teams, or each player, with their points and the tricks of this hand. */
function Sides({ view, game }: { view: PlayProps<'hokm'>['view']; game: HokmView }) {
  const { t, num } = useLanguage();
  return (
    <ul className="flex min-w-0 flex-1 gap-1.5">
      {game.sides.map(({ seats, points, tricks }) => (
        <li key={seats[0]} className={`min-w-0 flex-1 rounded-xl px-2.5 py-1 ${seats.includes(view.you) ? 'bg-line' : 'bg-deep'}`}>
          <div className="flex items-center gap-1.5">
            <SideNames className="flex-1 text-sm font-semibold" names={seats.toSorted((a, b) => Number(b === view.you) - Number(a === view.you)).map(seat => (seat === view.you ? t('you2') : nameOf(view, seat)))} />
            <b aria-label={t('pointsCount', { n: points })} className="font-title text-2xl leading-none font-normal">{num(points)}</b>
          </div>
          {game.sides.length === 3 ? <div className="text-[13px] text-soft">{t('tricksCount', { n: tricks })}</div> : (
            <div role="img" aria-label={t('tricksOf', { n: tricks })} className="mt-0.5 flex gap-1 pb-1">
              {Array.from({ length: TO_WIN }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full transition-colors duration-500 ${i < tricks ? 'bg-saffron' : 'bg-black/25'}`} />)}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Stock({ view: { offered, stock }, isTurn, onPick }: { view: HokmView; isTurn: boolean; onPick: (keep: boolean) => void }) {
  const { t, card } = useLanguage();
  const pile = <span data-spot="stock" aria-hidden="true" className="card-back block h-[70px] w-[50px] rounded-[9px]" />;
  if (!isTurn || offered === null) return <div className="flex flex-col items-center gap-2.5">{pile}<span dir="auto" className="text-sm font-semibold">{t('stockLeft', { n: stock })}</span></div>;
  return (
    <Panel>
      <div className="flex items-center gap-4">
        {pile}
        <span role="img" aria-label={card(offered)}><PlayCard key={offered} id={offered} className="lands w-16" /></span>
      </div>
      <div className="mt-2.5 flex gap-2">
        <button type="button" data-spot="button:no" className="btn btn-light flex-1" onClick={() => onPick(false)}>{t('throwButton')}</button>
        <button type="button" data-spot="button:keep" className="btn btn-main flex-1" onClick={() => onPick(true)}>{t('keep')}</button>
      </div>
    </Panel>
  );
}
