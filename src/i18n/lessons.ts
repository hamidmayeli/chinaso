import type { LessonId } from '../tutorial/lessons';
import type { Language } from './format';

type LessonText = { title: string; steps: Record<string, string>; done: string };

/** `steps` has a text for every `say` in tutorial/lessons.ts; the ones that lessons share are in `shared`. */
export const lessonTexts: Record<Language, { shared: Record<string, string>; lessons: Record<LessonId, LessonText> }> = {
  en: {
    shared: {
      unpick: 'Not that one. Tap it again to put it back.',
      ungroup: 'Those don\'t belong together here. Tap the group to take it apart.',
      tapGroup: 'Now tap Group.',
      first: 'This hand needs two three-of-a-kinds. Pick the three 7s.',
      second: 'Now pick the three kings.',
      play: 'Tap Play, or pull the card to the table.',
      watch: 'Look who takes the trick…',
      yours: 'The cards are yours…',
    },
    lessons: {
      draw: {
        title: 'Draw or take a card',
        steps: {
          deck: 'You are Sara, and it\'s your turn. A turn starts with a new card. Tap the deck.',
          discard: 'You can also take the last discard, if it helps you. You have two jacks, so tap the jack.',
        },
        done: 'New cards have a light blue edge until you play.',
      },
      group: {
        title: 'Group cards',
        steps: {
          trio: 'Three of the same number make a set. Pick the three 7s.',
          joker: 'A joker stands for any card. Pick the two 9s and the joker.',
          straight: 'Three in a row of one suit is a straight. Pick the 5, 6 and 7 of hearts.',
        },
        done: 'Only you see your groups, and you can make them at any time. Tap one to take it apart.',
      },
      layDown: {
        title: 'Lay down',
        steps: { lay: 'You have everything this hand needs. Tap Lay down, and confirm.' },
        done: 'Your sets are on the table. From now on you can add cards to any set, to get rid of the rest.',
      },
      add: {
        title: 'Add to a set',
        steps: {
          ten: 'After laying down, you can add cards to any set. Pick the 10 of hearts.',
          king: 'It works on your own sets too. Pick the king of diamonds.',
          set: 'The sets it fits light up. Tap the set.',
        },
        done: 'Fewer cards in your hand means fewer points against you.',
      },
      swap: {
        title: 'Swap a joker',
        steps: {
          nine: 'In Mina\'s straight, the joker stands for the 9 of hearts, and you have that card. Pick it.',
          set: 'Tap the straight, and choose where the joker goes.',
        },
        done: 'The joker stays in the same straight. This works in straights only.',
      },
      discard: {
        title: 'Discard',
        steps: {
          king: 'A turn ends with a discard. The king fits nothing and costs 10 points, so pick it.',
          button: 'Tap Discard.',
        },
        done: 'Now it\'s Ali\'s turn. A card that you took from the discards can\'t be discarded in the same turn.',
      },
      claim: {
        title: 'Ask for a discard',
        steps: {
          want: 'It\'s Mina\'s turn, but Ali\'s queen would complete your set. Tap I want it.',
          wait: 'Mina chooses first. Let\'s see what she does…',
        },
        done: 'Mina drew from the deck, so the queen is yours, and you don\'t discard for it. You can only do this before you lay down.',
      },
      chinaso: {
        title: 'Chinaso!',
        steps: {
          first: 'Nobody has laid down yet, and all your cards but one fit in sets. Pick the three 7s.',
          extra: 'You may lay down more sets than you need. Pick the 2, 3 and 4 of diamonds.',
          lay: 'Lay everything down at once. Tap Lay down, and confirm.',
          last: 'One card is left. Pick the queen.',
          discard: 'Discard it to go out.',
        },
        done: 'You went out in one turn, before anyone laid down. Everyone\'s points for this hand double, and you get 0.',
      },
      hokmTrumps: {
        title: 'Name the trumps',
        steps: { name: 'You are Sara, and you are the hakem. From your first five cards, you choose the trumps. You have three strong spades, so tap spades.' },
        done: 'Now everyone gets the rest of their cards. A trump beats every card of another suit. The hakem always plays the first card.',
      },
      hokmFollow: {
        title: 'Follow suit',
        steps: { card: 'Reza led a heart. Whoever has hearts must play one. Your ace is the highest, so pick it.' },
        done: 'The highest card of the suit that was led takes the trick, and its player leads the next one.',
      },
      hokmCut: {
        title: 'Play a trump',
        steps: { card: 'Reza led a diamond, and you have none. So you may play anything, and clubs are trumps. Pick the 5 of clubs.' },
        done: 'Even a small trump beats an ace of another suit. Only a higher trump would have beaten yours.',
      },
      hokmPartner: {
        title: 'Play as a team',
        steps: { card: 'Mina sits opposite you, so you are a team, and Mina\'s ace is already winning. Save your king, and pick the 4.' },
        done: 'Your team took the trick. The first team with seven tricks wins the hand.',
      },
      hokmPick: {
        title: 'Pick cards, with two players',
        steps: {
          keep: 'With two players, you build your hand card by card. Clubs are trumps, and this is their ace. Keep it.',
          no: 'A small diamond is no use to you. Throw it away: then you get the next card, whatever it is.',
        },
        done: 'If you keep a card, the next one is thrown away. If not, the next one is yours. This goes on until both have 13.',
      },
      shelemBid: {
        title: 'Bid',
        steps: { bid: 'You are Sara. Ali says they will take 100 points. Your spades are strong, and Mina, opposite you, will help. So go higher.' },
        done: 'If nobody goes higher, you get the four cards from the middle and name the trumps. But then your team has to take 105 points.',
      },
      shelemAside: {
        title: 'Put cards aside',
        steps: {
          cards: 'You got the four cards from the middle, and must put four aside. Their points are yours! Pick the 10 and 3 of clubs, and the 5 and 4 of diamonds: they would only lose tricks.',
          name: 'You have the most spades. Make them the trumps, and put the cards aside.',
        },
        done: 'Those cards give your team 20 points: 10 and 5, and 5 more because they count as a trick.',
      },
      shelemTake: {
        title: 'Take the points',
        steps: { card: 'There is a five and a ten in this trick, and spades are trumps. Your ace of hearts takes it, so pick it.' },
        done: 'That trick gave 30 points: 10 for the ace, 10 for the ten, 5 for the five, and 5 for the trick.',
      },
      shelemGive: {
        title: 'Give your partner points',
        steps: { card: 'Your partner Mina is winning this trick with the ace. Then the points go to your team, so give the 10.' },
        done: 'Your ten was safe there. If the others had been winning, you would have played the 4.',
      },
      shelemTwo: {
        title: 'Your piles, with two players',
        steps: { card: 'With two players, you also play from the three piles in front of you, always with the card on top. It is their turn, so pick the ace of clubs there.' },
        done: 'Your piles took the trick, and the points are yours. The next card was turned up, and you lead again from your hand.',
      },
      pasurEleven: {
        title: 'Make eleven',
        steps: {
          card: 'A card takes others that make 11 with it. The 4 is on the table, and 4 + 7 = 11. Pick your 7.',
          take: 'The 4 lights up, as this takes it. Tap Take.',
          down: 'Sometimes a card takes nothing. The 9 needs a 2, and there is none. Pick it.',
          put: 'It stays on the table, where others can take it. Put it down.',
        },
        done: 'A card that can take something must do so. One that can\'t stays on the table.',
      },
      pasurChoose: {
        title: 'Choose what to take',
        steps: {
          card: 'Your 5 can take the 6 of hearts, or the 4 and 2 of clubs: both make 11. Pick the 5.',
          table: 'Clubs are good: whoever has the most gets 7 points. Tap the 2 or the 4 on the table.',
          take: 'Both light up, as they belong together. Take them.',
        },
        done: 'The 2 of clubs is even worth 2 points by itself. One card can take as many others as it needs to make 11.',
      },
      pasurKing: {
        title: 'Kings and queens',
        steps: {
          card: 'A king takes one king, and a queen takes one queen. Nothing else takes them. Pick your king.',
          take: 'Take the king.',
        },
        done: 'They don\'t count for 11, and a jack leaves them on the table.',
      },
      pasurJack: {
        title: 'The jack',
        steps: {
          card: 'The jack takes everything on the table but kings and queens. Pick it.',
          take: 'Look at all those cards! Take them.',
        },
        done: 'Three points for the 10 of diamonds, one for the ace, and one for the jack itself. Save your jacks for a full table.',
      },
      pasurSur: {
        title: 'Sur!',
        steps: {
          card: 'If you take everything on the table, that is a sur, worth 5 points. 8 + 2 + 1 = 11, so pick the 8.',
          take: 'Clear the table!',
        },
        done: 'If someone else has a sur, yours cancels it first. Clearing the table with a jack is no sur, unless it takes just one jack: that is worth 10.',
      },
    },
  },
  fa: {
    shared: {
      unpick: 'این یکی نه. دوباره رویش بزن تا برگردد.',
      ungroup: 'این‌ها اینجا با هم نیستند. روی گروه بزن تا باز شود.',
      tapGroup: 'حالا «گروه کن» را بزن.',
      first: 'این دست دو سه‌تایی می‌خواهد. سه تا ۷ را انتخاب کن.',
      second: 'حالا سه تا شاه را انتخاب کن.',
      play: '«بازی کن» را بزن، یا کارت را بکش روی میز.',
      watch: 'ببین دست را چه کسی می‌برد…',
      yours: 'کارت‌ها مال تو شد…',
    },
    lessons: {
      draw: {
        title: 'برداشتن کارت',
        steps: {
          deck: 'تو سارا هستی و نوبت توست. هر نوبت با یک کارت تازه شروع می‌شود. روی دسته بزن.',
          discard: 'اگر به دردت بخورد، می‌توانی آخرین کارت زمین را هم برداری. دو تا سرباز داری، پس روی سرباز بزن.',
        },
        done: 'کارت تازه تا وقتی بازی کنی لبهٔ آبی روشن دارد.',
      },
      group: {
        title: 'گروه کردن کارت‌ها',
        steps: {
          trio: 'سه کارت با یک عدد یک گروه می‌سازد. سه تا ۷ را انتخاب کن.',
          joker: 'جوکر جای هر کارتی را می‌گیرد. دو تا ۹ و جوکر را انتخاب کن.',
          straight: 'سه کارت پشت سر هم از یک خال، ردیف است. ۵ و ۶ و ۷ دل را انتخاب کن.',
        },
        done: 'گروه‌هایت را فقط خودت می‌بینی و هر وقت بخواهی می‌توانی بسازی. روی گروه بزن تا باز شود.',
      },
      layDown: {
        title: 'چیدن',
        steps: { lay: 'هر چه این دست می‌خواهد داری. «بچین» را بزن و تأیید کن.' },
        done: 'گروه‌هایت روی میز است. از حالا می‌توانی به هر گروهی کارت اضافه کنی تا از بقیهٔ کارت‌هایت خلاص شوی.',
      },
      add: {
        title: 'اضافه کردن به یک گروه',
        steps: {
          ten: 'بعد از چیدن می‌توانی به هر گروهی کارت اضافه کنی. ۱۰ دل را انتخاب کن.',
          king: 'به گروه‌های خودت هم می‌شود. شاه خشت را انتخاب کن.',
          set: 'گروهی که کارت به آن می‌خورد روشن می‌شود. روی گروه بزن.',
        },
        done: 'هر چه کارت کمتری در دستت بماند، امتیاز کمتری می‌گیری، و کمتر بهتر است.',
      },
      swap: {
        title: 'عوض کردن جوکر',
        steps: {
          nine: 'در ردیف مینا، جوکر به جای ۹ دل نشسته و تو همان کارت را داری. انتخابش کن.',
          set: 'روی ردیف بزن و انتخاب کن جوکر کجا برود.',
        },
        done: 'جوکر در همان ردیف می‌ماند. این کار فقط در ردیف‌ها ممکن است.',
      },
      discard: {
        title: 'انداختن کارت',
        steps: {
          king: 'هر نوبت با انداختن یک کارت تمام می‌شود. شاه به چیزی نمی‌خورد و ۱۰ امتیاز دارد، پس انتخابش کن.',
          button: '«بینداز» را بزن.',
        },
        done: 'حالا نوبت علی است. کارتی را که از زمین برداشته‌ای در همان نوبت نمی‌توانی بیندازی.',
      },
      claim: {
        title: 'خواستن کارت زمین',
        steps: {
          want: 'نوبت میناست، ولی بی‌بی علی گروهت را کامل می‌کند. «می‌خواهم» را بزن.',
          wait: 'اول مینا انتخاب می‌کند. ببینیم چه می‌کند…',
        },
        done: 'مینا از دسته برداشت، پس بی‌بی مال توست و به جایش کارتی نمی‌اندازی. این کار فقط پیش از چیدن ممکن است.',
      },
      chinaso: {
        title: 'چیناسو!',
        steps: {
          first: 'هنوز کسی نچیده و همهٔ کارت‌هایت جز یکی در گروه جا می‌شود. سه تا ۷ را انتخاب کن.',
          extra: 'می‌توانی بیشتر از گروه‌های لازم بچینی. ۲ و ۳ و ۴ خشت را انتخاب کن.',
          lay: 'همه را یک‌جا بچین. «بچین» را بزن و تأیید کن.',
          last: 'یک کارت مانده. بی‌بی را انتخاب کن.',
          discard: 'بیندازش تا دستت تمام شود.',
        },
        done: 'در یک نوبت و پیش از همه دستت را تمام کردی. امتیاز همه در این دست دو برابر می‌شود و تو ۰ می‌گیری.',
      },
      hokmTrumps: {
        title: 'حکم کردن',
        steps: { name: 'تو سارا هستی و حاکمی. از روی پنج کارت اولت خال حکم را انتخاب می‌کنی. سه تا پیک قوی داری، پس پیک را بزن.' },
        done: 'حالا همه بقیهٔ کارت‌هایشان را می‌گیرند. حکم از هر کارت خال‌های دیگر بالاتر است. کارت اول را همیشه حاکم بازی می‌کند.',
      },
      hokmFollow: {
        title: 'هم‌خال بازی کردن',
        steps: { card: 'رضا دل آمد. هر کس دل دارد باید دل بازی کند. آس تو از همه بالاتر است، پس انتخابش کن.' },
        done: 'بالاترین کارت خالی که زمین آمده دست را می‌برد، و صاحبش دست بعدی را شروع می‌کند.',
      },
      hokmCut: {
        title: 'بریدن با حکم',
        steps: { card: 'رضا خشت آمد و تو خشت نداری. پس هر کارتی می‌توانی بازی کنی، و حکم گشنیز است. ۵ گشنیز را انتخاب کن.' },
        done: 'حتی یک حکم کوچک از آس خال‌های دیگر بالاتر است. فقط یک حکم بزرگ‌تر می‌توانست از تو ببرد.',
      },
      hokmPartner: {
        title: 'بازی با یار',
        steps: { card: 'مینا روبه‌رویت نشسته، پس یار توست، و آس مینا دارد می‌برد. شاهت را نگه دار و ۴ را انتخاب کن.' },
        done: 'تیم تو دست را برد. تیمی که زودتر هفت دست ببرد، این دور را می‌برد.',
      },
      hokmPick: {
        title: 'برداشتن کارت در بازی دونفره',
        steps: {
          keep: 'در بازی دونفره دستت را کارت به کارت می‌سازی. حکم گشنیز است و این آس آن است. نگهش دار.',
          no: 'یک خشت کوچک به دردت نمی‌خورد. کنار بگذارش: آن وقت کارت بعدی را می‌گیری، هر چه باشد.',
        },
        done: 'اگر کارتی را نگه داری، بعدی کنار می‌رود. اگر نه، بعدی مال توست. این کار تا وقتی هر دو ۱۳ کارت داشته باشید ادامه دارد.',
      },
      shelemBid: {
        title: 'خواندن',
        steps: { bid: 'تو سارا هستی. علی خوانده که ۱۰۰ امتیاز می‌گیرد. پیک‌هایت قوی است و مینا که روبه‌رویت نشسته کمکت می‌کند. پس بیشتر بخوان.' },
        done: 'اگر کسی بیشتر نخواند، چهار کارت وسط را می‌گیری و حکم را تعیین می‌کنی. ولی تیمت باید ۱۰۵ امتیاز بگیرد.',
      },
      shelemAside: {
        title: 'کنار گذاشتن کارت',
        steps: {
          cards: 'چهار کارت وسط را گرفتی و باید چهار کارت کنار بگذاری. امتیازشان مال توست! ۱۰ و ۳ گشنیز و ۵ و ۴ خشت را انتخاب کن: با آن‌ها فقط دست می‌بازی.',
          name: 'پیک از همه بیشتر داری. آن را حکم کن و کارت‌ها را کنار بگذار.',
        },
        done: 'این کارت‌ها ۲۰ امتیاز به تیمت می‌دهد: ۱۰ و ۵، و ۵ امتیاز دیگر چون یک دست حساب می‌شود.',
      },
      shelemTake: {
        title: 'گرفتن امتیاز',
        steps: { card: 'در این دست یک پنج و یک ده هست، و حکم پیک است. آس دل تو دست را می‌برد، پس انتخابش کن.' },
        done: 'این دست ۳۰ امتیاز داشت: ۱۰ برای آس، ۱۰ برای ده، ۵ برای پنج و ۵ برای خود دست.',
      },
      shelemGive: {
        title: 'امتیاز دادن به یار',
        steps: { card: 'یارت مینا با آس دارد این دست را می‌برد. پس امتیازها به تیم تو می‌رسد. ۱۰ را بده.' },
        done: 'ده تو آن‌جا جایش امن بود. اگر طرف مقابل داشت می‌برد، ۴ را بازی می‌کردی.',
      },
      shelemTwo: {
        title: 'زمین تو، در بازی دونفره',
        steps: { card: 'در بازی دونفره با سه دستهٔ جلویت هم بازی می‌کنی، همیشه با کارت رویی. نوبت زمین توست، پس آس گشنیز را آن‌جا انتخاب کن.' },
        done: 'زمین تو دست را برد و امتیازش مال توست. کارت بعدی رو شد، و تو باز از دست خودت شروع می‌کنی.',
      },
      pasurEleven: {
        title: 'یازده بساز',
        steps: {
          card: 'هر کارت کارت‌هایی را جمع می‌کند که با آن ۱۱ شوند. روی زمین ۴ هست و \u2066۴ + ۷ = ۱۱\u2069. ۷ خودت را انتخاب کن.',
          take: '۴ روشن شد، چون همان را جمع می‌کنی. «جمع کن» را بزن.',
          down: 'گاهی یک کارت چیزی جمع نمی‌کند. ۹ یک ۲ می‌خواهد که روی زمین نیست. ۹ را انتخاب کن.',
          put: 'روی زمین می‌ماند و دیگران می‌توانند جمعش کنند. زمین بگذارش.',
        },
        done: 'کارتی که بتواند جمع کند، باید جمع کند. اگر نتواند روی زمین می‌ماند.',
      },
      pasurChoose: {
        title: 'انتخاب کن چه جمع کنی',
        steps: {
          card: 'با ۵ می‌توانی ۶ دل را جمع کنی، یا ۴ و ۲ گشنیز را: هر دو ۱۱ می‌شود. ۵ را انتخاب کن.',
          table: 'گشنیز خوب است: هر کس بیشتر داشته باشد ۷ امتیاز می‌گیرد. روی ۲ یا ۴ زمین بزن.',
          take: 'هر دو روشن شدند، چون با هم‌اند. جمعشان کن.',
        },
        done: '۲ گشنیز خودش هم ۲ امتیاز دارد. با یک کارت هر چند کارت که با آن ۱۱ شود می‌شود جمع کرد.',
      },
      pasurKing: {
        title: 'شاه و بی‌بی',
        steps: {
          card: 'شاه یک شاه را جمع می‌کند و بی‌بی یک بی‌بی را. هیچ کارت دیگری آن‌ها را جمع نمی‌کند. شاهت را انتخاب کن.',
          take: 'شاه را جمع کن.',
        },
        done: 'این‌ها در یازده حساب نمی‌شوند و سرباز هم آن‌ها را روی زمین می‌گذارد.',
      },
      pasurJack: {
        title: 'سرباز',
        steps: {
          card: 'سرباز همهٔ زمین را جمع می‌کند، به جز شاه و بی‌بی. انتخابش کن.',
          take: 'این همه کارت! جمعشان کن.',
        },
        done: 'سه امتیاز برای ۱۰ خشت، یکی برای آس و یکی برای خود سرباز. سربازهایت را برای زمین پر نگه دار.',
      },
      pasurSur: {
        title: 'سور!',
        steps: {
          card: 'اگر همهٔ زمین را جمع کنی سور زده‌ای و ۵ امتیاز دارد. \u2066۸ + ۲ + ۱ = ۱۱\u2069، پس ۸ را انتخاب کن.',
          take: 'زمین را خالی کن!',
        },
        done: 'اگر کس دیگری سور داشته باشد، سور تو اول مال او را باطل می‌کند. خالی کردن زمین با سرباز سور نیست، مگر وقتی فقط یک سرباز را جمع کند: آن ۱۰ امتیاز دارد.',
      },
    },
  },
};
