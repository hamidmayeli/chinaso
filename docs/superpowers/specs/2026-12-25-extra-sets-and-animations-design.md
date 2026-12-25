# Extra sets, animations and connection help

Asked for after playing the first version.

## What changes

1. **Extra sets.** You need the hand's required sets to lay down for the first time, but may lay down more sets of either kind with them, and on any later turn of yours. This is a house rule: the original forbids it. A chinaso stays the same: going out in the turn of your first lay-down, before anyone else laid down.
2. **Your turn.** A banner crosses the screen, and the deck and the discard light up. The highlight slides from one player to the next.
3. **Moving cards.** A drawn or taken card flies to its place in the hand and stays marked until you play. Other players' cards fly between their name and the piles. A changed set on the table flashes.
4. **Connection help.** A checklist when joining fails or takes more than 10 seconds, and behind "Someone can't join?" for the host. Private Relay on the host's iPhone comes first, as that was seen in practice.

## Limits

- Other players' cards from the deck only ever show their back. Animations use the events that every phone already gets; nothing new is sent.
- With reduced motion, nothing moves; the marks stay.
- An animation never delays or blocks a tap.

## Approaches

- *Animations from the event list (chosen):* one hook measures where cards were and are, and moves a copy. The screens stay as they are.
- *An animation library:* more weight for four movements.
- *New messages for animations:* more protocol, and a risk of leaking cards.
