import { useEffect, useState, type CSSProperties } from 'react';
import PlayCard from '../../components/PlayCard';
import SideNames from '../../components/SideNames';
import { playFanfare, playYourTurn } from '../../components/sounds';
import { SuitIcon } from '../../components/Suit';
import { Bottom, Header, Screen } from '../../components/ui';
import type { CardId } from '../../games/cards';
import { choices, type PasurView } from '../../games/pasur/engine';
import { inOrder } from '../../games/table';
import { useLanguage } from '../../i18n/useLanguage';
import { nameOf, type PlayProps } from '../game/types';
import { Reveal } from '../tricks/parts';
import StatusLine, { PlayNow } from '../tricks/StatusLine';
import { usePull } from '../tricks/usePull';
import { useTrickMotion } from '../tricks/useTrickMotion';
import { useSlides } from './useSlides';

const GAP = 6; // between the cards on the table
const LARGEST = 78;

/** As wide as the cards can be, in however many rows gives them the most room. */
const cardWidth = (n: number) => {
  const inRows = (rows: number) => {
    const columns = Math.ceil(n / rows);
    return `min((100cqw - ${columns * GAP}px) / ${columns}, (100cqh - ${rows * GAP}px) / ${(rows * 1.4).toFixed(1)})`;
  };
  return `min(${LARGEST}px, max(${[1, 2, 3, 4].map(inRows).join(', ')}))`;
};

