import { useSearchParams } from 'react-router';
import { isKind, type GameKind } from '../games/registry';
import { useGameLook } from './useGameLook';

/** The game that a page of the help is about, from its address. */
export function useKind(): GameKind {
  const [params] = useSearchParams();
  const game = params.get('game');
  const kind = isKind(game) ? game : 'chinaso';
  useGameLook(kind);
  return kind;
}
