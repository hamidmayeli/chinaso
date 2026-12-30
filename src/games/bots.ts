import { chinasoBot } from './chinaso/bot';
import type { Bot } from './bot';
import { hokmBot } from './hokm/bot';
import { pasurBot } from './pasur/bot';
import type { AnyAction, GameKind, Games } from './registry';
import type { BaseGame } from './rules';
import { shelemBot } from './shelem/bot';

const bots: { [K in GameKind]: Bot<Games[K]['game'], Games[K]['action']> } = { chinaso: chinasoBot, hokm: hokmBot, shelem: shelemBot, pasur: pasurBot };
/** For the room, which treats all games the same. */
export const botOf = (kind: GameKind) => bots[kind] as unknown as Bot<BaseGame, AnyAction>;
