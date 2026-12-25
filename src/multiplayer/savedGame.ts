import type { Game, Options } from '../game/engine';
import type { Player } from './roster';

/** Raise this when an older saved game can no longer be continued. */
const VERSION = 1;
const GAME = 'chinaso.host.game';
const OWNER = 'chinaso.host.owner';

/** The host's whole game, with every hand. It never leaves the host's phone. */
export type SavedGame = {
  roomId: string;
  peerToken: string; // proves to the PeerJS service that the room code is ours
  players: Player[];
  options: Options;
  game: Game | null;
  removedTokens: string[];
  savedAt: number;
};

export function loadGame(): SavedGame | null {
  try {
    const saved = JSON.parse(localStorage.getItem(GAME) ?? 'null') as (SavedGame & { version: number }) | null;
    if (saved?.version !== VERSION || typeof saved.roomId !== 'string' || !Array.isArray(saved.players)) return null;
    if (!saved.players.some(player => player.isHost)) return null;
    return saved;
  } catch {
    return null; // blocked or damaged
  }
}

/** False if this browser can't keep it, for example when its storage is full or blocked. */
export function saveGame(saved: SavedGame): boolean {
  try {
    localStorage.setItem(GAME, JSON.stringify({ ...saved, version: VERSION }));
    return true;
  } catch {
    return false;
  }
}

export function forgetGame() {
  try {
    localStorage.removeItem(GAME);
    localStorage.removeItem(OWNER);
  } catch {
    // there was nothing to keep it in
  }
}

/** The tab that opened the game last owns it. An older tab must stop, or the two would overwrite each other. */
export function takeOwnership(id: string) {
  try {
    localStorage.setItem(OWNER, id);
    return true;
  } catch {
    return false; // no other tab can load this game either
  }
}

/** Also false when nobody is the owner: then another tab took the game over, and ended it. */
export function isOwner(id: string) {
  try {
    return localStorage.getItem(OWNER) === id;
  } catch {
    return true;
  }
}

/** Calls back when another tab may have taken the game over. */
export function watchOwnership(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}
