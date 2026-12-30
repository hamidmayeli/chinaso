import { useEffect } from 'react';
import { SUITS } from '../games/cards';
import { playFanfare } from './sounds';
import { isRed } from './names';
import { SuitIcon } from './Suit';

const PIECES = Array.from({ length: 36 }, (_, i) => ({
  suit: SUITS[i % 4], left: (i * 37) % 100, delay: ((i * 53) % 90) / 100, size: 14 + ((i * 7) % 16), turn: ((i * 97) % 540) - 270,
}));

/** Suits rain over the page, once, with a fanfare. */
export default function Celebration() {
  useEffect(playFanfare, []);
  return (
    <div aria-hidden="true" className="confetti">
      {PIECES.map(({ suit, left, delay, size, turn }, i) => (
        <span key={i} style={{ left: `${left}%`, width: size, animationDelay: `${delay}s`, '--turn': `${turn}deg` } as React.CSSProperties}
          className={i % 3 === 0 ? 'text-saffron' : isRed(suit) ? 'text-pip' : 'text-white'}><SuitIcon suit={suit} className="w-full" /></span>
      ))}
    </div>
  );
}
