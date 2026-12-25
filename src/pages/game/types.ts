import type { PlayerAction } from '../../game/engine';
import type { GameView } from '../../game/view';
import type { HostSession, SeatRequest } from '../../multiplayer/hostSession';
import type { ActionRefusal, RoomView } from '../../multiplayer/protocol';

export type RoomProps = {
  view: RoomView;
  roomId: string;
  act: (action: PlayerAction) => void;
  refusal: { reason: ActionRefusal } | null;
  /** Only on the host's phone. */
  host?: { session: HostSession; requests: SeatRequest[] };
  onLeave: () => void;
};

export type PlayProps = RoomProps & { game: GameView };

export const nameOf = (view: RoomView, seat: string | null) => view.players.find(player => player.id === seat)?.name ?? '';
