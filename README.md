# chinaso

Card games for people in the same room, each on their own phone. In English and Farsi:

- [Chinaso](https://markgutierrez.com/chinaso/), for 2 to 10 players
- [Hokm](https://officialgamerules.org/game-rules/hokm/), for 2 to 4 players
- [Shelem](https://gamingrooms.net/blog/en/shelem-rules), for 2 to 4 players, and [the version for two](https://fa.wikipedia.org/wiki/شلم_(بازی))
- [Pasur](https://playpasur.com/rules), for 2 to 4 players, with a few rules from [Wikipedia](https://fa.wikipedia.org/wiki/چهاربرگ)

One person opens a room, picks the game and plays along. The others scan the QR code, with their phone's camera or in the app, or type the 9-digit room code. There are no accounts and there is no server of our own: the game runs in the host's browser, and the phones talk to it directly over WebRTC. The public [PeerJS](https://peerjs.com/) service only helps them find each other.

Anyone can also play alone against bots, without internet once the app has been opened, and the host can fill empty seats in a room with bots.

## Development

```sh
pnpm install
pnpm dev      # http://localhost:5173
pnpm test
pnpm lint
pnpm build    # type check, then build into dist/
```

To try it on one computer, open the host in one browser and join from a private window. Two tabs of the same browser share their storage, so they count as the same player.

Phones on the same network can open the dev server by its IP address, but installing the app, keeping the screen on and scanning in the app only work over HTTPS.

## How it works

| Folder | What is in it |
| --- | --- |
| `src/games/chinaso` | The rules of Chinaso as pure functions. `engine.ts` applies an action to the game or refuses it, `view.ts` makes what one player may see, `leftover.ts` finds the sets that are free at the end of a hand, `layout.ts` is how a player arranged their hand. |
| `src/games` | All games, each in its own folder. `cards.ts` and `deal.ts` are the cards and the dealing, `rules.ts` is what every game offers to the room, `registry.ts` lists them, `table.ts` and `tricks.ts` are what the games other than Chinaso have in common. To add a game, add it there and in `src/pages/screens.tsx`; the compiler names the rest. |
| `src/games/bots.ts` | The bots, one for each game, in `bot.ts` of that game. A bot decides from what a player in its seat may know: it never looks at other hands or the deck. For the card games it imagines many possible deals, plays each of them out quickly, and picks the move that does best on average. |
| `src/multiplayer` | `hostSession.ts` owns the game and the players, `guestSession.ts` is the other phones. `transport.ts` is the only file that knows PeerJS; tests replace it with `src/test/fakeNetwork.ts`. |
| `src/pages`, `src/components` | The screens. Host and guests use the same ones. |
| `src/tutorial` | "Learn by playing": short lessons on the real table and the real rules, with prepared cards and no room. `lessons.ts` says what each lesson asks for and allows. |
| `src/i18n` | All texts, in English and Farsi. |

- **Only the host's phone knows the whole game.** Every player is sent their own view, without the other hands or the order of the deck. Someone who takes the host's phone apart could still see everything.
- **The game is saved on the host's phone after every change.** After a reload or a crash, "Resume your game" on the home page opens the same room again. Other phones keep trying for a while and then show "Try again".
- **A secret token gives a player their seat back** when they reload. If it is lost, they can ask for their seat, and the host decides.
- **An offline player is skipped** after 30 seconds, and removed at the third turn in a row. Nobody is skipped while the host has no guest online at all.
- Raise `PROTOCOL` in `protocol.ts` when older pages can no longer talk to newer ones, and `VERSION` in `savedGame.ts` when an old saved game can't be continued.

### House rules

- If more than one player wants a discard, the first one clockwise from the current player gets it. In the original, counting starts from the dealer.
- With the required sets on the table, a player may lay down more sets, at the same time or on a later turn. The original forbids this.
- Cards left in a hand that form a set are free when the hand ends, whether or not the hand requires that set. The app finds the split with the fewest points, and shows everyone's cards.
- Going out in one turn is a chinaso, also when the last card is discarded.
- 2 to 5 players use 2 decks, 6 to 8 use 3, and 9 or 10 use 4. Every deck has 2 jokers.

The rest is in the app under "How to play".

## Deploying to Cloudflare Pages

It is a static site, served from the root of its domain.

- Build command: `pnpm build`
- Output directory: `dist`
- Node.js version: from `.node-version`
- Custom domain: `cards.mayeli.uk`

Players get a new version from a button on the home page, never in the middle of a game.

The picture and text that apps show for a shared link are `public/preview.png` and the `og:` tags in `index.html`. The address of the picture is written out in full there, so change it if the domain changes.
