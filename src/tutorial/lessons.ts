import { cardNamed as c, cardsNamed as cs, type CardId } from '../games/cards';
import { startGame, type Game, type Offer, type Seat } from '../games/chinaso/engine';
import { secureRandom } from '../multiplayer/random';
import { readAs } from '../games/chinaso/sets';
import { KINDS, type GameKind } from '../games/registry';
import { hokmLessons } from './hokmLessons';
import { shelemLessons } from './shelemLessons';
import { pasurLessons } from './pasurLessons';
import { ME, pick, type Hint, type Progress, type Round } from './round';

/** Clockwise. */
export const SEATS = [ME, 'ali', 'mina'];

type Setup = {
  hand: string; ali?: string; mina?: string; deck?: string; pile?: string; turn?: Seat; hasDrawn?: boolean;
  down?: Seat[]; table?: [owner: Seat, cards: string][]; offer?: Pick<Offer, 'card' | 'by'>;
};

function setUp({ hand, ali = '3S 8D JC QH 2C', mina = '4C 6D 10S KH 5H', deck = '9D 5C', pile = '3D', turn = ME, hasDrawn = true, down = [], table = [], offer }: Setup): () => Game {
  return () => {
    const game = startGame(SEATS, { express: false, claimSeconds: null }, { random: secureRandom });
    const mine = cs(hand);
    game.events = [];
    game.hand = {
      ...game.hand, number: 1, down, aside: [], dryTurns: 0,
      hands: { [ME]: mine, ali: cs(ali, 1), mina: cs(mina, 1) },
      // more than is needed, so that the deck looks like one
      draw: [...game.hand.draw.slice(0, 40), ...cs(deck, 1)],
      discard: cs(pile, 1),
      table: table.map(([owner, cards], i) => ({ id: i + 1, owner, meld: readAs(cs(cards), 'high')! })),
      turn: { ...game.hand.turn, seat: turn, drawn: hasDrawn ? { card: mine.at(-1)!, from: 'deck' } : null },
      offer: offer ? { id: 1, ...offer, answers: {}, passed: false, deadline: null } : null,
    };
    return game;
  };
}

const sameCards = (a: CardId[], b: CardId[]) => a.length === b.length && a.every(card => b.includes(card));

/** Leads to these groups, one after the other. `say` has a text for picking each of them. */
function group({ picked, groups }: Progress<'chinaso'>, wanted: CardId[][], say: string[]): Hint | null {
  const wrong = groups.find(cards => !wanted.some(other => sameCards(cards, other)));
  if (wrong) return { say: 'ungroup', tap: [`group:${wrong.join()}`] };
  const next = wanted.findIndex(cards => !groups.some(other => sameCards(cards, other)));
  if (next < 0) return null;
  return pick(picked, wanted[next], say[next]) ?? { say: 'tapGroup', tap: ['button:group'] };
}
const LAY = ['button:lay', 'button:lay-confirm'];

const isDown = ({ hand }: Game) => hand.down.includes(ME);
const holds = ({ hand }: Game, card: CardId) => hand.hands[ME].includes(card);

const sevens = cs('7H 7S 7C');
const nines = cs('9H 9S *');
const kings = cs('KD KS KC');

