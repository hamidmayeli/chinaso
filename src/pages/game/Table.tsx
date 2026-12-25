import { useEffect, useState } from 'react';
import { playYourTurn } from '../../components/sounds';
import { CardFace } from '../../components/Card';
import { Bottom, Header, Screen } from '../../components/ui';
import { useSecondsLeft } from '../../components/useSecondsLeft';
import type { CardId } from '../../game/cards';
import { hasRequiredSets, missingSets, type TableSet } from '../../game/engine';
import { addGroup, fitsGroup, groupMeld, looseCards, moveCard, removeGroup, sortLayout, type Group } from '../../game/layout';
import { placements, readings, type End } from '../../game/sets';
import type { TextKey } from '../../i18n/en';
import { handNeed } from '../../i18n/format';
import { useLanguage } from '../../i18n/useLanguage';
import Claim from './Claim';
import { eventText } from './events';
import { Hand, Tray } from './Hand';
import Piles from './Piles';
import Players from './Players';
import { EndDialog, LayDownDialog, type EndOption } from './PlayDialogs';
import TableSets from './TableSets';
import { nameOf, type PlayProps } from './types';
import { useCardMotion } from './useCardMotion';
import { useLayout } from './useLayout';

type Asking = { options: EndOption[]; pick: (end: End) => void; moment: string | null }; // moment: only while the turn is there

