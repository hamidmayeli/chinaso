import { useEffect, useLayoutEffect, useRef } from 'react';
import type { GameEvent } from '../../game/engine';
import type { GameView } from '../../game/view';

const FLIGHT = 650;
const STAGGER = 250; // between events that arrive together
const MAX_NEWS = 4; // after a longer absence, everything at once would only confuse

type Spot = { rect: DOMRect; element: HTMLElement; size: string | undefined };

/** Every place that a card can come from or go to, marked with `data-spot`. */
function findSpots(root: HTMLElement) {
  const spots = new Map<string, Spot>();
  for (const element of root.querySelectorAll<HTMLElement>('[data-spot]')) {
    spots.set(element.dataset.spot!, { rect: element.getBoundingClientRect(), element, size: element.dataset.size });
  }
  return spots;
}

/** An element over the page, for as long as it moves. */
function addGhost({ left, top, width, height }: DOMRect) {
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.className = 'card-ghost';
  Object.assign(ghost.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  document.body.append(ghost);
  return ghost;
}

function copyOf(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute('data-spot');
  copy.style.width = '100%';
  return copy;
}

/** Moves a copy of the card from one place to another. `face` is null for a card that only its owner may see. */
function fly(from: DOMRect, to: DOMRect, face: HTMLElement | null, turnsOver: boolean, delay: number) {
  // as large as a card in both places, also when it goes to a player's name
  const width = Math.min(face ? 48 : 46, Math.max(from.width, to.width));
  const height = width * 1.3;
  const at = (rect: DOMRect) => `translate(${rect.left + rect.width / 2 - width / 2}px, ${rect.top + rect.height / 2 - height / 2}px)`;
  const ghost = addGhost(new DOMRect(0, 0, width, height));
  const card = document.createElement('div');
  card.className = 'card-ghost-inner';
  if (face) card.append(copyOf(face));
  if (!face || turnsOver) {
    const back = document.createElement('span');
    back.className = 'card-back card-ghost-back';
    card.append(back);
  }
  ghost.append(card);
  if (turnsOver) card.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { delay, duration: FLIGHT * 0.7, easing: 'ease-in-out', fill: 'both' });
  const flight = ghost.animate(
    [{ transform: `${at(from)} scale(1)` }, { transform: `${at(to)} scale(1.35)`, offset: 0.75 }, { transform: `${at(to)} scale(1)` }],
    { delay, duration: FLIGHT, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'both' },
  );
  const remove = () => ghost.remove();
  flight.onfinish = remove;
  flight.oncancel = remove;
}

const flash = (element: HTMLElement) => element.animate(
  [{ boxShadow: '0 0 0 0 #ffc83d' }, { boxShadow: '0 0 0 5px #ffc83d', offset: 0.3 }, { boxShadow: '0 0 0 0 #ffc83d00' }], { duration: 1100 });

/** The highlight of the current player slides to the next one. */
function slideTurn(from: DOMRect, to: DOMRect) {
  const ghost = addGhost(to);
  ghost.classList.add('turn-ghost');
  ghost.animate(
    [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`, opacity: 0.85 }, { transform: 'none', opacity: 0.35 }],
    { duration: 450, easing: 'ease-in-out' },
  ).onfinish = () => ghost.remove();
}

/**
 * Shows where cards go, by comparing the page before and after each change. It only knows what this player may know:
 * the events of the game and what is on the page.
 */
export function useCardMotion(game: GameView, you: string) {
  const root = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, Spot> | null>(null);
  const seen = useRef({ event: 0, seat: '' });
  const piles = useRef(new Map<string, DOMRect>()); // where they were last seen, as a question may cover them
  const { events, turn } = game;

  // cards also move without a change to the game
  useEffect(() => {
    const measure = () => { if (root.current) before.current = findSpots(root.current); };
    window.addEventListener('scroll', measure, true);
    const onResize = () => {
      piles.current.clear();
      measure();
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useLayoutEffect(() => {
    if (!root.current) return;
    const old = before.current;
    const last = seen.current;
    const news = events.filter(event => event.id > last.event);
    seen.current = { event: events.at(-1)?.id ?? 0, seat: turn.seat };
    if (old && news.length > 0) {
      const mine = news.findLast(event => event.type !== 'discarded' && event.seat === you);
      if (mine) root.current.querySelector('[data-fresh=true]')?.scrollIntoView?.({ block: 'nearest' });
    }
    const spots = findSpots(root.current);
    before.current = spots;
    for (const pile of ['deck', 'discard']) {
      const rect = (spots.get(pile) ?? old?.get(pile))?.rect;
      if (rect) piles.current.set(pile, rect);
    }

    const isStill = typeof root.current.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!old || isStill) return;
    const { left, top, width, height } = root.current.getBoundingClientRect();
    // after the screen was turned, nobody knows until they are shown again
    const discard = piles.current.get('discard') ?? new DOMRect(left + width / 2 - 24, top + height / 2 - 31, 48, 62);
    const deck = piles.current.get('deck') ?? discard;
    const show = (event: GameEvent, i: number) => {
      const delay = i * STAGGER;
      const player = spots.get(`seat:${event.seat}`)?.rect;
      const isMine = event.seat === you;
      const face = 'card' in event ? spots.get(`face:${event.card}`)?.element ?? null : null;
      const toMyHand = (from: DOMRect, card: Spot | undefined, turnsOver: boolean) => {
        if (!card) return;
        fly(from, card.rect, card.element, turnsOver, delay);
        card.element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: FLIGHT + delay });
      };
      if (event.type === 'drew') {
        if (isMine) toMyHand(deck, [...spots].find(([key]) => key.startsWith('card:') && !old.has(key))?.[1], true);
        else if (player) fly(deck, player, null, false, delay);
      } else if (event.type === 'took' || event.type === 'claimed') {
        if (isMine) toMyHand(discard, spots.get(`card:${event.card}`), false);
        else if (player && face) fly(discard, player, face, false, delay);
      } else if (event.type === 'discarded') {
        const from = (isMine && old.get(`card:${event.card}`)?.rect) || player;
        if (from && face) fly(from, discard, face, false, delay);
      }
    };
    if (news.length <= MAX_NEWS) news.forEach(show);

    for (const [key, { element, size }] of spots) {
      if (key.startsWith('set:') && size !== old.get(key)?.size) {
        element.scrollIntoView?.({ block: 'nearest' });
        flash(element);
      }
    }
    if (last.seat && last.seat !== turn.seat) {
      const from = old.get(`seat:${last.seat}`);
      const to = spots.get(`seat:${turn.seat}`);
      if (from && to) slideTurn(from.rect, to.rect);
    }
  });
  return root;
}
