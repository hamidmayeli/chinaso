import type { Language } from './format';

export const shelemRules: Record<Language, { id: string; title: string; points: string[] }[]> = {
  en: [
    { id: 'shelemGoal', title: 'The goal', points: [
      'Before each hand, you bid on how many points you will take. Whoever bids the most names the trumps, and has to keep that promise.',
      'The first to 1165 points wins the game, or to 505 in a short one. Whoever falls that far below zero ends the game too, and the highest wins.',
      'Four players make two teams, who sit opposite each other and count together.',
    ] },
    { id: 'shelemValues', title: 'What counts', points: [
      'Aces and tens are worth 10 points, and fives are worth 5. Every trick is worth 5 more.',
      'With the cards put aside, that makes 165 points in a hand.',
    ] },
    { id: 'shelemBids', title: 'Bidding', points: [
      'Everyone gets 12 cards, and 4 lie face down in the middle.',
      'Bids start at 100, and each one must be higher, in steps of 5. Whoever passes is out until the next hand.',
      'The highest bid is a shelem: the promise to take every trick.',
      'If everyone passes, new cards are dealt.',
    ] },
    { id: 'shelemAside', title: 'Trumps, and cards put aside', points: [
      'The highest bidder takes the 4 cards from the middle, names the trumps, and puts any 4 cards aside.',
      'Those cards count for the bidder\'s side, as a trick of their own. Nobody else sees them.',
    ] },
    { id: 'shelemTricks', title: 'Tricks', points: [
      'To play a card, pull it to the middle of the table, or tap it and then the button.',
      'The highest bidder plays the first card, and the game goes anticlockwise.',
      'If you have the suit that was led, you must play it. If not, you may play any card.',
      'The highest trump takes the trick. Without trumps, it is the highest card of the suit that was led. The ace is the highest, the 2 the lowest.',
    ] },
    { id: 'shelemScore', title: 'The score', points: [
      'If the bidder\'s side keeps the promise, they get what they bid, not more. If not, they lose as much.',
      'If the others have more than half of the points, the bidder\'s side loses double.',
      'The others always get the points they took. But if they take no trick at all, they lose 165.',
      'A shelem gives 330 points and costs the others 330. If it fails, the bidder\'s side loses 165 and the others get 165. The hand ends with the first trick they lose.',
    ] },
    { id: 'shelemThree', title: 'With three players', points: [
      'Everyone plays alone. The 2 of clubs is left out, everyone gets 15 cards, and 6 lie in the middle.',
      'The cards put aside count as two tricks, so there are 185 points in a hand. Bids start at 110, and a shelem is worth twice 185.',
    ] },
    { id: 'shelemTwo', title: 'With two players', points: [
      'Each player gets 12 cards, 4 lie in the middle, and three piles of four lie in front of each player. Those piles take the place of a partner, so everything counts as with four.',
      'Bidding, trumps and the cards put aside work as with four. The first card of the hand must be a trump.',
      'Every trick has four cards: one from the leader\'s hand, one from the other hand, and then one from the leader\'s piles and one from the other\'s piles.',
      'The top cards of the piles are turned up once both hands have played for the first time. Only those top cards can be played, and they must follow suit too, if one of them can.',
      'Whoever takes the trick, with either card, leads the next one from their hand.',
    ] },
    { id: 'shelemAway', title: 'If someone is away', points: [
      'The game waits 30 seconds for an offline player. After that, the app plays for them until they are back. It never bids.',
      'If all the others are offline at once, the host decides how long to wait.',
      'If someone leaves for good, the app plays their cards until the end of the game. When only one player is left, the game is over.',
    ] },
  ],
  fa: [
    { id: 'shelemGoal', title: 'هدف بازی', points: [
      'پیش از هر دور می‌خوانی که چند امتیاز می‌گیری. هر کس بیشتر بخواند حکم را تعیین می‌کند و باید به قولش برسد.',
      'هر کس زودتر به ۱۱۶۵ امتیاز برسد برنده است؛ در بازی کوتاه ۵۰۵. اگر کسی همین‌قدر زیر صفر برود هم بازی تمام است و بالاترین امتیاز می‌برد.',
      'چهار نفر دو تیم می‌شوند. یارها روبه‌روی هم می‌نشینند و امتیازشان یکی است.',
    ] },
    { id: 'shelemValues', title: 'چه چیزی امتیاز دارد', points: [
      'هر آس و هر ده ۱۰ امتیاز دارد و هر پنج ۵ امتیاز. هر دست هم ۵ امتیاز دارد.',
      'با کارت‌هایی که کنار گذاشته می‌شود، هر دور ۱۶۵ امتیاز دارد.',
    ] },
    { id: 'shelemBids', title: 'خواندن', points: [
      'هر کس ۱۲ کارت می‌گیرد و ۴ کارت بسته وسط زمین می‌ماند.',
      'خواندن از ۱۰۰ شروع می‌شود و هر بار باید بیشتر باشد، پنج تا پنج تا. هر کس پاس بدهد تا دور بعد دیگر نمی‌خواند.',
      'بالاتر از همه شلم است: قول می‌دهی همهٔ دست‌ها را ببری.',
      'اگر همه پاس بدهند، کارت‌ها دوباره پخش می‌شود.',
    ] },
    { id: 'shelemAside', title: 'حکم و کارت‌های کنار', points: [
      'هر کس بیشتر خوانده باشد ۴ کارت وسط را برمی‌دارد، حکم را تعیین می‌کند و ۴ کارت دلخواه کنار می‌گذارد.',
      'آن کارت‌ها برای طرف خودش حساب می‌شود، مثل یک دست جدا. کس دیگری آن‌ها را نمی‌بیند.',
    ] },
    { id: 'shelemTricks', title: 'دست‌ها', points: [
      'برای بازی کردن یک کارت، آن را به وسط میز بکش، یا رویش بزن و بعد دکمه را بزن.',
      'کارت اول را کسی بازی می‌کند که بیشتر خوانده است. بازی پادساعت‌گرد می‌چرخد.',
      'اگر از خالی که زمین آمده داری، باید همان را بازی کنی. اگر نداری، هر کارتی می‌توانی بازی کنی.',
      'بالاترین حکم دست را می‌برد. اگر حکمی نباشد، بالاترین کارت خالی که زمین آمده می‌برد. آس از همه بالاتر و ۲ از همه پایین‌تر است.',
    ] },
    { id: 'shelemScore', title: 'امتیازها', points: [
      'اگر طرفی که خوانده به قولش برسد، همان را که خوانده می‌گیرد، نه بیشتر. اگر نرسد، همان‌قدر از دست می‌دهد.',
      'اگر بقیه بیشتر از نصف امتیازها را گرفته باشند، دو برابر از دست می‌دهد.',
      'بقیه همیشه امتیازی را که گرفته‌اند می‌گیرند. ولی اگر هیچ دستی نبرند، ۱۶۵ امتیاز از دست می‌دهند.',
      'شلم ۳۳۰ امتیاز دارد و بقیه ۳۳۰ امتیاز از دست می‌دهند. اگر نشود، طرفی که خوانده ۱۶۵ امتیاز از دست می‌دهد و بقیه ۱۶۵ امتیاز می‌گیرند. با اولین دستی که ببازد دور تمام می‌شود.',
    ] },
    { id: 'shelemThree', title: 'سه نفره', points: [
      'هر کس برای خودش بازی می‌کند. ۲ گشنیز کنار می‌رود، هر کس ۱۵ کارت می‌گیرد و ۶ کارت وسط می‌ماند.',
      'کارت‌های کنار دو دست حساب می‌شود، پس هر دور ۱۸۵ امتیاز دارد. خواندن از ۱۱۰ شروع می‌شود و شلم دو برابر ۱۸۵ امتیاز دارد.',
    ] },
    { id: 'shelemTwo', title: 'دو نفره', points: [
      'هر کس ۱۲ کارت می‌گیرد، ۴ کارت وسط می‌ماند و جلوی هر کس سه دستهٔ چهارتایی چیده می‌شود. این دسته‌ها، یعنی زمین تو، جای یار را می‌گیرد. پس همه چیز مثل چهار نفره حساب می‌شود.',
      'خواندن، حکم و کارت‌های کنار مثل چهار نفره است. کارت اول هر دور باید حکم باشد.',
      'هر دست چهار کارت دارد: یکی از دست کسی که شروع می‌کند، یکی از دست نفر دیگر، بعد یکی از زمین نفر اول و یکی از زمین نفر دیگر.',
      'کارت‌های رویی دسته‌ها وقتی رو می‌شود که هر دو نفر اولین کارت دستشان را بازی کرده باشند. فقط همین کارت‌های رویی را می‌شود بازی کرد، و اگر یکی از آن‌ها از خالی باشد که اول بازی شده، باید همان را بازی کنی.',
      'هر کس دست را ببرد، چه با کارت دستش و چه با زمینش، دست بعدی را از دست خودش شروع می‌کند.',
    ] },
    { id: 'shelemAway', title: 'اگر کسی نباشد', points: [
      'بازی ۳۰ ثانیه منتظر بازیکن آفلاین می‌ماند. بعد برنامه به جایش بازی می‌کند تا برگردد. برنامه هیچ‌وقت نمی‌خواند.',
      'اگر همهٔ بقیه با هم آفلاین شوند، میزبان تصمیم می‌گیرد چقدر صبر کند.',
      'اگر کسی برای همیشه برود، برنامه تا آخر بازی به جایش بازی می‌کند. وقتی فقط یک بازیکن بماند، بازی تمام است.',
    ] },
  ],
};

/** Under the pictures in the rules. */
export const shelemExamples: Record<Language, Record<'aces' | 'tens' | 'fives' | 'tricks' | 'aside' | 'first' | 'second' | 'third' | 'fourth' | 'bid' | 'takes' | 'gets' | 'others', string>> = {
  en: { aces: '4 aces', tens: '4 tens', fives: '4 fives', tricks: '12 tricks', aside: 'Put aside', bid: 'With a bid of {n}', first: '1. Your hand', second: '2. Their hand', third: '3. Your piles', fourth: '4. Their piles', takes: 'takes', gets: 'gets', others: 'the others' },
  fa: { aces: '۴ آس', tens: '۴ ده', fives: '۴ پنج', tricks: '۱۲ دست', aside: 'کنار', bid: 'با خواندن {n}', first: '۱. دست تو', second: '۲. دست او', third: '۳. زمین تو', fourth: '۴. زمین او', takes: 'گرفته', gets: 'امتیاز', others: 'بقیه' },
};
/** What happens to a bid: the points taken, what the bidder's side gets, and what the others get. */
export const exampleBid = 120;
export const exampleScores = [[130, 120, 35], [110, -120, 55], [75, -240, 90]] as const;