export default function Table({ view, game, act, host, onMenu }: PlayProps & { onMenu: () => void }) {
  const language = useLanguage();
  const { t, list } = language;
  const { turn, offer, hand } = game;
  const [layout, setLayout] = useLayout(view.you, game.cards, hand.number);
  const [selected, setSelected] = useState<CardId[]>([]);
  const [asking, setAsking] = useState<Asking | null>(null);
  // each for one turn or offer only, so that they don't come back in a later one
  const [layingDown, setLayingDown] = useState<number | null>(null);
  const [changing, setChanging] = useState<number | null>(null);

  const myTurn = turn.seat === view.you && !view.paused;
  const canDraw = myTurn && !turn.hasDrawn;
  const canPlay = myTurn && turn.hasDrawn;
  const isDown = game.players.some(player => player.id === view.you && player.down);
  const loose = looseCards(layout);
  const picked = selected.filter(id => loose.includes(id));
  const single = picked.length === 1 ? picked[0] : null;
  const melds = layout.groups.map(groupMeld);
  // nobody goes out while others may still get a card
  const mustWait = offer !== null && (isDown ? loose.length === 0 || game.cards.length === 1 : loose.length === 0 && hasRequiredSets(hand.number, melds));
  const canLay = canPlay && !mustWait && melds.length > 0 && (isDown || hasRequiredSets(hand.number, melds));
  const claiming = offer?.canClaim && !view.paused;
  const claimOpen = claiming && (offer.answer === null || changing === offer.id);
  const at = { turn: turn.id, step: turn.step };
  const { number } = hand;
  const root = useCardMotion(game, view.you);
  const moment = `${turn.id}.${turn.step}`;

  useEffect(() => {
    if (canDraw) playYourTurn();
  }, [canDraw, turn.id]);

  /** Asks which end only when there is a choice. */
  const withEnd = (options: EndOption[], pick: (end: End) => void, moment: string | null = null) => {
    if (options.length > 1) setAsking({ options, pick, moment });
    else if (options.length === 1) pick(options[0].end);
  };
  const makeGroup = (cards: CardId[]) => {
    const found = readings(cards);
    withEnd(found.map((meld, i) => ({ meld, end: found.length > 1 && i === 1 ? 'low' : 'high' })), end => {
      // the hand may have changed while the question was open
      setLayout(current => (cards.every(id => current.order.includes(id)) ? addGroup(current, cards, end) : current));
      setSelected([]);
    });
  };
  const tapGroup = (group: Group) => {
    const together = [...group.cards, ...picked];
    if (fitsGroup(group, picked)) makeGroup(together);
    else setLayout(removeGroup(layout, group));
  };
  const playOn = (set: TableSet) => {
    if (single === null) return;
    withEnd(placements(set.meld, single), end => {
      act({ type: 'play', ...at, card: single, set: set.id, end });
      setSelected([]);
    }, moment);
  };
  const layDown = () => {
    act({ type: 'layDown', ...at, sets: layout.groups });
    setLayingDown(null);
    setSelected([]);
  };
  const discard = () => {
    if (single === null) return;
    act({ type: 'discard', ...at, card: single });
    setSelected([]);
  };

  const fitsSomewhere = single !== null && game.table.some(set => placements(set.meld, single).length > 0);
  const mustKeep = single !== null && single === turn.keep;
  const missing = missingSets(hand.number, melds);
  const need = handNeed(t, hand);
  const lastEvent = game.events.at(-1);

  const advice = (): TextKey => {
    if (canDraw) return game.canDrawFromDeck ? 'yourTurnDraw' : 'mustTake';
    if (mustWait) return 'refusedWait';
    if (single !== null) {
      if (isDown && fitsSomewhere) return mustKeep || offer ? 'fitsOnly' : 'fitsSome';
      if (mustKeep) return 'keepCard';
      if (offer) return 'waitClaims';
      if (isDown) return 'fitsNone';
    }
    if (canLay) return 'yourTurnReady';
    if (!isDown && melds.length > 0 && missing.trios + missing.straights > 0) return 'stillNeed';
    if (offer) return 'waitClaims';
    return isDown ? 'yourTurnDown' : 'yourTurnPlay';
  };

  return (
    <Screen fixed ref={root}>
      {/* what useCardMotion shows; everybody saw these cards */}
      <div hidden>{game.events.map(event => 'card' in event && <CardFace key={event.id} id={event.card} spot={`face:${event.card}`} className="w-full" />)}</div>
      {canDraw && <div key={turn.id} aria-hidden="true" className="turn-banner"><span>{t('yourTurn')}</span></div>}
      <Header title={t('handTitle', { n: number })} onMenu={onMenu}>{isDown ? t('youAreDown') : need}</Header>
      <Players view={view} game={game} />
      <TableSets view={view} game={game} picked={canPlay && isDown ? single : null} canHide={!!claimOpen} onPlay={playOn} />

      <div role="status" className="shrink-0 leading-snug">
        {lastEvent && <p className={`truncate text-sm text-soft ${claimOpen ? 'short:hidden' : ''}`}>{eventText(language, lastEvent, nameOf(view, lastEvent.seat))}</p>}
        {view.paused ? <Paused names={list(view.players.filter(p => !p.online && !game.players.some(g => g.id === p.id && g.gone)).map(p => p.name))} onContinue={host?.session.continueGame} />
          : view.away ? <Away view={view} onSkip={host?.session.skipNow} />
            : <p className="font-semibold">{myTurn ? t(advice(), { need: handNeed(t, missing) ?? '' }) : t('playing', { name: nameOf(view, turn.seat) })}</p>}
      </div>

      {claiming ? (
        <Claim view={view} offer={offer} turn={turn} isOpen={!!claimOpen} onChange={() => setChanging(offer.id)} onAnswer={want => {
          setChanging(null);
          act({ type: 'claim', offer: offer.id, want });
        }} />
      )
        : !canPlay && <Piles view={view} game={game} onDraw={canDraw ? from => act({ type: 'draw', ...at, from }) : null} />}

      <Bottom>
        <div className="-mx-3 flex max-h-[46dvh] min-h-0 flex-col gap-2.5 overflow-y-auto px-3">
          <Tray groups={layout.groups} picked={picked} onTap={tapGroup} />
          <Hand
            layout={layout} picked={picked}
            onTap={id => setSelected(picked.includes(id) ? picked.filter(other => other !== id) : [...picked, id])}
            onSort={by => setLayout(sortLayout(layout, by))}
            onMove={by => { if (single !== null) setLayout(moveCard(layout, single, by)); }}
          />
        </div>
        {/* a small screen needs the room for the question; none of this is urgent then */}
        <div className={`flex shrink-0 gap-2 ${claimOpen ? 'short:hidden' : ''}`}>
          <button type="button" className="btn btn-quiet flex-1" disabled={readings(picked).length === 0} onClick={() => makeGroup(picked)}>{t('group')}</button>
          <button type="button" className="btn btn-main flex-1" disabled={!canLay} onClick={() => setLayingDown(turn.id)}>{t('layDown')}</button>
          <button type="button" className="btn btn-quiet flex-1" disabled={!canPlay || single === null || mustKeep || offer !== null} onClick={discard}>{t('discard')}</button>
        </div>
      </Bottom>

      {asking && (asking.moment === null || (asking.moment === moment && canPlay)) && (
        <EndDialog options={asking.options} onClose={() => setAsking(null)} onPick={end => {
          setAsking(null);
          asking.pick(end);
        }} />
      )}
      {layingDown === turn.id && canLay && <LayDownDialog groups={layout.groups} left={loose.length} isFirst={!isDown} onLay={layDown} onClose={() => setLayingDown(null)} />}
    </Screen>
  );
}

function Paused({ names, onContinue }: { names: string; onContinue?: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-3">
      <p className="flex-1 font-semibold">{t('paused')} {names && t('waitingFor', { names })}</p>
      {onContinue && <button type="button" className="btn btn-main" onClick={onContinue}>{t('goOn')}</button>}
    </div>
  );
}

function Away({ view, onSkip }: { view: PlayProps['view']; onSkip?: () => void }) {
  const { t } = useLanguage();
  const seconds = useSecondsLeft(view.at, view.away!.skipInMs);
  const name = nameOf(view, view.away!.seat);
  return (
    <div className="flex items-center gap-3">
      <p className="flex-1 font-semibold">{seconds === null ? t('playingAway', { name }) : t('skipIn', { name, n: seconds })}</p>
      {onSkip && <button type="button" className="btn btn-quiet min-h-11" onClick={onSkip}>{t('skipNow')}</button>}
    </div>
  );
}
