import type { AnyAction, GameKind, Games } from '../../games/registry';
import type { HostSession, SeatRequest } from '../../multiplayer/hostSession';
import type { ActionRefusal, RoomView } from '../../multiplayer/protocol';

export type RoomProps<K extends GameKind = GameKind> = {
  view: RoomView<K>;
  roomId: string;
  act: (action: AnyAction) => void;
  refusal: { reason: ActionRefusal } | null;
  /** Only on the host's phone. */
  host?: { session: HostSession; requests: SeatRequest[]; isSolo: boolean };
  onLeave: () => void;
};

/** For the table and the scores of one game. */
export type PlayProps<K extends GameKind = 'chinaso'> = RoomProps<K> & { game: Games[K]['view'] };

/** The app plays for whoever is missing, as nobody can be left out. */
export const isTeamGame = (kind: GameKind) => kind !== 'chinaso';

export const nameOf = (view: RoomView, seat: string | null) => view.players.find(player => player.id === seat)?.name ?? '';
