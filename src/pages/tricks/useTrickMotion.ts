import { useEffect, useLayoutEffect, useRef } from 'react';
import { addGhost, copyOf, isStill } from '../../components/flight';
import { playCardSound, playDealSound, playSweepSound } from '../../components/sounds';
import { CARD_MOVED } from './usePull';
import type { Seat } from '../../games/rules';

type Spot = { rect: DOMRect; element: HTMLElement };

function findSpots(root: HTMLElement) {
  const spots = new Map<string, Spot>();
  for (const element of root.querySelectorAll<HTMLElement>('[data-spot]')) spots.set(element.dataset.spot!, { rect: element.getBoundingClientRect(), element });
  return spots;
}
const middle = ({ left, top, width, height }: DOMRect) => [left + width / 2, top + height / 2] as const;

/** Lets a card come from somewhere else to where it is now. */
function arrive({ rect, element }: Spot, from: DOMRect, { delay = 0, duration = 420, turn = 0, size = from.width / rect.width } = {}) {
  const [x, y] = middle(rect);
  const [fromX, fromY] = middle(from);
  element.animate([
    { transform: `translate(${fromX - x}px, ${fromY - y}px) scale(${Math.min(size, 1.2)}) rotate(${turn}deg)`, opacity: size < 0.5 ? 0.3 : 1 },
    { transform: 'translate(0, 0) scale(1.12)', opacity: 1, offset: 0.8 },
    { transform: 'none' },
  ], { delay, duration, easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)', fill: 'backwards' });
}

/** A copy of a card, or a card's back, goes somewhere and is gone. */
function send(from: DOMRect, to: DOMRect, face: HTMLElement | null, delay: number, duration = 520) {
  const [x, y] = middle(from);
  const [toX, toY] = middle(to);
  const width = Math.max(from.width, 34);
  const ghost = addGhost(new DOMRect(x - width / 2, y - width * 0.7, width, width * 1.4));
  if (face) ghost.append(copyOf(face));
  else ghost.classList.add('card-back', 'card-ghost-back');
  const flight = ghost.animate([
    { transform: 'none', opacity: 1 }, { transform: `translate(${(toX - x) * 0.85}px, ${(toY - y) * 0.85}px) scale(0.6) rotate(20deg)`, opacity: 1, offset: 0.8 },
    { transform: `translate(${toX - x}px, ${toY - y}px) scale(0.3) rotate(30deg)`, opacity: 0 },
  ], { delay, duration, easing: 'ease-in', fill: 'both' });
  flight.onfinish = () => ghost.remove();
  flight.oncancel = flight.onfinish;
}

/**
 * Cards are dealt one by one, fly from the hands to the table, and go to whoever takes the trick. It compares the page
 * before and after each change, so it knows no more than the player. New cards of your own mean that everyone gets some,
 * unless `isForAll` is false.
 */
export function useTrickMotion(deal: string, taker: Seat | null, isForAll = true) {
  const root = useRef<HTMLDivElement>(null);
  const before = useRef<{ deal: string; spots: Map<string, Spot> } | null>(null);

  useEffect(() => {
    const measure = () => { if (root.current && before.current) before.current.spots = findSpots(root.current); };
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    window.addEventListener(CARD_MOVED, measure);
    return () => {
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
      window.removeEventListener(CARD_MOVED, measure);
    };
  }, []);

  useLayoutEffect(() => {
    if (!root.current) return;
    const old = before.current;
    const spots = findSpots(root.current);
    before.current = { deal, spots };
    const has = (key: string) => old?.spots.has(key) ?? false;
    const played = [...spots].filter(([key]) => key.startsWith('trick:') && !has(key));
    const taken = [...(old?.spots ?? [])].filter(([key]) => key.startsWith('trick:') && !spots.has(key));
    const isDealt = old?.deal !== deal;
    const cards = [...spots].filter(([key]) => key.startsWith('card:') && (isDealt || !has(key)));
    // after a reload the cards are simply there
    if (!old) return;
    if (played.length > 0) playCardSound();
    else if (taken.length > 0) playSweepSound();
    if (cards.length > 1) playDealSound(cards.length);
    if (isStill(root.current)) return;

    for (const [key, spot] of played) {
      const mine = (old.spots.get(key.replace('trick:', 'card:')) ?? old.spots.get(key.replace('trick:', 'top:')));
      const seat = spot.element.closest<HTMLElement>('[data-by]')?.dataset.by;
      const from = mine?.rect ?? spots.get(seat ? `seat:${seat}` : 'stock')?.rect;
      if (from) arrive(spot, from, mine ? {} : { size: 0.4, turn: -25 });
    }
    const goal = taker && spots.get(`seat:${taker}`)?.rect;
    if (goal) taken.forEach(([, { rect, element }], i) => send(rect, goal, element, i * 50));

    const center = spots.get('stock')?.rect ?? spots.get('center')?.rect;
    if (!center) return;
    cards.forEach(([, spot], i) => arrive(spot, center, { delay: i * 45, duration: 380, size: 0.8, turn: 90 }));
    if (cards.length > 1 && isForAll) {
      const others = [...spots].filter(([key]) => key.startsWith('seat:'));
      for (let round = 0; round < 3; round++) others.forEach(([, { rect }], i) => send(center, rect, null, (round * others.length + i) * 70, 380));
    }
  });
  return root;
}
