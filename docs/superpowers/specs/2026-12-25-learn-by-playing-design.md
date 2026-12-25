# Pictures in the help, and lessons

So that a new player can join a game without someone explaining it at the table.

## Pictures in the help

Drawn with the game's own cards, on the rules page and in the menu's rules: right and wrong sets, an example of every hand, who may take a discard first, swapping a joker, a chinaso, and what cards are worth. During a game, tapping what the hand requires shows its example.

## Lessons

Eight short ones, behind "Learn by playing" on the home page and the rules page: draw or take, group, lay down, add to a set, swap a joker, discard, ask for a discard, chinaso. Any lesson can be done again or skipped. New visitors see an invitation that they can put away.

- A lesson is the real table and the real rules with prepared cards, without a room or a connection. `src/tutorial/lessons.ts` says what to do next, given the game and the picked cards; `Lesson.tsx` shows it and highlights what to tap.
- A move that is not the lesson's gets a hint and is not played.
- A lesson never touches a saved game, or how a player arranged their hand. So it is not offered during a game, where it would also take the host away.

## Approaches

- *Short separate lessons (chosen by the user)*: easy to repeat, and rare moves always come up.
- *One guided practice hand*: closer to a real game, but longer.
- For both: the real table rather than pictures of it, so that lessons can't become outdated.
