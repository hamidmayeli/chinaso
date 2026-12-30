import { useEffect, useRef, type DragEvent, type MouseEvent, type PointerEvent } from 'react';
import type { CardId } from '../../games/cards';

const STARTS_AT = 8; // less is a tap
const FAR = 70; // towards the middle of the table, or less if that is near
const PART = 0.45;
const FLICK = { distance: 24, speed: 0.3 }; // pixels, and pixels per millisecond
const FLICK_TIME = 100; // only the end of the movement counts
const LIFT_TIME = 50; // between the last movement and letting go, which doesn't make it slower
const WAIT = 3000; // for the host to put the card on the table, before it goes back
const WAIT_REFUSED = 400; // it can't be played, which a notice explains
/** Tells useTrickMotion that a card isn't where it was drawn. */
export const CARD_MOVED = 'chinaso:card-moved';

type Point = { x: number; y: number };
type Pull = { button: HTMLElement; pointer: number; start: Point; middle: Point; isMoving: boolean; trail: (Point & { at: number })[] };

/** Whether a movement by `x` and `y` brings a card to the middle of the table, which lies `middle` away. */
export function isPlayed({ x, y }: Point, middle: Point, speed: number) {
  const distance = Math.hypot(middle.x, middle.y) || 1;
  const towards = (x * middle.x + y * middle.y) / distance;
  if (towards < Math.hypot(x, y) * 0.5) return false; // off to the side
  return towards >= Math.min(FAR, distance * PART) || (towards >= FLICK.distance && speed >= FLICK.speed);
}

/**
 * Lets a card be pulled, or flicked, to the middle of the table. `onPlay` gets the card and the place where it was let go.
 * It returns false if the card isn't played yet, and is null while no card can be played. Goes on the card's button, which can still be tapped.
 * With `isLocal` the answer comes at once, as in a lesson.
 */
export function usePull(onPlay: ((card: CardId, at: Point) => boolean | void) | null, isLocal = false) {
  const pull = useRef<Pull | null>(null);
  const wasPulled = useRef(false);
  const waiting = useRef(new Set<HTMLElement>()); // on the table, until the host answers

  const isReady = ({ start, middle, trail }: Pull) => {
    const last = trail[trail.length - 1];
    // a slow phone reports few points, so from the last one before that time
    const recent = trail.findLast(({ at }) => last.at - at >= FLICK_TIME) ?? trail[0];
    // towards the middle, and without the time that the finger rested before
    const gained = ((last.x - recent.x) * middle.x + (last.y - recent.y) * middle.y) / (Math.hypot(middle.x, middle.y) || 1);
    const speed = gained / Math.max(1, Math.min(last.at - recent.at, FLICK_TIME));
    return isPlayed({ x: last.x - start.x, y: last.y - start.y }, middle, speed);
  };
  const isPulled = (button: HTMLElement) => pull.current?.isMoving && pull.current.button === button;
  const back = (button: HTMLElement) => {
    waiting.current.delete(button);
    button.style.transition = 'transform 200ms ease-out';
    button.style.transform = '';
    button.dataset.pull = '';
    setTimeout(() => {
      if (isPulled(button) || button.style.transform !== '') return;
      button.style.transition = '';
      button.style.zIndex = '';
      window.dispatchEvent(new Event(CARD_MOVED));
    }, 200);
  };
  // the turn is over, or the game is paused: what still lies there wasn't played
  useEffect(() => {
    if (!onPlay) waiting.current.forEach(back);
  });

  const interrupt = (event: PointerEvent<HTMLElement>) => {
    const now = pull.current;
    if (now?.pointer !== event.pointerId || now.button !== event.currentTarget) return;
    pull.current = null;
    if (now.isMoving) back(now.button);
  };

  return (card: CardId) => ({
    'data-pull': onPlay ? '' : undefined,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      wasPulled.current = false;
      if (!onPlay || event.button !== 0 || !event.isPrimary) return;
      const button = event.currentTarget;
      if (button.style.transform !== '') return; // it lies on the table, until the host answers
      const old = pull.current;
      if (old?.isMoving && old.button.isConnected) {
        if (old.pointer !== event.pointerId) return;
        back(old.button); // its end was never reported
      }
      const { left, top, width, height } = button.getBoundingClientRect();
      const center = document.querySelector('[data-spot="center"]')?.getBoundingClientRect();
      const start = { x: event.clientX, y: event.clientY };
      button.setPointerCapture?.(event.pointerId); // a quick mouse is off the card before its first movement is known
      pull.current = {
        button, pointer: event.pointerId, start, isMoving: false, trail: [{ ...start, at: event.timeStamp }],
        middle: center ? { x: center.left - (left + width / 2), y: center.top - (top + height / 2) } : { x: 0, y: -2 * FAR },
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const now = pull.current;
      if (now?.pointer !== event.pointerId || now.button !== event.currentTarget) return;
      const button = event.currentTarget;
      const [x, y] = [event.clientX - now.start.x, event.clientY - now.start.y];
      now.trail = [...now.trail.slice(-20), { x: event.clientX, y: event.clientY, at: event.timeStamp }];
      if (!now.isMoving) {
        if (Math.hypot(x, y) < STARTS_AT) return;
        now.isMoving = true;
        button.style.transition = 'none';
        button.style.zIndex = '40';
      }
      button.style.transform = `translate(${x}px, ${y}px)`;
      button.dataset.pull = isReady(now) ? 'ready' : '';
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const now = pull.current;
      if (now?.pointer !== event.pointerId || now.button !== event.currentTarget) return;
      pull.current = null;
      // a flick can be over before any movement was reported
      if (!now.isMoving && Math.hypot(event.clientX - now.start.x, event.clientY - now.start.y) < STARTS_AT) return;
      const button = event.currentTarget;
      button.dataset.pull = '';
      wasPulled.current = true;
      setTimeout(() => { wasPulled.current = false; }, 50);
      const last = now.trail[now.trail.length - 1];
      const hasStopped = event.timeStamp - last.at > LIFT_TIME;
      if (hasStopped || last.x !== event.clientX || last.y !== event.clientY) now.trail.push({ x: event.clientX, y: event.clientY, at: event.timeStamp });
      if (!onPlay || !isReady(now)) return back(button);
      window.dispatchEvent(new Event(CARD_MOVED));
      if (onPlay(card, { x: event.clientX, y: event.clientY }) === false) return back(button);
      // it is gone by then, unless it wasn't allowed
      waiting.current.add(button);
      setTimeout(() => { if (waiting.current.has(button)) back(button); }, isLocal || button.getAttribute('aria-disabled') === 'true' ? WAIT_REFUSED : WAIT);
    },
    onPointerCancel: interrupt,
    /** Also when the hand is put in another order meanwhile, as the browser then lets go of the card. */
    onLostPointerCapture: interrupt,
    /** With text selected, the browser would drag that, and the card would stop following. */
    onDragStart(event: DragEvent<HTMLElement>) {
      event.preventDefault();
    },
    /** Letting go of a card is not a tap. */
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (!wasPulled.current) return;
      wasPulled.current = false;
      event.stopPropagation();
    },
  });
}
export type PullProps = ReturnType<typeof usePull>;
