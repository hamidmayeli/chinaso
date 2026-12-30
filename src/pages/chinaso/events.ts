import type { GameEvent } from '../../games/chinaso/engine';
import type { TextKey } from '../../i18n/en';
import type { useLanguage } from '../../i18n/useLanguage';

const keys: Record<GameEvent['type'], TextKey> = {
  dealt: 'evDealt', cutJoker: 'evCutJoker', drew: 'evDrew', took: 'evTook', claimed: 'evClaimed', discarded: 'evDiscarded', putBack: 'evPutBack', tookBack: 'evTookBack', keptDiscard: 'evKeptDiscard',
  laidDown: 'evLaidDown', added: 'evAdded', swapped: 'evSwapped', reshuffled: 'evReshuffled', skipped: 'evSkipped', left: 'evLeft',
};

export const eventText = ({ t, card }: ReturnType<typeof useLanguage>, event: GameEvent, name: string) =>
  t(keys[event.type], { name, card: 'card' in event ? card(event.card) : '' });