export const chinasoLessons = {
  draw: [
    {
      start: setUp({ hand: '7H 7S 4D 9C QS KD', deck: '7C', hasDrawn: false }),
      hint: ({ game }) => (game.hand.turn.drawn ? null : { say: 'deck', tap: ['deck'] }),
      allow: action => action.type === 'draw' && action.from === 'deck',
    },
    {
      start: setUp({ hand: 'JS JC 3H 4D 9C KD', pile: 'JD', hasDrawn: false }),
      hint: ({ game }) => (game.hand.turn.drawn ? null : { say: 'discard', tap: ['discard'] }),
      allow: action => action.type === 'draw' && action.from === 'discard',
    },
  ],
  group: [{
    start: setUp({ hand: '7H 7S 7C 9H 9S * 2D KC' }),
    hint: progress => group(progress, [sevens, nines], ['trio', 'joker']),
    allow: () => false,
  }, {
    start: setUp({ hand: '5H 6H 7H 2S 9D JC KS' }),
    hint: progress => group(progress, [cs('5H 6H 7H')], ['straight']),
    allow: () => false,
  }],
  layDown: [{
    start: setUp({ hand: '7H 7S 7C KD KS KC 4D 8C' }),
    hint: progress => (isDown(progress.game) ? null
      : group(progress, [sevens, kings], ['first', 'second']) ?? { say: 'lay', tap: LAY }),
    allow: action => action.type === 'layDown',
  }],
  add: [{
    start: setUp({ hand: '10H KD 2C 5S', down: [ME, 'ali'], table: [['ali', '7H 8H 9H'], ['ali', '4S 4H 4D'], [ME, 'KH KS KC'], [ME, '6H 6S 6C']] }),
    hint: ({ game, picked }) => {
      const [card, set, say] = holds(game, c('10H')) ? [c('10H'), 1, 'ten'] as const : [c('KD'), 3, 'king'] as const;
      if (!holds(game, card)) return null;
      return pick(picked, [card], say) ?? { say: 'set', tap: [`set:${set}`] };
    },
    allow: action => action.type === 'play' && ((action.card === c('10H') && action.set === 1) || (action.card === c('KD') && action.set === 3)),
  }],
  swap: [{
    start: setUp({ hand: '9H 3C QS', down: [ME, 'mina'], table: [['mina', '8H * 10H'], ['mina', '4S 4H 4D'], [ME, 'KH KS KC'], [ME, '6H 6S 6C']] }),
    hint: ({ game, picked }) => (!holds(game, c('9H')) ? null
      : pick(picked, [c('9H')], 'nine') ?? { say: 'set', tap: ['set:1', 'button:end'] }),
    allow: action => action.type === 'play' && action.card === c('9H') && action.set === 1,
  }],
  discard: [{
    start: setUp({ hand: '7H 7S 5D 6D 3C KD' }),
    hint: ({ game, picked }) => (!holds(game, c('KD')) ? null
      : pick(picked, [c('KD')], 'king') ?? { say: 'button', tap: ['button:discard'] }),
    allow: action => action.type === 'discard' && action.card === c('KD'),
  }],
  claim: [{
    // Ali has discarded, and it is Mina's turn
    start: setUp({ hand: 'QS QD 4D 8C 2S 10D', pile: 'QC', turn: 'mina', hasDrawn: false, offer: { card: c('QC', 1), by: 'ali' } }),
    hint: ({ game: { hand } }) => (hand.hands[ME].includes(c('QC', 1)) ? null
      : hand.offer?.answers[ME] ? { say: 'wait', tap: [] } : { say: 'want', tap: ['button:want'] }),
    allow: action => action.type === 'claim' && action.want,
    reply: ({ hand: { offer, turn } }) => (offer?.answers[ME] && !turn.drawn
      ? { seat: 'mina', action: { type: 'draw', turn: turn.id, step: turn.step, from: 'deck' } } : null),
  }],
  chinaso: [{
    start: setUp({ hand: '7H 7S 7C KD KS KC 2D 3D 4D QS' }),
    hint: progress => {
      const { game, picked } = progress;
      if (game.phase !== 'playing') return null;
      if (isDown(game)) return pick(picked, [c('QS')], 'last') ?? { say: 'discard', tap: ['button:discard'] };
      return group(progress, [sevens, kings, cs('2D 3D 4D')], ['first', 'second', 'extra']) ?? { say: 'lay', tap: LAY };
    },
    allow: (action, game) => (isDown(game) ? action.type === 'discard' : action.type === 'layDown' && action.sets.length === 3),
  }],
} satisfies Record<string, Round<'chinaso'>[]>;

const all = { chinaso: chinasoLessons, hokm: hokmLessons, shelem: shelemLessons, pasur: pasurLessons } satisfies { [K in GameKind]: Record<string, Round<K>[]> };
export type LessonId = { [K in GameKind]: keyof (typeof all)[K] }[GameKind];
/** Every game's lessons, in the order they are taught. */
export const LESSONS = Object.fromEntries(KINDS.map(kind => [kind, Object.keys(all[kind])])) as Record<GameKind, LessonId[]>;
export const LESSON_IDS = KINDS.flatMap(kind => LESSONS[kind]);
export const kindOf = (id: LessonId) => KINDS.find(kind => LESSONS[kind].includes(id))!;
/** For the lesson page, which treats all games the same. */
export const roundsOf = (id: LessonId) => (all[kindOf(id)] as unknown as Record<LessonId, Round<GameKind>[]>)[id];

const KEY = 'chinaso.learned';

/** The lessons done on this phone, or null until the first one is done or the invitation is put away. */
export function loadLearned(): LessonId[] | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown;
    return Array.isArray(saved) ? LESSON_IDS.filter(id => saved.includes(id)) : null;
  } catch {
    return null;
  }
}

/** Without a lesson, this only puts the invitation away. */
export function saveLearned(id?: LessonId) {
  try {
    const learned = new Set([...(loadLearned() ?? []), ...(id ? [id] : [])]);
    localStorage.setItem(KEY, JSON.stringify([...learned]));
  } catch {
    // it only isn't ticked off
  }
}
