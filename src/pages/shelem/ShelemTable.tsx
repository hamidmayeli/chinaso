import { useEffect, useState } from 'react';
import SideNames from '../../components/SideNames';
import { playYourTurn } from '../../components/sounds';
import { Crown } from '../../components/Suit';
import { Bottom, Dialog, Header, Icon, Screen } from '../../components/ui';
import type { CardId, Suit } from '../../games/cards';
import { ownerOf, type Bid, type Place, type ShelemView } from '../../games/shelem/engine';
import { suitOf } from '../../games/tricks';
import type { Translate } from '../../i18n/format';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';
import Duel from './Duel';
import { playAdvice } from '../tricks/advice';
import { Panel, Reveal, SuitWave, TrumpBadge, TrumpChoice, TrumpReveal } from '../tricks/parts';
import Ring from '../tricks/Ring';
import StatusLine, { PlayNow } from '../tricks/StatusLine';
import TrickHand from '../tricks/TrickHand';
import { usePull } from '../tricks/usePull';
import { useTrickMotion } from '../tricks/useTrickMotion';

const STEP = 5;
const bidText = (t: Translate, num: (n: number) => string, bid: Bid) => (bid === 'shelem' ? t('shelemWord') : num(bid));

export default function ShelemTable({ view, game, act, host, onMenu, practice }: PlayProps<'shelem'> & {
  onMenu?: () => void;
  /** In a lesson: follows what the player picks. */
  practice?: (picked: CardId[]) => void;
}) {
  const { t, num } = useLanguage();
  const { you } = view;
  const { hand, turn, trick, winner, players, places } = game;
  const { stage, bidder, bid, trump } = hand;
  const [selected, setSelected] = useState<CardId[]>([]);
  const [suit, setSuit] = useState<{ hand: number; suit: Suit } | null>(null);
  const [wanted, setWanted] = useState({ deal: '', bid: 0 });
  const [asking, setAsking] = useState(false);
  const [startedAt] = useState(bid === 'shelem' ? hand.number : 0); // no show for a shelem from before this page was open

  const placeName = (place: Place) => {
    const owner = ownerOf(place);
    if (place === owner) return owner === you ? t('you2') : nameOf(view, owner);
    return owner === you ? t('yourGround') : t('groundOf', { name: nameOf(view, owner) });
  };
  const isTurn = turn.seat === you && winner === null && !view.paused;
  const isBidding = isTurn && stage === 'bid';
  const isBurying = isTurn && stage === 'bury';
  const isPlaying = isTurn && stage === 'play';

  const tops = game.grounds.find(ground => ground.seat === you)?.piles.map(pile => pile.top) ?? [];
  const most = isBurying ? game.toBury : 1;
  const picked = selected.filter(id => game.cards.includes(id) || tops.includes(id)).slice(-most);
  const named = suit?.hand === hand.number ? suit.suit : null;
  const canPlay = isPlaying && picked.length === 1 && game.legal.includes(picked[0]);
  const at = { turn: turn.id };
  const deal = `${hand.number} ${game.redeals}`;
  // the cards from the middle are only for the bidder
  const root = useTrickMotion(deal, stage === 'play' ? turn.place : null, stage !== 'bury');

  useEffect(() => practice?.(picked));
  useEffect(() => {
    if (isTurn) playYourTurn();
  }, [isTurn, turn.id]);

  const play = (id: CardId) => {
    act({ type: 'card', ...at, card: id });
    setSelected([]);
  };
  const pull = usePull(isPlaying ? play : null, practice !== undefined);
  const tap = (id: CardId) => setSelected(picked.includes(id) ? picked.filter(other => other !== id) : [...picked, id].slice(-most));
  const amount = game.lowest === null ? 0 : Math.max(game.lowest, Math.min(wanted.deal === deal ? wanted.bid : 0, game.highest));

  const advice = (): string => {
    if (winner !== null) return t('takesTrick', { name: nameOf(view, ownerOf(winner)) });
    if (stage === 'bid') return isBidding ? t(game.lowest === null ? 'onlyShelem' : 'yourBid') : t('isBidding', { name: nameOf(view, turn.seat) });
    if (stage === 'bury') return isBurying ? t('buryCards', { n: game.toBury }) : t('burying', { name: nameOf(view, turn.seat) });
    if (!isTurn) return t('playing', { name: nameOf(view, turn.seat) });
    if (game.grounds.length > 0 && trick.length === 0 && game.legal.length < game.cards.length) return t('leadTrump');
    if (turn.place === you) return playAdvice(t, trick, game.legal, trump);
    const led = suitOf(trick[0].card);
    return t(game.legal.some(id => suitOf(id) === led) ? 'groundFollow' : 'groundAny', { suit: t(led) });
  };

  const isDim = (seat: string) => !view.players.find(player => player.id === seat)?.online || (stage === 'bid' && players.find(player => player.id === seat)?.bid === 'pass');
  const noteOf = (seat: string) => {
    const said = stage === 'bid' ? players.find(player => player.id === seat)?.bid ?? null : null;
    if (said !== null) return <b key={String(said)} className="bid-pop inline-block text-[15px]">{said === 'pass' ? t('hasPassed') : bidText(t, num, said)}</b>;
    return view.players.find(player => player.id === seat)?.online ? t('cardCount', { n: places.find(place => place.id === seat)!.cards }) : t('offline');
  };
  const center = stage === 'bid' ? (isBidding && game.lowest !== null ? <Amount value={amount} min={game.lowest} max={game.highest} onChange={next => setWanted({ deal, bid: next })} /> : <Middle count={game.toBury} />)
    : stage === 'bury' ? (isBurying ? <TrumpChoice value={named} onPick={next => setSuit({ hand: hand.number, suit: next })} /> : <SuitWave />) : null;

  return (
    <Screen fixed ref={root}>
      {!practice && (
        <div className="flex shrink-0 items-start gap-2">
          <div className="min-w-0 flex-1"><Header title={t('roundTitle', { n: hand.number })}>{bid === null ? t('bidding') : t('hasBid', { name: nameOf(view, bidder), bid: bidText(t, num, bid) })}</Header></div>
          {trump && <TrumpBadge suit={trump} />}
          {onMenu && <div className="shrink-0"><Header title="" onMenu={onMenu} /></div>}
        </div>
      )}
      <div className={`flex shrink-0 items-center gap-1.5 ${practice && stage !== 'play' ? 'short:hidden' : ''}`}>
        <Sides view={view} game={game} />
        {practice && trump && <TrumpBadge suit={trump} />}
      </div>
      {game.grounds.length > 0 ? (
        <Duel you={you} game={game} turn={winner === null ? turn.place : null} picked={picked} legal={isPlaying ? game.legal : null} onTap={tap} pull={pull}
          nameOf={placeName} note={noteOf} isDim={isDim}>{center}</Duel>
      ) : (
        <Ring you={you} seats={places.map(place => place.id)} trick={trick} winner={winner} turn={winner === null ? turn.place : null}
          players={players.map(({ id, bid: said }) => ({
            id, name: placeName(id), isDim: isDim(id), keepNote: stage === 'bid' && said !== null, note: noteOf(id),
            badge: stage !== 'bid' && id === bidder ? <Crown className="w-7" /> : null,
          }))}>{center}</Ring>
      )}
      <TrumpReveal hand={hand.number} suit={trump} />
      {bid === 'shelem' && stage === 'bury' && startedAt !== hand.number && <Reveal><span className="font-title text-[96px] text-saffron [text-shadow:0_4px_18px_rgb(0_0_0/0.6)]">{t('outShelem')}</span></Reveal>}

      <div className={practice ? 'short:hidden' : 'shrink-0'}>
        <StatusLine view={view} game={game} host={host}>
          {game.redeals > 0 && stage === 'bid' && players.every(player => player.bid === null) && `${t('allPassed')} `}{advice()}
        </StatusLine>
      </div>

      <Bottom>
        <TrickHand cards={game.cards} picked={picked} legal={isPlaying ? game.legal : null} fresh={game.middle} onTap={tap} pull={pull} />
        {isBidding && (
          <div className="flex gap-2">
            <button type="button" data-spot="button:pass" className="btn btn-quiet flex-1" onClick={() => act({ type: 'bid', ...at, bid: 'pass' })}>{t('pass')}</button>
            {game.lowest !== null && <button type="button" data-spot="button:bid" className="btn btn-main flex-[1.6]" onClick={() => act({ type: 'bid', ...at, bid: amount })}>{t('bidNow', { n: amount })}</button>}
            <button type="button" data-spot="button:shelem" aria-haspopup="dialog" className="btn btn-quiet flex-1" onClick={() => setAsking(true)}>{t('shelemWord')}</button>
          </div>
        )}
        {isBurying && (
          <button type="button" data-spot="button:bury" className="btn btn-main" disabled={picked.length !== most || !named} onClick={() => {
            act({ type: 'bury', ...at, suit: named!, cards: picked });
            setSelected([]);
          }}>{t('buryButton')} ({num(picked.length)}/{num(most)})</button>
        )}
        {host && view.away ? <PlayNow session={host.session} /> : stage === 'play' && (
          <button type="button" data-spot="button:play" className="btn btn-main" disabled={!canPlay} onClick={() => play(picked[0])}>{t('playCard')}</button>
        )}
      </Bottom>
      {asking && isBidding && (
        <Dialog title={t('askShelem')} onClose={() => setAsking(false)}>
          <p>{t('askShelemText', { n: 2 * game.highest, m: game.highest })}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-light flex-1" onClick={() => setAsking(false)}>{t('cancel')}</button>
            <button type="button" className="btn btn-main flex-1" onClick={() => {
              setAsking(false);
              act({ type: 'bid', ...at, bid: 'shelem' });
            }}>{t('shelemWord')}</button>
          </div>
        </Dialog>
      )}
    </Screen>
  );
}

