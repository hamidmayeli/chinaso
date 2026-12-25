# More games: implementation plan

**Goal:** Hokm, Shelem and Pasur in the same rooms as Chinaso.
**Architecture:** `src/games/<kind>` holds pure rules behind `Rules` (`src/games/rules.ts`); `src/games/registry.ts` lists them;
host session, protocol and saved game only use the registry. `src/pages/games.ts` maps a kind to its table, scores and options.
**Tech stack:** as before, no new dependencies.
**Spec:** `docs/superpowers/specs/2026-12-25-more-games-design.md`
**Execution:** native, in this session; an independent review after each game, fixes, and another review (the user's standing wish).

## Global constraints
- No hidden card in any view. No secret token to other phones. Texts in `en` and `fa`, digits localised, RTL.
- 360x560 to 480 px wide; tap targets 44 px where possible; `prefers-reduced-motion` respected.
- Saved Chinaso games (version 1) still open. `PROTOCOL` goes to 3.

## Review focus
1. A player who is offline, comes back, leaves, or is removed at every stage (trump, throwing away, drawing, mid-trick, scores).
2. The host's phone sleeps or reloads while a finished trick is lying on the table.
3. Switching games in the lobby with too many players, and after a finished game.
4. A guest on an old version, or a late action meant for the previous trick or game.
5. 17 cards in the hand on a 360 px wide screen.

## Tasks
- [ ] 1. **Games behind an interface.** `Rules<G,O,A,V>`: `players {min,max}`, `defaultOptions`, `start`, `apply`, `viewFor`, `turn`,
  `deadline`, `parse`. Chinaso adapted; `kind` in RoomView, SavedGame (version 1 is read as Chinaso) and protocol.
  Tests: all existing ones; a version 1 save opens; `setKind` keeps players and is refused during a game; start refused above `max`.
- [ ] 2. **Hokm rules** in `src/games/hokm` on `src/games/tricks.ts`. Tests: dealing for 2/3/4, following suit, trick winner, end of hand
  (7-4-4, 8-3-1, 7-7-3, 6-6-5), kot 2 and 3, next hakem, views leak nothing, auto play, whole random games for 2/3/4.
- [ ] 3. **Choosing a game**: picker, lobby per game with teams, table colours, rules and learn pages per game.
- [ ] 4. **Hokm table**: seats, trick, hand, trump choice, two-player drawing, scores, court cards, animations, sounds, celebration.
- [ ] 5. **Hokm lessons.** 6. Browser run with 2, 3 and 4 phones; review; fix; review again.
- [ ] 7. **Shelem** (same steps). - [ ] 8. **Pasur** (same steps).
