import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/ui';
import type { CardId } from '../games/cards';
import { RULES, rulesOf, type AnyAction } from '../games/registry';
import type { Seat, SystemAction } from '../games/rules';
import { lessonTexts } from '../i18n/lessons';
import { useLanguage } from '../i18n/useLanguage';
import { secureRandom } from '../multiplayer/random';
import type { RoomView } from '../multiplayer/protocol';
import { useGameLook } from '../components/useGameLook';
import { SCREENS } from '../pages/screens';
import { kindOf, LESSONS, roundsOf, saveLearned, type LessonId } from './lessons';
import { ME } from './round';

const REPLY_AFTER = 1_800;
const NEXT_ROUND_AFTER = 1_500; // time to see where the card went
const nothing = { picked: [] as CardId[], groups: [] as CardId[][], isNudged: false };

/** A lesson on the real table, with the real rules but without a room. */
export default function Lesson({ id, onNext, onAgain, onClose }: { id: LessonId; onNext: (() => void) | null; onAgain: () => void; onClose: () => void }) {
  const { t, language } = useLanguage();
  const kind = kindOf(id);
  const rules = rulesOf(kind);
  const { Table } = SCREENS[kind];
  useGameLook(kind);
  const rounds = roundsOf(id);
  const [round, setRound] = useState(0);
  const [game, setGame] = useState(() => rounds[0].start());
  // isNudged: the last move was not for this lesson
  const [{ isNudged, ...arranged }, setArranged] = useState(nothing);
  const { hint: hintFor, allow, reply } = rounds[round];
  const progress = { game, ...arranged };
  const hint = hintFor(progress);
  const isLast = round === rounds.length - 1;
  const isDone = hint === null && isLast;

  const run = useCallback((seat: Seat | null, action: AnyAction | SystemAction) => {
    const context = { now: Date.now(), random: secureRandom, online: () => true };
    setGame(current => {
      const next = seat === null ? rules.apply(current, action as SystemAction, context) : rules.apply(current, action, context, seat);
      return typeof next === 'string' ? current : next as typeof current;
    });
  }, [rules]);
  const act = (action: AnyAction) => {
    const isAllowed = hint !== null && allow(action, game);
    setArranged(current => ({ ...current, isNudged: !isAllowed }));
    if (isAllowed) run(ME, action);
  };
  const onArrange = useCallback((picked: CardId[], groups: CardId[][] = []) => {
    setArranged(current => {
      const sameGroups = JSON.stringify(current.groups) === JSON.stringify(groups);
      if (sameGroups && JSON.stringify(current.picked) === JSON.stringify(picked)) return current;
      // the refused move itself only drops the picked cards
      return { picked, groups, isNudged: current.isNudged && sameGroups && picked.length <= current.picked.length };
    });
  }, []);

  const answer = reply?.(game) ?? null;
  const answerKey = answer && JSON.stringify(answer);
  useEffect(() => {
    if (answerKey === null) return;
    const { seat, action } = JSON.parse(answerKey) as NonNullable<typeof answer>;
    const timer = setTimeout(() => run(seat, action), REPLY_AFTER);
    return () => clearTimeout(timer);
  }, [answerKey, run]);

  // the others play, and tricks are cleared away, until the lesson is done
  const due = isDone ? null : rules.deadline(game);
  useEffect(() => {
    if (due === null) return;
    const timer = setTimeout(() => run(null, { type: 'tick' }), Math.max(0, due - Date.now()) + 5);
    return () => clearTimeout(timer);
  }, [due, run]);

  const goesOn = hint === null && !isLast;
  useEffect(() => {
    if (!goesOn) return;
    const timer = setTimeout(() => {
      setArranged(nothing);
      setGame(rounds[round + 1].start());
      setRound(round + 1);
    }, NEXT_ROUND_AFTER);
    return () => clearTimeout(timer);
  }, [goesOn, round, rounds]);

  useEffect(() => {
    if (isDone) saveLearned(id);
  }, [isDone, id]);

  // what had the focus is gone when a round starts or ends
  const heading = useRef<HTMLHeadingElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { heading.current?.focus(); }, [round]);
  useEffect(() => {
    if (isDone) nextButton.current?.focus();
  }, [isDone]);

  const view = useMemo(() => ({
    kind, you: ME, paused: false, away: null, at: 0, options: game.options,
    // the table stays as it was when the hand ends
    game: { ...(RULES[kind].viewFor as (...args: unknown[]) => object)(game, ME, 0), phase: 'playing' },
    players: game.seats.map((seat, i) => ({ id: seat, name: t(`name${i + 1}` as 'name1'), online: true, isHost: i === 0 })),
  } as RoomView), [game, kind, t]);

  const { shared, lessons: texts } = lessonTexts[language];
  const { title, steps, done } = texts[id];
  const say = hint === null ? (isLast ? done : t('goodGoOn')) : steps[hint.say] ?? shared[hint.say];
  const targets = hint?.tap.map(spot => `.lesson [data-spot="${spot}"]`).join();
  const number = LESSONS[kind].indexOf(id) + 1;
  return (
    <div className="lesson mx-auto flex h-dvh max-w-[480px] flex-col">
      {targets && <style>{`${targets} { outline: 4px solid #ffc83d; } @media (prefers-reduced-motion: no-preference) { ${targets} { animation: coach 1.1s ease-in-out infinite; } }`}</style>}
      <section aria-label={title} className="relative z-10 shrink-0 bg-white px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-3 text-ink">
        <div className="flex items-center gap-2">
          <h2 ref={heading} tabIndex={-1} className="min-w-0 flex-1 text-xl outline-none">{t('lessonTitle', { n: number, title })}</h2>
          <button type="button" aria-label={t('close')} onClick={onClose} className="-me-2 grid size-11 shrink-0 place-items-center"><Icon path="M6 6l12 12M18 6L6 18" /></button>
        </div>
        <div role="status">
          {isNudged && hint && <p className="text-[15px] font-semibold text-pip">{t('notThisMove')}</p>}
          <p className="leading-snug font-semibold">{isDone && <span className="font-title text-2xl font-normal">{t('wellDone')} </span>}{say}</p>
        </div>
        {isDone && (
          <div className="mt-2.5 flex gap-2">
            <button type="button" className="btn btn-light flex-1" onClick={onAgain}>{t('again')}</button>
            <button ref={nextButton} type="button" className="btn btn-main flex-1" onClick={onNext ?? onClose}>{t(onNext ? 'nextLesson' : 'finish')}</button>
          </div>
        )}
      </section>
      <div inert={hint === null} className="min-h-0 flex-1">
        <Table key={round} view={view} game={view.game!} roomId="" act={act} refusal={null} onLeave={onClose} practice={onArrange} />
      </div>
    </div>
  );
}
