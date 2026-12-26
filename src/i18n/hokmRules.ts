import type { Language } from './format';

export const hokmRules: Record<Language, { id: string; title: string; points: string[] }[]> = {
  en: [
    { id: 'hokmGoal', title: 'The goal', points: [
      'Take seven tricks before the others do. That wins the hand, and hands win points. The first with 7 points wins the game, or with 3 or 5 if the host chose that.',
      'Four players make two teams. With two or three, everyone plays alone, and a few things are different: see below.',
    ] },
    { id: 'hokmSeats', title: 'The hakem and the trumps', points: [
      'Cards are turned up one by one. Whoever gets the first ace is the hakem.',
      'Everyone gets five cards. The hakem looks at theirs and names one suit as the trumps. Then the rest of the cards are dealt.',
      'The hakem plays the first card. The game goes anticlockwise.',
    ] },
    { id: 'hokmTricks', title: 'Tricks', points: [
      'To play a card, pull it to the middle of the table, or tap it and then the button.',
      'Everyone plays one card. If you have the suit that was led, you must play it. If not, you may play any card.',
      'The highest trump takes the trick. Without trumps, it is the highest card of the suit that was led. The ace is the highest, the 2 the lowest.',
      'Whoever takes the trick leads the next one.',
    ] },
    { id: 'hokmPoints', title: 'Points', points: [
      'Winning a hand gives 1 point.',
      'If the others have no trick at all, it is a kot, for 2 points. If that happens to the hakem\'s side, it gives 3.',
      'After winning, the hakem stays the hakem. Otherwise it is the turn of the next player.',
    ] },
    { id: 'hokmThree', title: 'With three players', points: [
      'The 2 of clubs is left out, so everyone gets 17 cards.',
      'The hand is over when nobody can catch up with the leader any more.',
      'If the two best end up with the same number of tricks, the third player wins the hand.',
    ] },
    { id: 'hokmTwo', title: 'With two players', points: [
      'After naming the trumps, the hakem throws away three of the five cards, and the other player two.',
      'Then you take turns picking. Look at the top card. If you keep it, the next one is thrown away. If you throw it away, you must take the next one.',
      'When both have 13 cards, the hakem leads.',
    ] },
    { id: 'hokmAway', title: 'If someone is away', points: [
      'The game waits 30 seconds for an offline player. After that, the app plays for them until they are back.',
      'If all the others are offline at once, the host decides how long to wait.',
      'If someone leaves for good, the app plays their cards until the end of the game. When only one player is left, the game is over.',
    ] },
  ],
  fa: [
    { id: 'hokmGoal', title: 'هدف بازی', points: [
      'زودتر از بقیه هفت دست ببر. با این کار آن دور را می‌بری و امتیاز می‌گیری. هر کس زودتر ۷ امتیاز بگیرد برندهٔ بازی است؛ یا ۳ یا ۵، اگر میزبان آن را انتخاب کرده باشد.',
      'چهار نفر دو تیم می‌شوند. در بازی دو یا سه نفره هر کس برای خودش بازی می‌کند و چند چیز فرق دارد که پایین‌تر آمده.',
    ] },
    { id: 'hokmSeats', title: 'حاکم و حکم', points: [
      'کارت‌ها یکی‌یکی رو می‌شود. اولین کسی که آس بگیرد حاکم است.',
      'هر کس پنج کارت می‌گیرد. حاکم کارت‌هایش را می‌بیند و یک خال را حکم می‌کند. بعد بقیهٔ کارت‌ها پخش می‌شود.',
      'کارت اول را حاکم بازی می‌کند. بازی پادساعت‌گرد می‌چرخد.',
    ] },
    { id: 'hokmTricks', title: 'دست‌ها', points: [
      'برای بازی کردن یک کارت، آن را به وسط میز بکش، یا رویش بزن و بعد دکمه را بزن.',
      'هر کس یک کارت بازی می‌کند. اگر از خالی که زمین آمده داری، باید همان را بازی کنی. اگر نداری، هر کارتی می‌توانی بازی کنی.',
      'بالاترین حکم دست را می‌برد. اگر حکمی نباشد، بالاترین کارت خالی که زمین آمده می‌برد. آس از همه بالاتر و ۲ از همه پایین‌تر است.',
      'هر کس دست را ببرد، دست بعدی را شروع می‌کند.',
    ] },
    { id: 'hokmPoints', title: 'امتیازها', points: [
      'بردن یک دور ۱ امتیاز دارد.',
      'اگر طرف مقابل هیچ دستی نبرده باشد، کُت شده و ۲ امتیاز دارد. اگر طرف حاکم کُت شود، ۳ امتیاز دارد.',
      'حاکم اگر ببرد، حاکم می‌ماند. وگرنه نوبت نفر بعدی است.',
    ] },
    { id: 'hokmThree', title: 'سه نفره', points: [
      '۲ گشنیز کنار می‌رود تا به هر کس ۱۷ کارت برسد.',
      'وقتی دیگر کسی نتواند به نفر اول برسد، دور تمام است.',
      'اگر دو نفر اول در آخر مساوی شوند، نفر سوم آن دور را می‌برد.',
    ] },
    { id: 'hokmTwo', title: 'دو نفره', points: [
      'بعد از حکم کردن، حاکم سه تا از پنج کارتش را کنار می‌گذارد و نفر دیگر دو تا.',
      'بعد به نوبت کارت برمی‌دارید. کارت رو را ببین. اگر نگهش داری، کارت بعدی کنار می‌رود. اگر کنار بگذاری، باید کارت بعدی را برداری.',
      'وقتی هر دو ۱۳ کارت داشته باشید، حاکم شروع می‌کند.',
    ] },
    { id: 'hokmAway', title: 'اگر کسی نباشد', points: [
      'بازی ۳۰ ثانیه منتظر بازیکن آفلاین می‌ماند. بعد برنامه به جایش بازی می‌کند تا برگردد.',
      'اگر همهٔ بقیه با هم آفلاین شوند، میزبان تصمیم می‌گیرد چقدر صبر کند.',
      'اگر کسی برای همیشه برود، برنامه تا آخر بازی به جایش بازی می‌کند. وقتی فقط یک بازیکن بماند، بازی تمام است.',
    ] },
  ],
};
/** Under the pictures in the rules. */
export const hokmExamples: Record<Language, Record<'highest' | 'trump' | 'otherSuit' | 'you' | 'partner' | 'opponent' | 'keep' | 'throw' | 'win' | 'kot' | 'hakemKot', string>> = {
  en: {
    highest: 'Hearts were led, and hearts are not trumps. The king is the highest heart.',
    trump: 'Clubs are trumps, so the 3 of clubs beats even the ace.',
    otherSuit: 'The ace of spades is neither the suit that was led nor a trump, so it can\'t win.',
    you: 'You', partner: 'Your partner', opponent: 'The other team',
    keep: 'Keep it, and the next one goes', throw: 'Throw it away, and the next one is yours',
    win: 'Seven tricks', kot: 'Kot', hakemKot: 'Kot against the hakem',
  },
  fa: {
    highest: 'دل زمین آمده و حکم دل نیست. شاه بالاترین دل است.',
    trump: 'حکم گشنیز است، پس ۳ گشنیز حتی از آس می‌برد.',
    otherSuit: 'آس پیک نه از خال زمین است و نه حکم، پس نمی‌تواند ببرد.',
    you: 'تو', partner: 'یار تو', opponent: 'تیم مقابل',
    keep: 'نگه داری، بعدی کنار می‌رود', throw: 'کنار بگذاری، بعدی مال توست',
    win: 'هفت دست', kot: 'کُت', hakemKot: 'حاکم‌کُت',
  },
};

/** The cards from left to right as they were played, each with the winner lit up. */
export const exampleTricks = [
  ['highest', 'hearts', '9H KH 4H JH', 'KH', 'spades'],
  ['trump', 'diamonds', '10D AD 3C 7D', '3C', 'clubs'],
  ['otherSuit', 'hearts', '5H AS 8H 2H', '8H', 'clubs'],
] as const;
