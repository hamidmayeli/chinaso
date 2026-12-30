# Chinaso leftover points: implementation plan

**Goal:** leftover sets cost nothing, everyone sees the leftover cards, and Chinaso has its own folder.
**Architecture:** `leftover()` is a pure function; `endHand` uses it and keeps its result in the hand, `viewFor` passes that on, the score screen draws it.
**Tech stack:** as before, no new dependencies.
**Spec:** `docs/superpowers/specs/2026-12-30-chinaso-leftover-points-design.md`
**Execution:** native, in this session, on branch `chinaso-leftover-points`; then an independent review of the branch.

## Global constraints
- No hidden card in any view before the hand is over. Texts in `en` and `fa`, digits localised, RTL. Screens from 360 px wide.
- Saved games still open. A view stays below 13,000 characters with 10 players.

## Review focus
1. A big hand (30 cards and more, several jokers) must not freeze the host's phone.
2. Two sets that compete for a card; a card held twice; an ace that is low in one split and high in another.
3. A score screen saved before this change, or sent by a host on an older version, has no cards to show.
4. A player who leaves during the hand or on the score screen.
5. Many cards on a 360 px screen.

## Tasks
- [x] 1. **Folders.** `git mv` and imports only. Check: all existing tests, types, lint, build.
- [x] 2. **Points.** `src/games/chinaso/leftover.ts`: `leftover(cards: CardId[]): { sets: CardId[][]; loose: CardId[]; points: number }`.
  Tests: the examples of the spec, jokers, aces, duplicates, against trying every split of small random hands, and time for big hands.
- [x] 3. **End of the hand.** `Hand.shown?: Record<Seat, { sets: CardId[][]; loose: CardId[] }>`, set in `endHand`; `GameView.shown` is that or null.
  Tests: points with and without a winner, doubled; null during play, after everyone else left, and for an old save.
- [x] 4. **Bots** keep the cards that leave the fewest points. Test: a bot doesn't break up three kings to get rid of a king.
- [x] 5. **Score screen and rules** in both languages. Tests: sets and counted cards are read out per player; no cards without `shown`.
