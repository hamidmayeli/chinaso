# More games: Hokm, Shelem and Pasur

**Why:** the same people, in the same room, want more than Chinaso. One app, one room, four games.

**Goals:** the host picks the game, in the lobby and between games; guests join as before and only see which game it is.
Every game is for 2, 3 or 4 players, in English and Farsi, with its own table colour, animations, sounds, celebrations,
illustrated rules and short lessons. Chinaso and saved Chinaso games keep working.

**Not goals:** players against the computer, accounts, scores over several evenings, watching a game.

## Approaches

1. **Games as modules behind one interface (picked).** The room code (connection, seats, saving, going offline) knows only the interface.
2. One engine that all games configure. Chinaso and Pasur have nothing in common with trick games, so it would be all exceptions.
3. A separate app per game. Everyone would have to install four apps, and the room code would exist four times.

## Shared

- Chinaso goes clockwise, the new games anticlockwise, as on the rules pages. With four players, those opposite each other are a team.
- Nobody can be dropped from a team. An offline player is waited for 30 s; then the app plays an allowed card for them, and
  goes on doing so without waiting until they are back. If someone leaves or is removed, the app plays for them until the end.
- The host's phone checks every move. Nobody is ever sent other hands, the stock, or what was put aside.
- A room with more players than the game allows can't start; the host picks another game or removes someone.

## Hokm (pagat.com, lovecardgames.com)

- First hakem: cards are turned up one by one until an ace. Ace is high.
- Everyone gets five cards; the hakem names trump from those; the rest is dealt. The others only see their cards after that.
- The hakem leads. Follow suit if possible; the highest trump wins, or else the highest card of the suit led.
- **4 players:** 13 cards; the first team with 7 tricks wins the hand.
- **3 players:** without the 2 of clubs, 17 cards, no teams. The hand ends when nobody can equal the leader any more.
  If the two best are equal at the end, the third player wins it.
- **2 players:** after trump, the hakem throws away 3 cards and the other 2. Then they take turns, the hakem first: look at the
  top card and keep it (the next one is thrown away) or throw it away (and keep the next one), until both have 13. 7 tricks win.
- 1 point for a hand; 2 for a kot (the first 7 tricks and none for anyone else); 3 for a kot against the hakem.
- The hakem stays after winning; otherwise the next player anticlockwise takes over. First to 7 points (or 5, or 3).

## Shelem (gamingrooms.net; 3 players from catsatcards.com)

- 12 cards each and 4 aside. Bids from 100 to 165 in fives, or "Shelem"; passing is final. If all pass, a new deal.
- The highest bidder takes the 4 cards, names trump, puts 4 aside, and leads. Tricks as in Hokm.
- Ace 10, ten 10, five 5, each trick 5, and the cards put aside count as a trick: 165 in all.
- Made: the bid. Failed: minus the bid, or double if the others have 85 or more. The others always get what they took.
  Shelem: +330 and -330, or -165 and +165. All tricks without having said so: the bid, and -165.
- To 1165, or 505 for a short game.
- **3 players:** without the 2 of clubs, 15 cards each and 6 aside. Bids from 110 to 185.
- **2 players** (fa.wikipedia.org): 12 cards each, 4 aside, and three piles of four in front of each that play the partner's part.
  A trick: leader's hand, other hand, leader's piles, other piles. Only top cards, turned up after the first two cards. The first
  lead is a trump; the winner leads from the hand. The next pile card is turned up at once (the page doesn't say).

## Pasur (playpasur.com; 3 and 4 players from pagat.com)

From the user's Persian Wikipedia page (چهاربرگ), which goes before the lines below:
- A number takes at most three cards. Only a jack takes more.
- A "sur with a jack" is 10 points. It is read as a jack that takes a lone jack, and counts as two surs, also for cancelling. Any other sweep with a jack is still no sur.
- The long game goes to 104, not 101.
- Left out, as they contradict playing up to a target: "the lowest wins" and "minus 100". The open variant is left out too.


- 4 cards each and 4 on the table; new cards until the deck is empty.
- A number card takes cards that make 11 with it; a king a king, a queen a queen, a jack everything but kings and queens.
  Taking is compulsory; which cards is the player's choice.
- 7 clubs or more 7 points, ten of diamonds 3, two of clubs 2, each ace and jack 1, each sur 5. Surs cancel each other.
  No sur with a jack or in the last deal. First to 62.
- **3 players:** if two tie for clubs, the third gets the 7 points. **4 players:** teams.

## Left to the builder

File layout, drawing of the court cards, sounds, exact timing of animations.
