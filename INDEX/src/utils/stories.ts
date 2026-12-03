import type { NewsItem, StoryCard } from '../types';
import { bnNum, clip, hasBengaliScript, isHttpLink, STORY_DEFAULTS, SURAH_NAMES_BN } from './bengali';

const NEWS_SOURCES = [
  { name: 'প্রথম আলো', rss: 'https://www.prothomalo.com/feed/' },
  { name: 'যুগান্তর', rss: 'https://www.jugantor.com/feed/rss.xml' },
  { name: 'কালের কণ্ঠ', rss: 'https://www.kalerkantho.com/rss.xml' },
  { name: 'জাগো নিউজ', rss: 'https://www.jagonews24.com/rss/national.xml' },
  { name: 'বাংলা নিউজ ২৪', rss: 'https://www.banglanews24.com/rss/national.xml' },
  { name: 'বিবিসি বাংলা', rss: 'https://feeds.bbci.co.uk/bengali/rss.xml' },
  { name: 'জাগো নিউজ আন্তর্জাতিক', rss: 'https://www.jagonews24.com/rss/international.xml' },
  { name: 'জাগো নিউজ খেলা', rss: 'https://www.jagonews24.com/rss/sports.xml' },
  { name: 'প্রথম আলো খেলা', rss: 'https://www.prothomalo.com/sports/feed' },
];

const ENT_URL_RE = /\/(entertainment|binodon|showbiz|celebrity|lifestyle|cinema|movie|natok|ott|dhallywood|bollywood|hollywood|tollywood|fashion)(\/|-|\.|$)/i;
const ENT_TITLE_RE = /বিনোদন|সিনেমা|চলচ্চিত্র|ওটিটি|ওয়েব সিরিজ|অভিনেত্রী|নায়িকা|শোবিজ|টলিউড|বলিউড|হলিউড|ঢালিউড|গায়িকা|সেলিব্রিটি|টিজার|ট্রেলার|কনসার্ট|রিয়্যালিটি শো|রিয়েলিটি শো/;

async function fetchJson(url: string, ms = 7500): Promise<any> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

function parseFeedTime(p: string): number {
  const s = String(p || '').trim();
  if (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(s)) return Date.parse(s.replace(' ', 'T') + 'Z') || 0;
  const t = Date.parse(s);
  return Number.isNaN(t) ? 0 : Math.min(t, Date.now());
}

interface RawFeedItem {
  title: string;
  link: string;
  time: number;
  source: string;
}

function parseFeedXml(xml: string, srcName: string): RawFeedItem[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  return Array.from(doc.querySelectorAll('item'))
    .slice(0, 12)
    .map((it) => {
      const g = (tag: string) => (it.querySelector(tag)?.textContent || '').trim();
      return {
        title: g('title'),
        link: g('link'),
        time: parseFeedTime(g('pubDate')),
        source: srcName,
      };
    });
}

async function fetchFeedItems(src: { name: string; rss: string }): Promise<RawFeedItem[]> {
  try {
    const f = await fetchJson('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(src.rss), 6500);
    if (f.status && f.status !== 'ok') throw new Error('rss2json');
    const items: RawFeedItem[] = (f.items || []).slice(0, 12).map((i: any) => ({
      title: i.title,
      link: i.link,
      time: parseFeedTime(i.pubDate),
      source: src.name,
    }));
    if (items.length) return items;
  } catch {
    // fallback
  }
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 6500);
  try {
    const r = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(src.rss), { signal: c.signal });
    if (!r.ok) throw new Error(String(r.status));
    return parseFeedXml(await r.text(), src.name);
  } finally {
    clearTimeout(t);
  }
}

