import { useLayoutEffect } from 'react';
import type { GameKind } from '../games/registry';

/** Gives the page the colours of a game, see index.css. Null leaves it to another part of the page. */
export function useGameLook(kind: GameKind | null) {
  useLayoutEffect(() => {
    if (!kind) return;
    document.documentElement.dataset.game = kind;
    return () => { delete document.documentElement.dataset.game; };
  }, [kind]);
}
