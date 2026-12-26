# Bots

Approved in the chat: "Play with bots" on the home page, without internet, and "Add a bot" in the lobby of any room. One good level first.

- A bot is a player of the room (`isBot`), always online, whose moves are made on the host's phone. It has no token to come back with.
- **Fair:** `src/games/*/bot.ts` decides from the player's own view and from what everybody saw (cards played, who couldn't follow suit).
  Tests swap all hidden cards and expect the same move.
- **Hokm, Shelem, Pasur:** the hidden cards are dealt at random many times, each move is played out with simple rules, and the
  best average wins. Shelem bids what it would take in most of those deals.
- **Chinaso:** counts how many cards are missing for the sets of this hand, and then how many cards would help.
- **Pace:** about a second before every move. Everything that waits for bots (claims, the next hand) is answered at once.
- **Alone:** such a game has no room, so it needs no connection. It is saved and resumed like any other.
- In a full lobby, someone who joins takes the place of the last bot.
- Not included: levels, and bots that take over from someone who left Chinaso.
