export type HandRule = { trios: number; straights: number; cards: number };

export const HANDS: readonly HandRule[] = [
  { trios: 2, straights: 0, cards: 9 },
  { trios: 0, straights: 2, cards: 9 },
  { trios: 3, straights: 0, cards: 11 },
  { trios: 2, straights: 1, cards: 11 },
  { trios: 1, straights: 2, cards: 11 },
  { trios: 0, straights: 3, cards: 11 },
  { trios: 4, straights: 0, cards: 12 },
];

/** The numbers of the hands to play. Chinaso Express leaves out hands 4 and 5. */
export const schedule = (express: boolean) => (express ? [1, 2, 3, 6, 7] : [1, 2, 3, 4, 5, 6, 7]);