export async function fetchLatestNewsStory(): Promise<{ card: StoryCard; news: NewsItem[] } | null> {
  const results = await Promise.allSettled(NEWS_SOURCES.map(fetchFeedItems));
  const now = Date.now();
  let all: RawFeedItem[] = [];
  results.forEach((r) => {
    if (r.status === 'fulfilled' && r.value.length) {
      all = all.concat(r.value);
    }
  });
  all = all
    .map((i) => ({ ...i, title: clip(i.title, 110) }))
    .filter((i) => hasBengaliScript(i.title) && isHttpLink(i.link))
    .filter((i) => !ENT_URL_RE.test(String(i.link || '')) && !ENT_TITLE_RE.test(String(i.title || '')))
    .filter((i) => !i.time || now - i.time < 48 * 3600 * 1000);
  all.sort((a, b) => (b.time || 0) - (a.time || 0));

  const seen = new Set<string>();
  const picked: RawFeedItem[] = [];
  const makeKey = (title: string) => title.replace(/[\s\u200c\u200d।,.\-–:‘’“”"']/g, '').slice(0, 40);

  for (const i of all) {
    const key = makeKey(i.title);
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(i);
    if (picked.length >= 7) break;
  }
  if (!picked.length) return null;

  const news: NewsItem[] = picked.slice(0, 7).map((i) => ({
    t: i.title,
    u: i.link,
    s: i.source,
    d: i.time || 0,
  }));
  const text =
    news.map((n) => `• ${n.t} (${n.s})`).join('\n') +
    '\n— সূত্র: ' +
    [...new Set(news.map((n) => n.s))].join(', ');
  return {
    news,
    card: {
      ...STORY_DEFAULTS[4],
      id: 'st5',
      title: 'সর্বশেষ সংবাদ',
      text,
      news,
    },
  };
}

export async function fetchQuranAndHadithUpdates(
  slot: number,
  skipAyah: boolean,
  skipHadith: boolean
): Promise<{ ayahText?: string; hadithText?: string }> {
  const out: { ayahText?: string; hadithText?: string } = {};

  await Promise.all([
    skipAyah
      ? null
      : (async () => {
          for (let a = 0; a < 4; a++) {
            try {
              const n = ((slot * 37 + a * 911) % 6236) + 1;
              const d = (
                await fetchJson(`https://api.alquran.cloud/v1/ayah/${n}/editions/quran-uthmani,bn.bengali`)
              ).data;
              if (!Array.isArray(d)) continue;
              const ar = d.find((x: any) => x.edition && x.edition.identifier === 'quran-uthmani');
              const bn = d.find((x: any) => x.edition && x.edition.identifier === 'bn.bengali');
              if (!bn || !hasBengaliScript(bn.text) || bn.text.length > 320) continue;
              const sNum = bn.surah.number;
              const surahBn = SURAH_NAMES_BN[sNum] || `সূরা ${bnNum(sNum)}`;
              const arabic = ar && ar.text && ar.text.length < 400 ? ar.text.trim() + '\n\n' : '';
              out.ayahText = `${arabic}“${bn.text.trim()}”\n— সূরা ${surahBn} (${bnNum(sNum)}), আয়াত নং: ${bnNum(bn.numberInSurah)}`;
              return;
            } catch {
              // retry
            }
          }
        })(),
    skipHadith
      ? null
      : (async () => {
          const editions: [string, number, string][] = [
            ['ben-bukhari', 4000, 'সহীহ বুখারী'],
            ['ben-muslim', 3000, 'সহীহ মুসলিম'],
            ['ben-abudawud', 3500, 'সুনানে আবু দাউদ'],
          ];
          for (const [ed, max, name] of editions) {
            for (let a = 0; a < 3; a++) {
              try {
                const n = ((slot * 53 + a * 617) % max) + 1;
                const h = await fetchJson(
                  `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${ed}/${n}.json`
                );
                const first = h.hadiths && h.hadiths[0];
                const t = (h.text || (first && first.text) || '').trim();
                if (!t || !hasBengaliScript(t) || t.length > 380) continue;
                const num = h.hadithnumber || (first && first.hadithnumber) || n;
                out.hadithText = `“${t}”\n— ${name}, হাদিস নং: ${bnNum(num)}`;
                return;
              } catch {
                // retry
              }
            }
          }
        })(),
  ]);

  return out;
}
