import type { StoryCard } from '../types';

export const EDITOR_EMAIL = 'alamin55432@gmail.com';
export const CACHE_KEY = 'boithokkhana_live_cards_v12';
export const MAX_ACTIVE_CHATS = 3;
export const MAX_SAVED_POSTS = 3;
export const MAX_BOOKMARKS = 5;

export const PAGE_OPTIONS = [
  { value: 'all', label: 'সকল পেজ (All Pages)' },
  { value: 'feed', label: 'হোম / ফিড (Feed)' },
  { value: 'open_window', label: 'খোলা জানালা (Open Window)' },
  { value: 'chat', label: 'কথোপকথন (Chat)' },
  { value: 'notifications', label: 'বিজ্ঞপ্তি (Notifications)' },
  { value: 'profile', label: 'প্রোফাইল (Profile)' },
  { value: 'all_members', label: 'সকল সদস্য (All Members)' },
];

export const PROVERBS: [string, string][] = [
  ['অতি লোভে তাঁতি নষ্ট।', 'বেশি লোভ করলে যা আছে তাও হারাতে হয়।'],
  ['এক হাতে তালি বাজে না।', 'ঝগড়া বা কাজ, দুই পক্ষ ছাড়া হয় না।'],
  ['নাচতে না জানলে উঠান বাঁকা।', 'নিজের অক্ষমতার দোষ অন্যের ঘাড়ে চাপানো।'],
  ['সবুরে মেওয়া ফলে।', 'ধৈর্য ধরলে ভালো ফল পাওয়া যায়।'],
  ['যত গর্জে তত বর্ষে না।', 'যারা বেশি বড়াই করে তারা কাজে কম দেখায়।'],
  ['অতি দর্পে হত লঙ্কা।', 'অহংকারের পতন অনিবার্য।'],
  ['যতক্ষণ শ্বাস ততক্ষণ আশ।', 'শেষ মুহূর্ত পর্যন্ত আশা ছাড়তে নেই।'],
  ['দশের লাঠি একের বোঝা।', 'সবাই মিলে করলে কাজ সহজ হয়।'],
  ['ইচ্ছা থাকলে উপায় হয়।', 'মনের জোর থাকলে কাজের পথ ঠিক বের হয়।'],
  ['যেমন কর্ম তেমন ফল।', 'কাজ অনুযায়ীই ফল পাওয়া যায়।'],
  ['সময় গেলে সাধন হবে না।', 'সুযোগ চলে গেলে আর কাজ হয় না।'],
  ['সোনায় সোহাগা।', 'ভালোর সাথে আরও ভালোর মিলন।'],
];

