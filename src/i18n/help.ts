import type { Language } from './format';

export type HelpTip = { title: string; text: string };

/** What to try when a phone can't join, the most likely first. The names of iPhone settings stay in English: iOS has no Farsi. */
export const help: Record<Language, HelpTip[]> = {
  en: [
    { title: 'Is the host on an iPhone or iPad?', text: 'Private Relay can block the connection. On the host\'s phone, turn it off in Settings › your name › iCloud › Private Relay. Then reload the game there and join again.' },
    { title: 'Is the game open on the host\'s phone?', text: 'It has to stay on the screen, with the phone unlocked. Check the room code there too.' },
    { title: 'Are you all on the same Wi-Fi?', text: 'Guest Wi-Fi often keeps phones apart. Use the normal network, or one phone\'s hotspot.' },
    { title: 'Is a VPN or ad blocker on?', text: 'Turn it off on both phones. If you have an iPhone, also turn off Private Relay on yours.' },
    { title: 'Still not working?', text: 'The service that connects the phones may be busy. Wait a minute, then try again.' },
  ],
  fa: [
    { title: 'گوشی میزبان آیفون یا آیپد است؟', text: 'قابلیت Private Relay می‌تواند جلوی اتصال را بگیرد. در گوشی میزبان از مسیر \u2066Settings › your name › iCloud › Private Relay\u2069 خاموشش کن. بعد بازی را آنجا دوباره بارگذاری کن و از نو وارد شو.' },
    { title: 'بازی روی گوشی میزبان باز است؟', text: 'بازی باید روی صفحه بماند و گوشی قفل نباشد. کد اتاق را هم آنجا بررسی کن.' },
    { title: 'همه به یک وای‌فای وصل‌اید؟', text: 'وای‌فای مهمان معمولاً نمی‌گذارد گوشی‌ها به هم وصل شوند. از شبکهٔ اصلی یا هات‌اسپات یکی از گوشی‌ها استفاده کنید.' },
    { title: 'فیلترشکن (VPN) یا مسدودکنندهٔ تبلیغ روشن است؟', text: 'در هر دو گوشی خاموشش کنید. اگر گوشی خودت آیفون است، Private Relay را در آن هم خاموش کن.' },
    { title: 'هنوز وصل نمی‌شود؟', text: 'شاید سرویسی که گوشی‌ها را به هم وصل می‌کند شلوغ باشد. یک دقیقه صبر کن و دوباره امتحان کن.' },
  ],
};
