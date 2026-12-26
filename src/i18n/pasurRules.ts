import type { Language } from './format';

export const pasurRules: Record<Language, { id: string; title: string; points: string[] }[]> = {
  en: [
    { id: 'pasurGoal', title: 'The goal', points: [
      'Take cards from the table with the cards in your hand. Some of them are worth points. The first with 62 points wins the game, or with 51 or 104 if the host chose that.',
      'If several reach that in the same hand, the highest wins. If they are equal, you play another hand.',
    ] },
    { id: 'pasurDeal', title: 'Dealing', points: [
      'Everyone gets four cards, and four lie face up on the table. There is never a jack among those.',
      'When all hands are empty, everyone gets four new cards, until there are none left. Nothing more is put on the table.',
      'The game goes anticlockwise. The app picks who begins, and in the next hand it is the turn of the next player.',
    ] },
    { id: 'pasurTake', title: 'Taking cards', points: [
      'To play a card, pull it to the middle of the table, or tap it and then the button.',
      'Play one card. An ace to a 10 takes one or more cards that make 11 together with it. The ace counts as 1.',
      'A king takes one king, and a queen takes one queen.',
      'A jack takes everything on the table but kings and queens.',
      'If your card can take something, it must. If there is more than one way, you choose. If it takes nothing, it stays on the table.',
      'After the last card of the hand, whatever is left on the table goes to whoever took cards last.',
    ] },
    { id: 'pasurSur', title: 'Sur', points: [
      'If you take everything on the table, that is a sur, for 5 points.',
      'With a jack it isn\'t, except when the jack takes just one jack. That counts as two surs, for 10 points.',
      'If someone else has surs, each new one first cancels one of theirs. So only one side can have any.',
      'There are no surs in the last deal.',
    ] },
    { id: 'pasurPoints', title: 'Points', points: [
      'The most clubs give 7 points, and nobody else gets any for clubs.',
      'The 10 of diamonds gives 3 points, and the 2 of clubs gives 2. Every ace and every jack gives 1.',
      'That makes 20 points in every hand, and the surs on top.',
    ] },
    { id: 'pasurPlayers', title: 'With three or four players', points: [
      'Four players make two teams, who sit opposite each other and collect together.',
      'With three, everyone plays alone. If two are equal with the most clubs, the third gets the 7 points.',
    ] },
    { id: 'pasurAway', title: 'If someone is away', points: [
      'The game waits 30 seconds for an offline player. After that, the app plays for them until they are back.',
      'If all the others are offline at once, the host decides how long to wait.',
      'If someone leaves for good, the app plays their cards until the end of the game. When only one player is left, the game is over.',
    ] },
  ],
  fa: [
    { id: 'pasurGoal', title: 'هدف بازی', points: [
      'با کارت‌های دستت از زمین کارت جمع کن. بعضی کارت‌ها امتیاز دارد. هر کس زودتر به ۶۲ امتیاز برسد برندهٔ بازی است؛ یا ۵۱ یا ۱۰۴، اگر میزبان آن را انتخاب کرده باشد.',
      'اگر چند نفر در یک دور به آن برسند، بالاترین امتیاز می‌برد. اگر مساوی باشند، یک دور دیگر بازی می‌کنید.',
    ] },
    { id: 'pasurDeal', title: 'پخش کارت', points: [
      'هر کس چهار کارت می‌گیرد و چهار کارت رو روی زمین چیده می‌شود. هیچ‌وقت بین آن‌ها سرباز نیست.',
      'وقتی دست همه خالی شد، هر کس چهار کارت تازه می‌گیرد، تا وقتی کارت‌ها تمام شود. دیگر کارتی به زمین اضافه نمی‌شود.',
      'بازی پادساعت‌گرد می‌چرخد. برنامه انتخاب می‌کند چه کسی شروع کند، و دور بعد نوبت نفر بعدی است.',
    ] },
    { id: 'pasurTake', title: 'جمع کردن کارت', points: [
      'برای بازی کردن یک کارت، آن را به وسط میز بکش، یا رویش بزن و بعد دکمه را بزن.',
      'یک کارت بازی کن. آس تا ۱۰ یک یا چند کارت را جمع می‌کند که با آن ۱۱ شوند. آس ۱ حساب می‌شود.',
      'شاه یک شاه را جمع می‌کند و بی‌بی یک بی‌بی را.',
      'سرباز همهٔ کارت‌های زمین را جمع می‌کند، به جز شاه و بی‌بی.',
      'اگر کارتت بتواند جمع کند، باید جمع کند. اگر چند راه باشد، انتخاب با توست. اگر چیزی جمع نکند، روی زمین می‌ماند.',
      'بعد از آخرین کارت دور، هر چه روی زمین مانده به کسی می‌رسد که آخرین بار کارت جمع کرده است.',
    ] },
    { id: 'pasurSur', title: 'سور', points: [
      'اگر همهٔ زمین را جمع کنی سور زده‌ای و ۵ امتیاز دارد.',
      'با سرباز سور نیست، مگر وقتی سرباز فقط یک سرباز را جمع کند. آن دو سور حساب می‌شود، یعنی ۱۰ امتیاز.',
      'اگر کس دیگری سور داشته باشد، هر سور تازه اول یکی از سورهای او را باطل می‌کند. پس فقط یک طرف می‌تواند سور داشته باشد.',
      'در پخش آخر سور نیست.',
    ] },
    { id: 'pasurPoints', title: 'امتیازها', points: [
      'هر کس بیشترین گشنیز را داشته باشد ۷ امتیاز می‌گیرد و بقیه برای گشنیز امتیازی نمی‌گیرند.',
      '۱۰ خشت ۳ امتیاز دارد و ۲ گشنیز ۲ امتیاز. هر آس و هر سرباز ۱ امتیاز دارد.',
      'پس هر دور ۲۰ امتیاز دارد، و سورها هم به آن اضافه می‌شود.',
    ] },
    { id: 'pasurPlayers', title: 'سه یا چهار نفره', points: [
      'چهار نفر دو تیم می‌شوند. یارها روبه‌روی هم می‌نشینند و با هم جمع می‌کنند.',
      'در بازی سه نفره هر کس برای خودش بازی می‌کند. اگر دو نفر با بیشترین گشنیز مساوی باشند، ۷ امتیاز به نفر سوم می‌رسد.',
    ] },
    { id: 'pasurAway', title: 'اگر کسی نباشد', points: [
      'بازی ۳۰ ثانیه منتظر بازیکن آفلاین می‌ماند. بعد برنامه به جایش بازی می‌کند تا برگردد.',
      'اگر همهٔ بقیه با هم آفلاین شوند، میزبان تصمیم می‌گیرد چقدر صبر کند.',
      'اگر کسی برای همیشه برود، برنامه تا آخر بازی به جایش بازی می‌کند. وقتی فقط یک بازیکن بماند، بازی تمام است.',
    ] },
  ],
};

