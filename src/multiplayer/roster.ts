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

type Newcomer = { token: string; name: string; connId: string | null; isHost?: boolean; isBot?: boolean };

export function add(players: Player[], { token, name, connId, isHost = false, isBot }: Newcomer, max: number): Player[] | 'full' {
  if (players.length >= max) return 'full';
  return [...players, { id: randomId(8), token, connId, isHost, ...(isBot && { isBot }), name: uniqueName(name, players), online: true }];
}

/** Like `add`, but in a full room a bot gives its seat to the person. */
export function addPerson(players: Player[], person: Newcomer, max: number): Player[] | 'full' {
  const joined = add(players, person, max);
  const at = players.findLastIndex(player => player.isBot);
  if (joined !== 'full' || at < 0 || players.length > max) return joined;
  const others = players.filter((_, i) => i !== at);
  const [newcomer] = (add(others, person, max) as Player[]).slice(-1);
  return players.with(at, newcomer);
}

/** Bots leave when there are too many players for a game. People stay. */
export function withoutExtraBots(players: Player[], max: number) {
  let left = players;
  while (left.length > max) {
    const at = left.findLastIndex(player => player.isBot);
    if (at < 0) break;
    left = left.filter((_, i) => i !== at);
  }
  return left;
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
  players.map(({ id, name, online, isHost, isBot }) => ({ id, name, online, isHost, ...(isBot && { isBot }) }));
