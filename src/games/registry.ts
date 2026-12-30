import type { Game, Options, PlayerAction } from './chinaso/engine';
import type { GameView } from './chinaso/view';
import { chinaso } from './chinaso/rules';
import { hokm, type HokmAction, type HokmGame, type HokmOptions, type HokmView } from './hokm/engine';
import { pasur, type PasurAction, type PasurGame, type PasurOptions, type PasurView } from './pasur/engine';
import type { BaseGame, Rules } from './rules';
import { shelem, type ShelemAction, type ShelemGame, type ShelemOptions, type ShelemView } from './shelem/engine';

export type Games = {
  chinaso: { game: Game; options: Options; action: PlayerAction; view: GameView };
  hokm: { game: HokmGame; options: HokmOptions; action: HokmAction; view: HokmView };
  shelem: { game: ShelemGame; options: ShelemOptions; action: ShelemAction; view: ShelemView };
  pasur: { game: PasurGame; options: PasurOptions; action: PasurAction; view: PasurView };
};
export type GameKind = keyof Games;
export type AnyAction = Games[GameKind]['action'];
export type AllOptions = { [K in GameKind]: Games[K]['options'] };

/** Every game that a room can play, in the order they are offered. */
export const RULES: { [K in GameKind]: Rules<Games[K]['game'], Games[K]['options'], Games[K]['action'], Games[K]['view']> } = { chinaso, hokm, shelem, pasur };
export const KINDS = Object.keys(RULES) as GameKind[];
export const isKind = (value: unknown): value is GameKind => KINDS.includes(value as GameKind);

/** For the room, which treats all games the same. */
export const rulesOf = (kind: GameKind) => RULES[kind] as unknown as Rules<BaseGame, unknown, unknown, unknown>;

export const defaultOptions = Object.fromEntries(KINDS.map(kind => [kind, RULES[kind].defaultOptions])) as AllOptions;
