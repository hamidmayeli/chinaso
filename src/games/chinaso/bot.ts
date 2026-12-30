import type { Bot } from '../bot';
import { cardOf, isJoker, points, type CardId } from '../cards';
import { HANDS } from './hands';
import { cheapestDiscard } from './leftover';
import { placements, readings } from './sets';
import type { Game, PlayerAction } from './engine';
import { viewFor, type GameView } from './view';

type Need = { trios: number; straights: number };
/** Cards by kind: suit * 13 + rank - 1. */
type Counts = number[];
type Group = { kinds: number[]; missing: number };

const KINDS = 52;
const SIZE = 3;
/** Three in a row, from each rank up to the queen: the ace ends the last one. */
const WINDOWS = Array.from({ length: 4 * 12 }, (_, i) => {
  const suit = Math.floor(i / 12);
  return [0, 1, 2].map(step => suit * 13 + ((i % 12) + step) % 13);
});

const kindOf = (id: CardId) => {
  const card = cardOf(id);
  return card.joker ? -1 : ['spades', 'hearts', 'clubs', 'diamonds'].indexOf(card.suit) * 13 + card.rank - 1;
};

function count(cards: CardId[]): { counts: Counts; jokers: number } {
  const counts = Array<number>(KINDS).fill(0);
  let jokers = 0;
  for (const card of cards) {
    if (isJoker(card)) jokers++;
    else counts[kindOf(card)]++;
  }
  return { counts, jokers };
}

/** The sets that need the fewest other cards. A joker stands for one card in each. */
function nearest(counts: Counts, jokers: number, { trios, straights }: Need): { distance: number; groups: Group[] } {
  let best: { distance: number; groups: Group[] } = { distance: Infinity, groups: [] };
  const windows = straights === 0 ? [] : WINDOWS.filter(kinds => kinds.filter(kind => counts[kind] > 0).length >= 2);
  const finish = (rows: Group[]) => {
    const ofRank = Array<number>(13).fill(0);
    if (trios > 0) counts.forEach((n, kind) => { ofRank[kind % 13] += n; });
    // six of the same rank are two sets. This runs for every combination of straights, so it has to be fast.
    const ranks: { rank: number; from: number; n: number }[] = [];
    if (trios > 0) {
      for (let rank = 0; rank < 13; rank++) {
        for (let from = 0; from === 0 || from < ofRank[rank]; from += SIZE) ranks.push({ rank, from, n: Math.min(ofRank[rank] - from, SIZE) });
      }
      ranks.sort((a, b) => b.n - a.n);
      ranks.length = trios;
    }
    const groups = [...rows, ...ranks.map(({ rank, from, n }): Group => {
      const kinds = [0, 13, 26, 39].flatMap(suit => Array<number>(counts[suit + rank]).fill(suit + rank)).slice(from, from + SIZE);
      return { kinds, missing: SIZE - n };
    })];
    const missing = groups.reduce((sum, group) => sum + group.missing, 0);
    const distance = missing - Math.min(jokers, groups.filter(group => group.missing > 0).length);
    if (distance < best.distance) best = { distance, groups };
  };
  const search = (from: number, rows: Group[]) => {
    if (rows.length === straights) return finish(rows);
    for (let i = from; i < windows.length; i++) {
      const kinds = windows[i].filter(kind => counts[kind] > 0);
      if (kinds.length < 2) continue;
      kinds.forEach(kind => { counts[kind]--; });
      search(i, [...rows, { kinds, missing: SIZE - kinds.length }]);
      kinds.forEach(kind => { counts[kind]++; });
    }
    // or only one card so far, whichever it is
    finish([...rows, ...Array.from({ length: straights - rows.length }, () => ({ kinds: [], missing: SIZE - 1 }))]);
  };
  search(0, []);
  return best;
}

const distanceOf = (cards: CardId[], need: Need) => {
  const { counts, jokers } = count(cards);
  return nearest(counts, jokers, need).distance;
};

/** How many of the cards that nobody has shown yet would bring the sets closer. */
function helpers(cards: CardId[], need: Need, decks: number, shown: Counts) {
  const { counts, jokers } = count(cards);
  const { distance } = nearest(counts, jokers, need);
  let found = 0;
  for (let kind = 0; kind < KINDS; kind++) {
    const left = decks - counts[kind] - shown[kind];
    if (left <= 0) continue;
    counts[kind]++;
    if (nearest(counts, jokers, need).distance < distance) found += left;
    counts[kind]--;
  }
  return found;
}

