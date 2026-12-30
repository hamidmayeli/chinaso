import type { Language } from './format';

export type RulesSection = {
  id: 'goal' | 'sets' | 'turn' | 'discards' | 'jokers' | 'goingOut' | 'points' | 'away';
  title: string;
  points: string[];
};

export const rules: Record<Language, RulesSection[]> = {
  en: [
    { id: 'goal', title: 'The goal', points: [
      'There are seven hands. Whoever has the fewest points after the last one wins.',
      'An express game has five: it leaves out hands 4 and 5.',
      'Get rid of your cards early: the cards you still hold when someone goes out count against you, unless they form sets.',
    ] },
    { id: 'sets', title: 'Sets', points: [
      'A three-of-a-kind is three or more cards of the same rank, in any suits.',
      'A straight is three or more cards of one suit in a row. The ace is either low or high, so king, ace, 2 is not a straight.',
      'Each hand requires certain sets. You see them at the top of the screen.',
    ] },
    { id: 'turn', title: 'Your turn', points: [
      'Draw a card from the deck, or take the top discard.',
      'If you have all the sets of the hand, you can lay them down together. After that, you can add cards to any set on the table, also on later turns.',
      'You can also lay down more sets than the hand requires, at the same time or on a later turn.',
      'End your turn with a discard. You can\'t discard a card that you took from the discards in the same turn, unless it is your last one.',
      'You can put a discard that you just took back, as long as you do nothing else first.',
      'You can ask to take back your own discard until the next player draws, if everyone agrees. Bots always agree.',
    ] },
    { id: 'discards', title: 'Taking a discard outside your turn', points: [
      'If the current player draws from the deck, others may have the discard. The nearest player clockwise from the current one goes first.',
      'You get one more card and don\'t discard for it.',
      'You can\'t do this with your own discard, or after you have laid down.',
    ] },
    { id: 'jokers', title: 'Jokers', points: [
      'A joker stands for any card. A set can have only one.',
      'If you have laid down and hold the exact card that a joker stands for in a straight, you can put it in the joker\'s place. The joker then moves to an end of the same straight.',
    ] },
    { id: 'goingOut', title: 'Going out', points: [
      'The hand is over when someone has no cards left. A final discard is allowed, but not needed.',
      'It also ends when there are no cards left to draw. Then everyone gets points for the cards they still hold.',
      'Chinaso! If you go out in the same turn as you first lay down, and nobody had laid down before you, everyone\'s points for that hand double.',
    ] },
    { id: 'points', title: 'Points', points: [
      'Cards 2 to 10 count as their number. Jacks, queens and kings are 10, aces 20, and jokers 50.',
      'Whoever goes out gets 0.',
      'Cards left in your hand that form a three-of-a-kind or a straight are free, also if this hand doesn\'t require that set. A joker may be in it, one in each set.',
      'With 2, 2, 2, ace and 3, for example, the ace, 2 and 3 can be a straight if they are of one suit. Then only the other two 2s count: 4 points. The app always finds what costs you the least, and shows everyone\'s cards.',
    ] },
    { id: 'away', title: 'If someone is away', points: [
      'The game waits 30 seconds for an offline player, then skips their turn. If they had already drawn, a card is discarded for them. After three missed turns in a row they are out of the game.',
      'Locking your phone or reloading the page is fine: you get your seat and cards back.',
    ] },
  ],
  fa: [
    { id: 'goal', title: 'هدف بازی', points: [
      'بازی هفت دست دارد. هر کس بعد از دست آخر کمترین امتیاز را داشته باشد برنده است.',
      'بازی کوتاه پنج دست دارد: دست‌های ۴ و ۵ را ندارد.',
      'زود از دست کارت‌هایت خلاص شو: وقتی کسی کارت‌هایش را تمام کند، کارت‌های مانده در دستت به امتیازت اضافه می‌شود، مگر اینکه گروه باشند.',
    ] },
    { id: 'sets', title: 'گروه‌ها', points: [
      'سه‌تایی یعنی سه کارت یا بیشتر با یک عدد، از هر خالی.',
      'ردیف یعنی سه کارت یا بیشتر از یک خال و پشت سر هم. آس یا اول ردیف است یا آخر آن، پس شاه، آس، ۲ ردیف نیست.',
      'هر دست گروه‌های مشخصی می‌خواهد که بالای صفحه نوشته شده است.',
    ] },
    { id: 'turn', title: 'نوبت تو', points: [
      'یک کارت از دسته بردار، یا کارت روی زمین را بردار.',
      'اگر همهٔ گروه‌های لازم را داری، می‌توانی آن‌ها را با هم بچینی. بعد از آن می‌توانی به هر گروهی روی میز کارت اضافه کنی، در نوبت‌های بعد هم همین‌طور.',
      'بیشتر از گروه‌های لازم هم می‌توانی بچینی، همان موقع یا در نوبت‌های بعد.',
      'نوبتت را با انداختن یک کارت تمام کن. کارتی را که همین حالا از زمین برداشته‌ای در همین نوبت نمی‌توانی بیندازی، مگر اینکه آخرین کارتت باشد.',
      'کارتی را که همین حالا از زمین برداشته‌ای می‌توانی برگردانی، به شرطی که هنوز کار دیگری نکرده باشی.',
      'تا وقتی نفر بعدی کارت برنداشته، می‌توانی بخواهی کارتی را که انداخته‌ای پس بگیری، اگر همه موافق باشند. ربات‌ها همیشه موافق‌اند.',
    ] },
    { id: 'discards', title: 'برداشتن کارت زمین خارج از نوبت', points: [
      'اگر بازیکنی که نوبتش است از دسته بردارد، بقیه می‌توانند کارت زمین را بخواهند. نزدیک‌ترین بازیکن بعد از او، به ترتیب ساعت‌گرد، اولویت دارد.',
      'یک کارت بیشتر می‌گیری و به جایش کارتی نمی‌اندازی.',
      'کارتی را که خودت انداخته‌ای نمی‌توانی برداری. بعد از چیدن هم این کار ممکن نیست.',
    ] },
    { id: 'jokers', title: 'جوکر', points: [
      'جوکر جای هر کارتی را می‌گیرد. هر گروه فقط یک جوکر می‌تواند داشته باشد.',
      'اگر کارت‌هایت را چیده‌ای و دقیقاً همان کارتی را داری که جوکر در یک ردیف به جایش نشسته، می‌توانی آن را جای جوکر بگذاری. جوکر به یک سر همان ردیف می‌رود.',
    ] },
    { id: 'goingOut', title: 'تمام کردن دست', points: [
      'وقتی کسی کارتی در دست نداشته باشد، آن دست تمام است. انداختن کارت آخر مجاز است ولی لازم نیست.',
      'اگر کارتی برای برداشتن نماند هم دست تمام می‌شود. آن وقت هر کس امتیاز کارت‌های مانده در دستش را می‌گیرد.',
      'چیناسو! اگر در همان نوبتی که برای اولین بار می‌چینی همهٔ کارت‌هایت تمام شود و پیش از تو کسی نچیده باشد، امتیاز همه در آن دست دو برابر می‌شود.',
    ] },
    { id: 'points', title: 'امتیازها', points: [
      'کارت‌های ۲ تا ۱۰ به اندازهٔ عددشان امتیاز دارند. سرباز، بی‌بی و شاه ۱۰، آس ۲۰ و جوکر ۵۰ امتیاز دارد.',
      'کسی که کارت‌هایش را تمام کند ۰ می‌گیرد.',
      'کارت‌های مانده در دستت که سه‌تایی یا ردیف باشند حساب نمی‌شوند، حتی اگر این دست آن گروه را نخواهد. جوکر هم می‌تواند در آن‌ها باشد، در هر گروه یکی.',
      'مثلاً با ۲، ۲، ۲، آس و ۳، اگر آس و ۲ و ۳ از یک خال باشند ردیف می‌شوند. آن وقت فقط دو تا ۲ دیگر حساب می‌شود: ۴ امتیاز. برنامه همیشه کم‌ترین امتیاز را برایت پیدا می‌کند و کارت‌های همه را نشان می‌دهد.',
    ] },
    { id: 'away', title: 'اگر کسی نباشد', points: [
      'بازی ۳۰ ثانیه منتظر بازیکن آفلاین می‌ماند و بعد از نوبتش می‌گذرد. اگر کارت برداشته باشد، یک کارت به جایش انداخته می‌شود. بعد از سه نوبت پشت سر هم، از بازی بیرون می‌رود.',
      'قفل کردن گوشی یا بارگذاری دوبارهٔ صفحه اشکالی ندارد: جا و کارت‌هایت را پس می‌گیری.',
    ] },
  ],
};