/** Under the pictures in the rules. */
export const pasurExamples: Record<Language, Record<'eleven' | 'three' | 'king' | 'jack' | 'most' | 'each' | 'sur' | 'jackSur' | 'takes', string>> = {
  en: { eleven: '7 + 4 = 11', three: '5 + 3 + 2 + 1 = 11', king: 'One king for a king', jack: 'All but the queen', most: 'Most clubs', each: 'Each', sur: 'Sur: {n} points', jackSur: 'Jack takes jack: {n} points', takes: 'takes' },
  fa: { eleven: '۷ + ۴ = ۱۱', three: '۵ + ۳ + ۲ + ۱ = ۱۱', king: 'یک شاه برای شاه', jack: 'همه به جز بی‌بی', most: 'بیشترین گشنیز', each: 'هر کدام', sur: 'سور: {n} امتیاز', jackSur: 'سرباز روی سرباز: {n} امتیاز', takes: 'جمع می‌کند' },
};
/** What is on the table, which card is played, and what it takes. */
export const exampleTakes = [
  ['eleven', '7S', '4H 9D', '4H'], ['three', '5H', '3C 2D AS', '3C 2D AS'], ['king', 'KS', 'KD 6C', 'KD'], ['jack', 'JC', '8H 10D QS', '8H 10D'],
] as const;
export const exampleSurs = [['sur', '6D', '5S', 5], ['jackSur', 'JS', 'JH', 10]] as const;
