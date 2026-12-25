import { MAX_PLAYERS } from '../game/cards';
import type { PublicPlayer } from './protocol';
import { randomId } from './random';

/** `token` is the player's secret for getting their seat back; it must never be sent to other phones. */
export type Player = PublicPlayer & { token: string; connId: string | null };

const MAX_NAME = 16;

export function cleanName(name: string) {
  const clean = name
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '') // these can reorder the text around a name
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim();
  // a name needs something visible; Farsi names may contain zero-width characters
  return /[^\p{C}\p{Z}]/u.test(clean) ? Array.from(clean).slice(0, MAX_NAME).join('').trim() : '?';
}

function uniqueName(name: string, players: Player[]) {
  const base = cleanName(name);
  const taken = new Set(players.map(player => player.name.toLowerCase()));
  let unique = base;
  for (let n = 2; taken.has(unique.toLowerCase()); n++) {
    const suffix = ` ${n}`;
    unique = Array.from(base).slice(0, MAX_NAME - suffix.length).join('') + suffix;
  }
  return unique;
}

export const update = (players: Player[], id: string, changes: Partial<Player>) =>
  players.map(player => (player.id === id ? { ...player, ...changes } : player));

export function add(players: Player[], { token, name, connId, isHost = false }: {
  token: string; name: string; connId: string | null; isHost?: boolean;
}): Player[] | 'full' {
  if (players.length >= MAX_PLAYERS) return 'full';
  return [...players, { id: randomId(8), token, connId, isHost, name: uniqueName(name, players), online: true }];
}

/** Moves a player one seat up or down the list. */
export function move(players: Player[], id: string, by: -1 | 1) {
  const from = players.findIndex(player => player.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= players.length) return players;
  const next = [...players];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** What other phones may know about the players. */
export const publicPlayers = (players: Player[]): PublicPlayer[] =>
  players.map(({ id, name, online, isHost }) => ({ id, name, online, isHost }));