export const SURAH_NAMES_BN = [
  '', 'আল-ফাতিহা', 'আল-বাকারা', 'আলে ইমরান', 'আন-নিসা', 'আল-মায়িদাহ', 'আল-আনআম', 'আল-আরাফ', 'আল-আনফাল', 'আত-তাওবাহ', 'ইউনুস',
  'হুদ', 'ইউসুফ', 'আর-রাদ', 'ইবরাহীম', 'আল-হিজর', 'আন-নাহল', 'বনী ইসরাঈল', 'আল-কাহফ', 'মারইয়াম', 'ত্বা-হা',
  'আল-আম্বিয়া', 'আল-হাজ্জ', 'আল-মুমিনুন', 'আন-নূর', 'আল-ফুরকান', 'আশ-শুআরা', 'আন-নামল', 'আল-কাসাস', 'আল-আনকাবুত', 'আর-রূম',
  'লুকমান', 'আস-সাজদাহ', 'আল-আহযাব', 'সাবা', 'ফাতির', 'ইয়াসীন', 'আস-সাফফাত', 'সোয়াদ', 'আয-যুমার', 'গাফির',
  'হা-মীম সাজদাহ', 'আশ-শূরা', 'আয-যুখরুফ', 'আদ-দুখান', 'আল-জাসিয়াহ', 'আল-আহকাফ', 'মুহাম্মদ', 'আল-ফাতহ', 'আল-হুজুরাত', 'ক্বাফ',
  'আয-যারিয়াত', 'আত-তূর', 'আন-নাজম', 'আল-ক্বামার', 'আর-রাহমান', 'আল-ওয়াকিয়াহ', 'আল-হাদীদ', 'আল-মুজাদালাহ', 'আল-হাশর', 'আল-মুমতাহিনাহ',
  'আস-সাফ', 'আল-জুমুআহ', 'আল-মুনাফিকুন', 'আত-তাগাবুন', 'আত-তালাক', 'আল-তাহরীম', 'আল-মুলক', 'আল-ক্বালাম', 'আল-হাক্কাহ', 'আল-মাআরিজ',
  'নূহ', 'আল-জিন', 'আল-মুযযাম্মিল', 'আল-মুদ্দাসসির', 'আল-কিয়ামাহ', 'আদ-দাহর', 'আল-মুরসালাত', 'আন-নাবা', 'আন-নাযিআত', 'আবাসা',
  'আত-তাকভীর', 'আল-ইনফিতার', 'আল-মুতাফফিফীন', 'আল-ইনশিকাক', 'আল-বুরূজ', 'আত-তারিক', 'আল-আলা', 'আল-গাশিয়াহ', 'আল-ফাজর', 'আল-বালাদ',
  'আশ-শামস', 'আল-লাইল', 'আদ-দুহা', 'আল-ইনশিরাহ', 'আল-তীন', 'আল-আলাক', 'আল-ক্বদর', 'আল-বাইয়্যিনাহ', 'আয-যিলযাল', 'আল-আদিয়াত',
  'আল-ক্বারিয়াহ', 'আত-তাকাসুর', 'আল-আসর', 'আল-হুমাযাহ', 'আল-ফীল', 'কুরাইশ', 'আল-মাউন', 'আল-কাওসার', 'আল-কাফিরুন', 'আন-নাসর',
  'আল-লাহাব', 'আল-ইখলাস', 'আল-ফালাক', 'আন-নাস',
];

export const DEFAULT_QURAN_LIST = [
  '“হে মুমিনগণ! তোমরা ধৈর্য ও সালাতের মাধ্যমে সাহায্য প্রার্থনা করো। নিশ্চয়ই আল্লাহ ধৈর্যশীলদের সাথে আছেন।”\n— সূরা আল-বাকারা (২), আয়াত নং: ১৫৩',
];

export const DEFAULT_HADITH_LIST = [
  '“তোমাদের মধ্যে সেই ব্যক্তিই সর্বোত্তম, যে নিজে কুরআন শিক্ষা করে এবং অপরকে তা শিক্ষা দেয়।”\n— সহীহ বুখারী, হাদিস নং: ৫০২৭',
];

export const STORY_DEFAULTS: StoryCard[] = [
  { id: 'st1', title: 'আজকের তারিখ, সময় ও নামাজ', text: '', syncHours: 1 },
  { id: 'st2', title: 'আজকের কুরআন আয়াত', text: DEFAULT_QURAN_LIST[0], syncHours: 6 },
  { id: 'st3', title: 'আজকের হাদিস', text: DEFAULT_HADITH_LIST[0], syncHours: 6 },
  { id: 'st4', title: 'বাংলার প্রবাদ', text: '', syncHours: 6 },
  {
    id: 'st5',
    title: 'সর্বশেষ সংবাদ',
    text: '• দেশের সর্বশেষ গুরুত্বপূর্ণ সংবাদ ও সমসাময়িক আপডেট\n• বিশ্ব পরিস্থিতির সর্বশেষ খবরাখবর\n• দেশ ও বিদেশের খেলার মাঠের সর্বশেষ আপডেট\n— সূত্র: বাংলা সংবাদ ডেস্ক',
    syncHours: 1,
    news: [],
  },
];

export const hasBengaliScript = (str: unknown): boolean => /[\u0980-\u09FF]/.test(String(str || ''));

export const validStory = (item: Partial<StoryCard> | null | undefined, idx: number): boolean =>
  Boolean(
    item &&
      (item.mode === 'manual'
        ? Boolean(item.text)
        : hasBengaliScript(item.title) && (idx === 0 || idx === 3 || hasBengaliScript(item.text)))
  );