export default function PasurTable({ view, game, act, host, onMenu, practice }: PlayProps<'pasur'> & {
  onMenu?: () => void;
  /** In a lesson: follows what the player picks. */
  practice?: (picked: CardId[]) => void;
}) {
  const { t, card: cardName } = useLanguage();
  const { you } = view;
  const { hand, turn, table, taking, players } = game;
  const [selected, setSelected] = useState<{ card: CardId; take: CardId[] } | null>(null);
  const surKey = taking && taking.surs > 0 ? `${hand.number} ${taking.card}` : null;
  const [knownSur] = useState(surKey); // no show for one from before this page was open

  const isTurn = turn.seat === you && !taking && !view.paused;
  const chosen = selected && game.cards.includes(selected.card) ? selected.card : null;
  const possible = chosen === null ? [] : choices(chosen, table);
  const fitting = (cards: CardId[]) => possible.filter(choice => cards.every(id => choice.includes(id)));
  // the table may have changed since they were tapped
  const tapped = chosen !== null && fitting(selected!.take).length > 0 ? selected!.take : [];
  const left = fitting(tapped);
  // the rest is clear once only one choice is left
  const take = left.length === 1 ? left[0] : tapped;
  const canPlay = isTurn && chosen !== null && (possible.length === 0 || left.length === 1);

  const root = useTrickMotion(`${hand.number} ${hand.deal}`, game.lastTaker);
  const list = useSlides();
  useEffect(() => practice?.(chosen === null ? [] : [chosen, ...tapped]));
  useEffect(() => {
    if (isTurn) playYourTurn();
  }, [isTurn, turn.id]);
  useEffect(() => {
    if (surKey && surKey !== knownSur) playFanfare();
  }, [surKey, knownSur]);

  const play = () => {
    act({ type: 'card', turn: turn.id, card: chosen!, take });
    setSelected(null);
  };
  const tapCard = (id: CardId) => setSelected(chosen === id ? null : { card: id, take: [] });
  /** Plays a card that was let go over the table. If it lies on one that isn't marked, that is marked first, as taking can't be undone. */
  const drop = (id: CardId, { x, y }: { x: number; y: number }) => {
    const ways = choices(id, table);
    const marked = chosen === id ? tapped : [];
    const open = chosen === id ? left : ways;
    const under = Number(document.elementsFromPoint?.(x, y).map(element => element.closest<HTMLElement>('[data-slide]')?.dataset.slide).find(Boolean) ?? -1);
    const isOther = ways.some(way => way.includes(under)) && !open.some(way => way.includes(under));
    if (open.length > 1 || isOther) {
      setSelected({ card: id, take: isOther ? [under] : open.some(way => way.includes(under)) ? [...new Set([...marked, under])] : marked });
      return false;
    }
    act({ type: 'card', turn: turn.id, card: id, take: open[0] ?? [] });
    setSelected(null);
    return true;
  };
  const pull = usePull(isTurn ? drop : null, practice !== undefined);
  const tapTable = (id: CardId) => {
    if (chosen === null || possible.length < 2 || !possible.some(choice => choice.includes(id))) return;
    const next = tapped.includes(id) ? tapped.filter(other => other !== id) : [...tapped, id];
    // a card of another choice starts again with that one
    setSelected({ card: chosen, take: fitting(next).length > 0 ? next : [id] });
  };

  const advice = (): string => {
    if (taking) return t(taking.surs > 1 ? 'doubleSur' : taking.surs > 0 ? 'clearedTable' : 'takesCards', { name: nameOf(view, taking.seat), n: taking.took.length });
    if (!isTurn) return t('playing', { name: nameOf(view, turn.seat) });
    if (chosen === null) return t('pickToPlay');
    if (possible.length === 0) return t('takesNothing');
    return left.length > 1 ? t('chooseTake') : t('willTake', { n: take.length });
  };

  const chip = (seat: string, side?: 'left' | 'right') => {
    const player = players.find(({ id }) => id === seat)!;
    const isOnline = view.players.find(({ id }) => id === seat)?.online;
    const isNow = turn.seat === seat && !taking;
    return (
      <li key={seat} data-spot={`seat:${seat}`} aria-current={isNow || undefined}
        className={`turn-chip rounded-xl text-center leading-tight shadow-md ${side ? `max-h-full px-0.5 py-2 [writing-mode:vertical-rl] ${side === 'left' ? 'rotate-180' : ''}` : `min-w-0 max-w-36 flex-1 px-1.5 ${seat === you ? 'py-0.5' : 'py-1'}`} ${isNow ? 'turn-glow bg-white text-ink' : 'bg-line text-white'} ${isOnline ? '' : 'opacity-70'}`}>
        <span dir="auto" className="block truncate text-sm font-bold">{seat === you ? t('you2') : nameOf(view, seat)}</span>
        {seat !== you && <span dir="auto" className="block truncate text-[12px]">{isOnline ? t('cardCount', { n: player.cards }) : t('offline')}</span>}
      </li>
    );
  };
  // the game goes anticlockwise, so the next player sits to the right, and a partner across the table
  const others = inOrder({ seats: players.map(({ id }) => id) }, you).slice(1).reverse();
  const [atLeft, , atRight] = others.length === 3 ? others : [];
  const across = others.length === 3 ? [others[1]] : others;
  const shown = taking ? [...table, taking.card] : table;
  const decksLeft = hand.deals - hand.deal;

  return (
    <Screen fixed ref={root}>
      {!practice && (
        <div className="flex shrink-0 items-start gap-2">
          <div className="min-w-0 flex-1"><Header title={t('roundTitle', { n: hand.number })}>{decksLeft === 0 ? t('lastDeal') : t('dealOf', { n: hand.deal, all: hand.deals })}</Header></div>
          {onMenu && <div className="shrink-0"><Header title="" onMenu={onMenu} /></div>}
        </div>
      )}
      <Sides view={view} game={game} />
      <div dir="ltr" className="flex min-h-38 flex-1 short:min-h-30 gap-1.5 rounded-2xl border-4 border-line/50 bg-deep/70 p-2 short:gap-1 short:p-1 shadow-[inset_0_6px_24px_rgb(0_0_0/0.35)]">
        {atLeft && <ul className="flex min-h-0 shrink-0 items-center">{chip(atLeft, 'left')}</ul>}
        <div className="flex min-w-0 flex-1 flex-col gap-2 short:gap-1">
          <div className="flex shrink-0 items-center justify-center gap-2">
            {atLeft && <span className="w-8 shrink-0" />}
            <ul className="flex min-w-0 flex-1 justify-center gap-2">{across.map(seat => chip(seat))}</ul>
            <span data-spot="stock" role="img" aria-label={t('dealsLeft', { n: decksLeft })} className="relative h-10 w-8 shrink-0">
              {Array.from({ length: decksLeft }, (_, i) => <span key={i} className="card-back absolute inset-0 rounded-md border-2! shadow-none!" style={{ translate: `${i * -1.5}px ${i * -1.5}px` }} />)}
            </span>
          </div>
          <div className="relative min-h-0 flex-1 [container-type:size]">
            <span aria-hidden="true" data-spot="center" className="absolute top-1/2 left-1/2 size-px" />
            <ul ref={list} aria-label={t('onTable')} className="relative flex h-full flex-wrap content-center justify-center" style={{ '--w': cardWidth(Math.max(shown.length, 1)) } as CSSProperties}>
              {shown.map(id => {
                const isTaken = taking !== null && (taking.card === id || taking.took.includes(id));
                const isMarked = isTaken || (taking === null && take.includes(id));
                const canTap = isTurn && possible.length > 1 && possible.some(choice => choice.includes(id));
                const isDim = taking ? !isTaken : possible.length > 0 && !possible.some(choice => choice.includes(id));
                return (
                  <li key={id} data-slide={id} data-by={[taking, game.placed].find(play => play?.card === id)?.seat} className="w-[calc(var(--w)+6px)] p-[3px]">
                    <button type="button" aria-label={cardName(id)} aria-pressed={isMarked} aria-disabled={!canTap || undefined} onClick={() => tapTable(id)}
                      className={`lift block w-full rounded-lg ${isMarked && !taking ? '-translate-y-1' : ''}`}>
                      <PlayCard id={id} spot={`trick:${id}`} className={`w-full transition-[filter] ${taking?.card === id ? 'ring-4 ring-saffron' : isMarked ? 'ring-3 ring-saffron' : canTap ? 'ring-2 ring-fresh' : ''} ${isDim ? 'brightness-60' : ''}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <ul className="flex shrink-0 justify-center">{chip(you)}</ul>
        </div>
        {atRight && <ul className="flex min-h-0 shrink-0 items-center">{chip(atRight, 'right')}</ul>}
      </div>
      {surKey && surKey !== knownSur && <Reveal key={surKey}><span className="font-title text-[110px] text-saffron [text-shadow:0_4px_18px_rgb(0_0_0/0.6)]">{t('surShout')}</span></Reveal>}

      <div className={practice ? 'short:hidden' : 'shrink-0'}><StatusLine view={view} game={game} host={host}>{advice()}</StatusLine></div>

      <Bottom>
        <div dir="ltr" className="flex h-[92px] shrink-0 items-end justify-center gap-2.5 short:h-[82px]">
          {game.cards.map(id => (
            <button key={id} type="button" aria-label={cardName(id)} aria-pressed={chosen === id} onClick={() => tapCard(id)} {...pull(id)} className={`lift rounded-lg ${chosen === id ? '-translate-y-2' : ''}`}>
              <PlayCard id={id} spot={`card:${id}`} className={`w-[60px] short:w-[53px] ${chosen === id ? 'ring-3 ring-saffron' : ''}`} />
            </button>
          ))}
        </div>
        {host && view.away ? <PlayNow session={host.session} /> : (
          <button type="button" data-spot="button:play" className="btn btn-main" disabled={!canPlay} onClick={play}>{t(chosen !== null && possible.length === 0 ? 'putDown' : 'takeButton')}</button>
        )}
      </Bottom>
    </Screen>
  );
}

/** Both teams, or each player: the points so far, and the cards, clubs and surs of this hand. */
function Sides({ view, game }: { view: PlayProps<'pasur'>['view']; game: PasurView }) {
  const { t, num } = useLanguage();
  return (
    <ul className="flex shrink-0 gap-1.5">
      {game.sides.map(({ seats, points, won, clubs, surs }) => (
        <li key={seats[0]} className={`min-w-0 flex-1 rounded-xl py-1 ${game.sides.length > 2 ? 'px-2' : 'px-2.5'} ${seats.includes(view.you) ? 'bg-line' : 'bg-deep'}`}>
          <div className="flex items-center gap-1.5">
            <SideNames className="flex-1 text-sm font-semibold" names={seats.toSorted((a, b) => Number(b === view.you) - Number(a === view.you)).map(seat => (seat === view.you ? t('you2') : nameOf(view, seat)))} />
            <b aria-label={t('pointsCount', { n: points })} className="font-title text-2xl leading-none font-normal">{num(points)}</b>
          </div>
          <div className={`flex items-center justify-between gap-1 pb-0.5 font-semibold ${game.sides.length > 2 ? 'text-[13px]' : 'text-[15px]'}`}>
            <span role="img" aria-label={t('cardsTaken', { n: won })} className="flex items-center gap-0.5"><span className="card-back h-4 w-3 rounded-[3px] border! shadow-none!" />{num(won)}</span>
            <span role="img" aria-label={t('clubsTaken', { n: clubs })} className="flex items-center gap-0.5"><SuitIcon suit="clubs" className="size-3.5" /><span key={clubs} className="bid-pop">{num(clubs)}</span></span>
            <span role="img" aria-label={t('surCount', { n: surs })} className={`flex items-center gap-0.5 ${surs > 0 ? 'text-saffron' : ''}`}><SuitIcon suit="joker" className="size-3.5" /><span key={surs} className="bid-pop">{num(surs)}</span></span>
          </div>
        </li>
      ))}
    </ul>
  );
}
