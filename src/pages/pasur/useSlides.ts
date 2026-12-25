import { useLayoutEffect, useRef } from 'react';
import { isStill } from '../../components/flight';

/** The items of a list glide to their new places, and change their size, when others come or go. */
export function useSlides() {
  const list = useRef<HTMLUListElement>(null);
  const before = useRef(new Map<string, [left: number, top: number, width: number]>());
  useLayoutEffect(() => {
    if (!list.current) return;
    const old = before.current;
    before.current = new Map();
    const still = isStill(list.current);
    for (const item of list.current.querySelectorAll<HTMLElement>('[data-slide]')) {
      // unlike the place on the screen, these leave out a move that is still going on
      const { offsetLeft: left, offsetTop: top, offsetWidth: width } = item;
      before.current.set(item.dataset.slide!, [left, top, width]);
      const from = old.get(item.dataset.slide!);
      if (still || !from || width === 0 || (from[0] === left && from[1] === top)) continue;
      item.animate([
        { transform: `translate(${from[0] - left}px, ${from[1] - top}px) scale(${from[2] / width})`, transformOrigin: '0 0' },
        { transform: 'none', transformOrigin: '0 0' },
      ], { duration: 320, easing: 'ease-out' });
    }
  });
  return list;
}
