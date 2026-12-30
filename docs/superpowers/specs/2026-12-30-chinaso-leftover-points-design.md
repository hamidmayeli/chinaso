# Chinaso: leftover sets are free, cards are shown, own folder

Approved in the chat.

**Why:** nobody should be punished for good cards that they had no time to lay down, and everyone wants to see what the others held.

- **Points:** at the end of a hand, cards that form a three-of-a-kind or a straight (3 or more cards, the same definition as on the table)
  don't count. The app finds the split that leaves the fewest points; nobody groups anything.
  - `2H 2D 2S AH` is 20. `2H 2D 2S AH 3H` is 4: ace, 2 and 3 of hearts are a straight, and two 2s are left. `2H 3H 4H 5H 6H` is 0.
  - A joker may complete such a set, at most one in each. A joker that is left counts 50.
  - It doesn't matter whether the player has laid down, or which sets the hand requires. It also goes for a hand that nobody wins.
  - A chinaso doubles what is left. Cards that would only fit a set on the table count.
- **Score screen:** each player's cards under their name, sets grouped, then the cards that count. Only for the hand that just ended.
  Nobody's cards are shown when a game stops in the middle of a hand because everyone else left.
- **Bots** discard by the new points. **"How to play"** explains it in English and Farsi.
- **Folders:** `src/games/chinaso` and `src/pages/chinaso`, like the other games. Cards and dealing, which all games use, go to `src/games`.
  Shared screens stay in `src/pages/game`. No change in behaviour, in a commit of its own.

**Approaches:** the exact best split, by trying every set for one card at a time and remembering positions already seen (chosen);
taking the biggest set first (simpler, but wrong when sets compete for a card); letting players group (slow, and people make mistakes).

**Kept as is:** a game saved on an old score screen keeps its points, and shows no cards. `PROTOCOL` and the saved version stay.