export const bnNum = (n: number): string => Number(n).toLocaleString('bn-BD', { useGrouping: false });
export const toBnDigits = (str: string | number): string =>
  String(str).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export const clip = (t: string, n: number): string => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

export function safeUrl(u: unknown): string {
  const str = String(u || '').trim();
  if (!str) return '';
  if (str.startsWith('data:image/')) return str;
  try {
    const x = new URL(str);
    return x.protocol === 'https:' || x.protocol === 'http:' ? str : '';
  } catch {
    return '';
  }
}

export function isHttpLink(u: unknown): boolean {
  const str = String(u || '').trim();
  return /^https?:\/\//i.test(str);
}

export function extractFirstUrl(text: string): string {
  const m = String(text || '').match(/https?:\/\/[^\s<>"')]+/i);
  return m ? m[0].replace(/[.,;!?]+$/, '') : '';
}

export function getAutoAvatar(): string {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#dcfce7"/><circle cx="48" cy="38" r="17" fill="#15803d"/><path d="M14 96c2-22 18-32 34-32s32 10 34 32z" fill="#15803d"/></svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

export function getBangladeshDateObj(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 6 * 3600000);
}

export function getTodayKeyBD(): string {
  const d = getBangladeshDateObj();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function timeAgo(ts?: number, fallback?: string): string {
  if (!ts) return fallback || 'এইমাত্র';
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'এইমাত্র';
  if (s < 3600) return bnNum(Math.floor(s / 60)) + ' মিনিট আগে';
  if (s < 86400) return bnNum(Math.floor(s / 3600)) + ' ঘণ্টা আগে';
  if (s < 2592000) return bnNum(Math.floor(s / 86400)) + ' দিন আগে';
  return new Date(ts).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatCountdownBn(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = String(totalSec % 60).padStart(2, '0');
  if (h > 0) {
    return `${toBnDigits(h)}:${toBnDigits(String(m).padStart(2, '0'))}:${toBnDigits(s)}`;
  }
  return `${toBnDigits(m)}:${toBnDigits(s)}`;
}

export function formatMediaSecBn(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '০:০০';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  if (h > 0) {
    return `${toBnDigits(h)}:${toBnDigits(String(m).padStart(2, '0'))}:${toBnDigits(s)}`;
  }
  return `${toBnDigits(m)}:${toBnDigits(s)}`;
}

export function formatTimeOfDayBD(ms: number): string {
  const d = new Date(ms + 6 * 3600000);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  let period = 'রাত';
  if (h >= 4 && h < 6) period = 'ভোর';
  else if (h >= 6 && h < 12) period = 'সকাল';
  else if (h >= 12 && h < 15) period = 'দুপুর';
  else if (h >= 15 && h < 18) period = 'বিকাল';
  else if (h >= 18 && h < 20) period = 'সন্ধ্যা';
  const h12 = h % 12 || 12;
  return `${period} ${toBnDigits(h12)}:${toBnDigits(m)}`;
}

export function getStandardTimeBD(): string {
  const d = getBangladeshDateObj();
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  let period = 'রাত';
  if (h >= 4 && h < 6) period = 'ভোর';
  else if (h >= 6 && h < 12) period = 'সকাল';
  else if (h >= 12 && h < 15) period = 'দুপুর';
  else if (h >= 15 && h < 18) period = 'বিকাল';
  else if (h >= 18 && h < 20) period = 'সন্ধ্যা';
  const h12 = h % 12 || 12;
  return `${period} ${toBnDigits(h12)}:${toBnDigits(m)}:${toBnDigits(s)} (বাংলাদেশ সময়)`;
}

export function banglaDate(d = getBangladeshDateObj()): string {
  const y = d.getFullYear();
  let sy = y;
  let by = y - 593;
  if (Date.UTC(y, d.getMonth(), d.getDate()) < Date.UTC(y, 3, 14)) {
    sy = y - 1;
    by = y - 594;
  }
  let off = Math.round((Date.UTC(y, d.getMonth(), d.getDate()) - Date.UTC(sy, 3, 14)) / 864e5);
  const ny = sy + 1;
  const leap = (ny % 4 === 0 && ny % 100 !== 0) || ny % 400 === 0;
  const lens = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, leap ? 30 : 29, 30];
  const names = ['বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন', 'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র'];
  let m = 0;
  while (m < 11 && off >= lens[m]) {
    off -= lens[m];
    m++;
  }
  return `${bnNum(off + 1)} ${names[m]} ${bnNum(by)} বাংলা সন`;
}

export function hijriDateBD(d = getBangladeshDateObj()): string {
  const bdDay = new Date(d.getTime() - 864e5);
  const hijriMonthsBn = [
    'মুহররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি',
    'জমাদিউল আউয়াল', 'জমাদিউল সানি', 'রজব', 'শাবান',
    'রমজান', 'শাওয়াল', 'জিলকদ', 'জিলহজ',
  ];

  for (const cal of ['islamic-umalqura', 'islamic-civil', 'islamic']) {
    try {
      const parts = new Intl.DateTimeFormat(`en-u-ca-${cal}`, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }).formatToParts(bdDay);
      const dayNum = parseInt(parts.find((p) => p.type === 'day')?.value || '', 10);
      const monthNum = parseInt(parts.find((p) => p.type === 'month')?.value || '', 10);
      const yearNum = parseInt(parts.find((p) => p.type === 'year')?.value || '', 10);
      if (dayNum >= 1 && dayNum <= 30 && monthNum >= 1 && monthNum <= 12 && yearNum > 1400) {
        return `${bnNum(dayNum)} ${hijriMonthsBn[monthNum - 1]} ${bnNum(yearNum)} হিজরি`;
      }
    } catch {
      // fallback below
    }
  }

  const jd = Math.floor(Date.UTC(bdDay.getFullYear(), bdDay.getMonth(), bdDay.getDate()) / 864e5 + 2440587.5);
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hMonth = Math.floor((24 * l) / 709);
  const hDay = l - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  const monthBn = hijriMonthsBn[Math.max(0, Math.min(11, hMonth - 1))];
  return `${bnNum(hDay)} ${monthBn} ${bnNum(hYear)} হিজরি`;
}

export function getCurrentNamajInfo(d = getBangladeshDateObj()) {
  const mins = d.getHours() * 60 + d.getMinutes();
  const isFriday = d.getDay() === 5;

  const waqts = [
    {
      key: 'fajr',
      name: 'ফজর',
      timeRange: 'ভোর ০৫:০২ – সকাল ০৬:২০',
      startMin: 5 * 60 + 2,
      endMin: 6 * 60 + 20,
      fozilot:
        'রাসূলুল্লাহ (সা.) বলেছেন, যে ব্যক্তি ফজরের নামাজ জামাতে আদায় করে, সে যেন পুরো রাত দাঁড়িয়ে নামাজ পড়ল। এছাড়া ফজরের সুন্নত দুনিয়া ও এর মধ্যকার সবকিছুর চেয়ে উত্তম।',
    },
    {
      key: 'dhuhr',
      name: isFriday ? 'জুমুআ' : 'যোহর',
      timeRange: isFriday ? 'দুপুর ১২:০০ – বিকাল ০৩:৩৫' : 'দুপুর ১২:০৫ – বিকাল ০৩:৩৫',
      startMin: 12 * 60,
      endMin: 15 * 60 + 35,
      fozilot: isFriday
        ? 'জুমুআর দিনে এমন একটি বিশেষ মুহূর্ত রয়েছে, যাতে কোনো মুসলিম নামাজে দাঁড়িয়ে আল্লাহর কাছে যা চায়, আল্লাহ তা দান করেন।'
        : 'যোহরের সময় আসমানের দরজাসমূহ খুলে দেওয়া হয় এবং এ সময় বান্দার নেক আমল ও দোয়া কবুলের পরিবেশ তৈরি হয়।',
    },
    {
      key: 'asr',
      name: 'আসর',
      timeRange: 'বিকাল ০৩:৩৬ – বিকাল ০৫:০৫',
      startMin: 15 * 60 + 36,
      endMin: 17 * 60 + 5,
      fozilot:
        'কুরআনে আসরের নামাজকে "সালাতুল উসতা" হিসেবে বিশেষভাবে সংরক্ষণ করার তাগিদ দেওয়া হয়েছে। যে ব্যক্তি ফজর ও আসরের নামাজ আদায় করবে, সে জান্নাতে প্রবেশ করবে।',
    },
    {
      key: 'maghrib',
      name: 'মাগরিব',
      timeRange: 'সন্ধ্যা ০৫:০৮ – সন্ধ্যা ০৬:২৫',
      startMin: 17 * 60 + 8,
      endMin: 18 * 60 + 25,
      fozilot:
        'সূর্যাস্তের পর মাগরিবের ওয়াক্ত শুরু হয়। দিনের কর্মব্যস্ততা শেষে আল্লাহর রহমত ও মাগফিরাত কামনায় মাগরিবের জামাত অন্তরে প্রশান্তি আনে।',
    },
    {
      key: 'isha',
      name: 'এশা',
      timeRange: 'সন্ধ্যা ০৬:২৬ – ভোর ০৫:০০',
      startMin: 18 * 60 + 26,
      endMin: 24 * 60,
      fozilot:
        'রাসূলুল্লাহ (সা.) বলেছেন, যে ব্যক্তি এশার নামাজ জামাতে পড়ল, সে যেন অর্ধেক রাত ইবাদতে কাটাল; আর যে ফজরও জামাতে পড়ল, সে যেন পুরো রাত ইবাদতে কাটাল।',
    },
  ];

  if (mins < 5 * 60 + 2) {
    return { ...waqts[4], timeRange: 'রাত ০৮:০০ – ভোর ০৫:০০ (শেষ সময়)', statusLabel: 'চলমান ওয়াক্ত' };
  }
  for (const w of waqts) {
    if (mins >= w.startMin && mins <= w.endMin) {
      return { ...w, statusLabel: 'চলমান ওয়াক্ত' };
    }
  }
  if (mins < 12 * 60) {
    return {
      name: 'ইশরাক / চাশতের পর যোহরের অপেক্ষা',
      timeRange: 'সকাল ০৬:২১ – দুপুর ১২:০৪',
      statusLabel: 'পরবর্তী ওয়াক্ত: ' + (isFriday ? 'জুমুআ' : 'যোহর'),
      fozilot:
        'সূর্যোদয়ের কিছুক্ষণ পর চাশত/ইশরাকের নামাজ আদায় করা উত্তম। এর পরপরই যোহর/জুমুআর প্রস্তুতি ও জিকির অত্যন্ত ফজিলতপূর্ণ।',
    };
  }
  return { ...waqts[3], statusLabel: 'মাগরিবের সময়' };
}

export function todayStoryText(): string {
  const d = getBangladeshDateObj();
  const weekdaysBn = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const monthsBn = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const wd = weekdaysBn[d.getDay()];
  const en = `${bnNum(d.getDate())} ${monthsBn[d.getMonth()]} ${bnNum(d.getFullYear())} খ্রিস্টাব্দ`;
  const bn = banglaDate(d);
  const ar = hijriDateBD(d);
  const namaj = getCurrentNamajInfo(d);

  return [
    `বার: ${wd}`,
    `ইংরেজি: ${en}`,
    `বাংলা: ${bn}`,
    `আরবি: ${ar}`,
    '',
    `🕌 বর্তমান নামাজ (${namaj.statusLabel}): ${namaj.name}`,
    `⏰ সময়: ${namaj.timeRange} (বাংলাদেশ সময়)`,
    `📖 বিস্তারিত ফজিলত: ${namaj.fozilot}`,
  ].join('\n');
}

export function getCardSyncMs(stories: StoryCard[], idx: number): number {
  const hrs = Math.max(0.25, Number(stories[idx]?.syncHours) || (idx === 0 || idx === 4 ? 1 : 6));
  return hrs * 3600 * 1000;
}

export function liveStory(st: StoryCard, stories: StoryCard[]): StoryCard {
  if (st.mode === 'manual') return st;
  if (st.id === 'st1') return { ...st, text: todayStoryText() };
  if (st.id === 'st4') {
    const slot = Math.floor(Date.now() / getCardSyncMs(stories, 3));
    const pr = PROVERBS[slot % PROVERBS.length];
    return { ...st, text: `“${pr[0]}”\nঅর্থ: ${pr[1]}` };
  }
  return st;
}