/** How much to bid. */
function Amount({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (value: number) => void }) {
  const { t, num } = useLanguage();
  const button = 'grid size-12 place-items-center rounded-xl bg-mist text-ink disabled:opacity-35';
  return (
    <Panel>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label={t('lessBid')} data-spot="button:less" className={button} disabled={value <= min} onClick={() => onChange(value - STEP)}><Icon path="M5 12h14" /></button>
        <output className="w-20 text-center font-title text-5xl leading-none">{num(value)}</output>
        <button type="button" aria-label={t('moreBid')} data-spot="button:more" className={button} disabled={value >= max} onClick={() => onChange(value + STEP)}><Icon path="M5 12h14M12 5v14" /></button>
      </div>
    </Panel>
  );
}

/** The cards that the highest bidder will get. */
function Middle({ count }: { count: number }) {
  return (
    <span data-spot="stock" aria-hidden="true" className="flex">
      {Array.from({ length: count }, (_, i) => <span key={i} className="card-back -mx-2.5 block h-14 w-10 rounded-lg shadow-none!" style={{ rotate: `${(i - (count - 1) / 2) * 9}deg` }} />)}
    </span>
  );
}

/** Each side's points, and how far the bidder is. */
function Sides({ view, game }: { view: PlayProps<'shelem'>['view']; game: ShelemView }) {
  const { t, num } = useLanguage();
  const { bid, bidder, stage } = game.hand;
  return (
    <ul className="flex min-w-0 flex-1 gap-1.5">
      {game.sides.map(({ seats, points, taken }) => {
        const goal = stage !== 'bid' && bidder !== null && seats.includes(bidder) ? (bid === 'shelem' ? game.highest : bid) : null;
        return (
          <li key={seats[0]} className={`min-w-0 flex-1 rounded-xl px-2.5 py-1 ${seats.includes(view.you) ? 'bg-line' : 'bg-deep'}`}>
            <div className="flex items-center gap-1.5">
              <SideNames className="flex-1 text-sm font-semibold" names={seats.toSorted((a, b) => Number(b === view.you) - Number(a === view.you)).map(seat => (seat === view.you ? t('you2') : nameOf(view, seat)))} />
              <b dir="ltr" aria-label={t('pointsCount', { n: points })} className="font-title text-xl leading-none font-normal">{num(points)}</b>
            </div>
            <div className="truncate text-[13px] text-soft">{goal === null ? t('takenPoints', { n: taken }) : t('takenOf', { n: taken, bid: goal })}</div>
            <div aria-hidden="true" className="mb-1 h-1.5 overflow-hidden rounded-full bg-black/25">
              <div className={`h-full rounded-full transition-[width] duration-500 ${goal === null ? 'bg-soft' : 'bg-saffron'}`} style={{ width: `${Math.min(100, (100 * taken) / (goal ?? game.highest))}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