/** The required sets from these cards, each with whatever else fits, and more sets if there are any. Null if it isn't enough. */
export function setsFrom(cards: CardId[], need: Need): CardId[][] | null {
  const { counts, jokers } = count(cards);
  const { distance, groups } = nearest(counts, jokers, need);
  if (distance > 0) return null;
  const left = [...cards];
  const take = (matches: (card: CardId) => boolean) => left.splice(left.findIndex(matches), 1)[0];
  const sets = groups.map(({ kinds }) => kinds.map(kind => take(card => kindOf(card) === kind)));
  sets.forEach((set, i) => { if (groups[i].missing > 0) set.push(take(isJoker)); });
  const more = extraSet(left);
  if (more) sets.push(more);
  // jokers last, as they fit almost anywhere
  for (const card of [...left].sort((a, b) => Number(isJoker(a)) - Number(isJoker(b)))) {
    const set = sets.find(other => {
      const [now] = readings(other);
      return readings([...other, card]).some(meld => meld.kind === now.kind);
    });
    if (set) set.push(left.splice(left.indexOf(card), 1)[0]);
  }
  return sets;
}

/** One more set among cards that aren't needed, taken out of them. */
function extraSet(left: CardId[]): CardId[] | null {
  for (const need of [{ trios: 1, straights: 0 }, { trios: 0, straights: 1 }]) {
    const { counts, jokers } = count(left);
    const { distance, groups: [group] } = nearest(counts, jokers, need);
    if (distance > 0) continue;
    const set = group.kinds.map(kind => left.splice(left.findIndex(card => kindOf(card) === kind), 1)[0]);
    if (group.missing > 0) set.push(left.splice(left.findIndex(isJoker), 1)[0]);
    return set;
  }
  return null;
}

const fitsTable = ({ table }: GameView, card: CardId) => table.find(({ meld }) => placements(meld, card).length > 0);

export const chinasoBot: Bot<Game, PlayerAction> = (game, you) => {
  const view = viewFor(game, you, 0);
  const { turn, offer, cards } = view;
  const me = view.players.find(player => player.id === you)!;
  if (view.phase === 'scores') return me.ready ? null : { type: 'ready', hand: view.hand.number };
  if (view.phase !== 'playing') return null;
  const need = HANDS[view.hand.number - 1];
  const helps = (card: CardId) => (me.down
    ? fitsTable(view, card) !== undefined || extraSet([...cards, card]) !== null
    : isJoker(card) || distanceOf([...cards, card], need) < distanceOf(cards, need));

  if (view.undo && view.undo.remainingMs !== null) return view.undo.waitingFor.includes(you) ? { type: 'answerUndo', undo: view.undo.id, agree: true } : null;
  if (offer?.canClaim && offer.answer === null) return { type: 'claim', offer: offer.id, want: helps(offer.card) };
  if (turn.seat !== you) return null;
  const at = { turn: turn.id, step: turn.step };
  if (!turn.hasDrawn) {
    const canTake = view.canTakeDiscard && view.topDiscard !== null;
    if (canTake && (!view.canDrawFromDeck || helps(view.topDiscard!))) return { type: 'draw', ...at, from: 'discard' };
    return view.canDrawFromDeck ? { type: 'draw', ...at, from: 'deck' } : null;
  }

  // the last card may only go once nobody can claim the discard any more
  const mayEmpty = offer === null;
  const asAction = (sets: CardId[][]): PlayerAction => ({ type: 'layDown', ...at, sets: sets.map(set => ({ cards: set, end: 'high' })) });
  if (!me.down) {
    const sets = setsFrom(cards, need);
    if (sets) return sets.flat().length < cards.length || mayEmpty ? asAction(sets) : null;
  } else {
    if (cards.length > 1 || mayEmpty) {
      const more = extraSet([...cards]);
      if (more && (more.length < cards.length || mayEmpty)) return asAction([more]);
      for (const card of [...cards].sort((a, b) => points(b) - points(a))) {
        const set = fitsTable(view, card);
        if (set) return { type: 'play', ...at, card, set: set.id, end: placements(set.meld, card)[0].end };
      }
    }
  }
  if (!mayEmpty) return null;

  const mayGo = cards.filter(card => card !== turn.keep);
  const loose = mayGo.filter(card => !isJoker(card));
  const pool = loose.length > 0 ? loose : mayGo;
  const without = (card: CardId) => cards.filter(other => other !== card);
  if (me.down) return { type: 'discard', ...at, card: cheapestDiscard(cards, pool) };
  // whatever keeps the sets closest, then what leaves the most chances, then the fewest points
  const shown = count([...view.table.flatMap(({ meld }) => meld.cards), ...(view.topDiscard === null ? [] : [view.topDiscard])]).counts;
  const rated = pool.map(card => ({ card, distance: distanceOf(without(card), need) }));
  const closest = Math.min(...rated.map(({ distance }) => distance));
  const equal = rated.filter(({ distance }) => distance === closest).map(({ card }) => ({ card, chances: helpers(without(card), need, view.hand.decks, shown) }));
  const most = Math.max(...equal.map(({ chances }) => chances));
  return { type: 'discard', ...at, card: cheapestDiscard(cards, equal.filter(({ chances }) => chances === most).map(({ card }) => card)) };
};
