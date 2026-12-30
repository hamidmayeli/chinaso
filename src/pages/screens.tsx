import type { ReactNode } from 'react';
import type { GameKind, Games } from '../games/registry';
import ChinasoOptions from './chinaso/ChinasoOptions';
import ChinasoScores from './chinaso/ChinasoScores';
import ChinasoTable from './chinaso/ChinasoTable';
import type { CardId } from '../games/cards';
import type { AnyAction } from '../games/registry';
import type { PlayProps, RoomProps } from './game/types';
import HokmOptions from './hokm/HokmOptions';
import HokmScores from './hokm/HokmScores';
import HokmTable from './hokm/HokmTable';
import PasurOptions from './pasur/PasurOptions';
import PasurScores from './pasur/PasurScores';
import PasurTable from './pasur/PasurTable';
import ShelemOptions from './shelem/ShelemOptions';
import ShelemScores from './shelem/ShelemScores';
import ShelemTable from './shelem/ShelemTable';

type TableExtras = {
  onMenu?: () => void; // not in a lesson
  /** In a lesson: follows what the player picks and groups. */
  practice?: (picked: CardId[], groups?: CardId[][]) => void;
};
type Screens<K extends GameKind> = {
  Table: (props: PlayProps<K> & TableExtras) => ReactNode;
  Scores: (props: PlayProps<K> & { onMenu: () => void }) => ReactNode;
  /** For the host, in the lobby. */
  OptionsForm: (props: { options: Games[K]['options']; onChange: (options: Games[K]['options']) => void }) => ReactNode;
};
const screens: { [K in GameKind]: Screens<K> } = {
  chinaso: { Table: ChinasoTable, Scores: ChinasoScores, OptionsForm: ChinasoOptions },
  hokm: { Table: HokmTable, Scores: HokmScores, OptionsForm: HokmOptions },
  shelem: { Table: ShelemTable, Scores: ShelemScores, OptionsForm: ShelemOptions },
  pasur: { Table: PasurTable, Scores: PasurScores, OptionsForm: PasurOptions },
};

type AnyProps = Omit<RoomProps, 'act'> & { act: (action: AnyAction) => void; game: NonNullable<RoomProps['view']['game']> };

/** A room's view always goes with the screens of its own kind. */
export const SCREENS = screens as unknown as Record<GameKind, {
  Table: (props: AnyProps & TableExtras) => ReactNode;
  Scores: (props: AnyProps & { onMenu: () => void }) => ReactNode;
  OptionsForm: (props: { options: unknown; onChange: (options: unknown) => void }) => ReactNode;
}>;
