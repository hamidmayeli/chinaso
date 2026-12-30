import type { ReactNode } from 'react';
import type { Suit } from '../games/cards';

const symbols: Record<Suit | 'joker', ReactNode> = {
  hearts: <path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z" />,
  diamonds: <path d="M12 2l8 10-8 10-8-10z" />,
  spades: <path d="M12 2c5 6 9 9 9 13a4.500 4.500 0 0 1-8 2l1.500 5h-5l1.500-5a4.500 4.500 0 0 1-8-2c0-4 4-7 9-13z" />,
  clubs: <path d="M12 2.300a4.700 4.700 0 0 1 3.600 7.700 4.700 4.700 0 1 1-2.600 6.200L14.500 22h-5l1.500-5.800a4.700 4.700 0 1 1-2.600-6.200A4.700 4.700 0 0 1 12 2.300z" />,
  joker: <path d="M12 2l3 6.600 7.200.7-5.400 4.800 1.600 7.100L12 17.400l-6.400 3.800 1.600-7.100L1.800 9.300 9 8.600z" />,
};

export function SuitIcon({ suit, className = 'size-6' }: { suit: Suit | 'joker'; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>{symbols[suit]}</svg>;
}

export function Crown({ className = 'size-5' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 20" className={className}>
      <path d="M2 6l5 5 5-9 5 9 5-5-2 12H4z" fill="#ffc83d" stroke="#9a6a00" strokeWidth="1.500" strokeLinejoin="round" />
      <circle cx="12" cy="13.500" r="1.600" fill="#c2183a" />
    </svg>
  );
}
