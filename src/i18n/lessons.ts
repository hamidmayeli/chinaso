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
        done: 'Your sets are on the table, and they no longer count against you.',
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
    },
  },
  fa: {
    shared: {
      unpick: 'این یکی نه. دوباره رویش بزن تا برگردد.',
      ungroup: 'این‌ها اینجا با هم نیستند. روی گروه بزن تا باز شود.',
      tapGroup: 'حالا «گروه کن» را بزن.',
      first: 'این دست دو سه‌تایی می‌خواهد. سه تا ۷ را انتخاب کن.',
      second: 'حالا سه تا شاه را انتخاب کن.',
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
        done: 'گروه‌هایت روی میز است و دیگر به امتیازت اضافه نمی‌شود.',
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
    },
  },
};
