import type { AdFreeReaderData, LinkPreviewData, TvProgramItem } from '../types';
import { bnNum, toBnDigits } from './bengali';

export interface ParsedMedia {
  type: 'youtube' | 'youtube_playlist' | 'audio' | 'image' | 'link';
  id?: string;
  playlistId?: string;
  url: string;
  embedSrc?: string;
  activeEmbedSrc?: string;
}

export function extractEmbedSrcFromCode(input: string): string {
  const raw = String(input || '').trim();
  if (!raw) return '';
  const srcMatch = raw.match(/<iframe[^>]*\ssrc=["']([^"']+)["'][^>]*>/i);
  return srcMatch && srcMatch[1] ? srcMatch[1].trim() : raw;
}

export function extractYouTubePlaylistId(urlOrEmbed: string): string {
  const clean = extractEmbedSrcFromCode(urlOrEmbed);
  if (!clean) return '';
  const m = clean.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  return m && m[1] ? m[1] : '';
}

export function extractYouTubeId(urlOrEmbed: string): string {
  const clean = extractEmbedSrcFromCode(urlOrEmbed);
  if (!clean) return '';
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=|youtube-nocookie\.com\/embed\/|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const p of patterns) {
    const m = clean.match(p);
    if (m && m[1]) return m[1];
  }
  return '';
}

export function buildYouTubeEmbedSrc(ytId: string, autoplay = false): string {
  const ap = autoplay ? '&autoplay=1' : '';
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?rel=0&playsinline=1&modestbranding=1${ap}`;
}

export function parseMediaUrl(urlOrEmbed: string): ParsedMedia | null {
  const raw = String(urlOrEmbed || '').trim();
  if (!raw) return null;
  const clean = extractEmbedSrcFromCode(raw);
  const playlistId = extractYouTubePlaylistId(clean);
  const ytId = extractYouTubeId(clean);

  if (playlistId && !ytId) {
    return {
      type: 'youtube_playlist',
      playlistId,
      url: `https://www.youtube.com/playlist?list=${playlistId}`,
      embedSrc: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlistId)}&rel=0&playsinline=1&modestbranding=1`,
    };
  }
  if (ytId) {
    return {
      type: 'youtube',
      id: ytId,
      playlistId,
      url: `https://www.youtube.com/watch?v=${ytId}${playlistId ? '&list=' + playlistId : ''}`,
      embedSrc: buildYouTubeEmbedSrc(ytId, false),
      activeEmbedSrc: buildYouTubeEmbedSrc(ytId, true),
    };
  }
  if (/\.(mp3|wav|m4a|aac|oga|flac)(\?.*)?$/i.test(clean)) {
    return { type: 'audio', url: clean };
  }
  if (
    clean.startsWith('data:image/') ||
    /\.(jpg|jpeg|png|webp|gif|svg|avif|bmp)(\?.*)?$/i.test(clean)
  ) {
    return { type: 'image', url: clean };
  }
  if (/^https?:\/\//i.test(clean)) {
    return { type: 'link', url: clean };
  }
  return null;
}

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;
export function ensureYouTubeIframeAPI(): Promise<void> {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve();
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    document.head.appendChild(s);
    setTimeout(resolve, 5000);
  });
  return ytApiPromise;
}

export function probeYouTubeDurationSeconds(ytId: string, playlistId = ''): Promise<number | null> {
  return new Promise(async (resolve) => {
    await ensureYouTubeIframeAPI();
    if (!window.YT || !window.YT.Player) {
      resolve(null);
      return;
    }
    const holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none';
    const inner = document.createElement('div');
    holder.appendChild(inner);
    document.body.appendChild(holder);
    let done = false;
    let player: any = null;
    const finish = (val: number | null) => {
      if (done) return;
      done = true;
      try {
        if (player && player.destroy) player.destroy();
      } catch {
        // ignore
      }
      if (holder.parentNode) holder.remove();
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), 7000);
    try {
      const opts: any = {
        width: '1',
        height: '1',
        playerVars: { autoplay: 0, controls: 0 },
        events: {
          onReady: (e: any) => {
            const sec = e.target?.getDuration ? e.target.getDuration() : 0;
            if (sec && sec > 0) {
              clearTimeout(timer);
              finish(Math.round(sec));
            }
          },
          onError: () => {
            clearTimeout(timer);
            finish(null);
          },
        },
      };
      if (ytId) opts.videoId = ytId;
      else if (playlistId) opts.playerVars.list = playlistId;
      player = new window.YT.Player(inner, opts);
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

export async function fetchYouTubeMeta(rawInput: string): Promise<{ title: string; durationSec: number | null } | null> {
  const m = parseMediaUrl(rawInput);
  if (!m || (m.type !== 'youtube' && m.type !== 'youtube_playlist')) return null;
  let title = '';
  try {
    const targetUrl =
      m.type === 'youtube_playlist'
        ? `https://www.youtube.com/playlist?list=${m.playlistId}`
        : `https://www.youtube.com/watch?v=${m.id}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const resp = await fetch('https://noembed.com/embed?url=' + encodeURIComponent(targetUrl), { signal: ctrl.signal });
    clearTimeout(t);
    const data = await resp.json();
    if (data && data.title) title = String(data.title).trim();
  } catch {
    // ignore
  }
  const durationSec = await probeYouTubeDurationSeconds(m.id || '', m.playlistId || '');
  return { title, durationSec };
}

export function formatTvDurationBn(item: TvProgramItem): string {
  if (item && item.durationSec && Number(item.durationSec) > 0) {
    const total = Math.round(Number(item.durationSec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    if (s > 0) return `${bnNum(m)} মিনিট ${bnNum(s)} সেকেন্ড`;
    return `${bnNum(m)} মিনিট`;
  }
  const min = Math.max(1, Number(item?.duration) || 15);
  return `${bnNum(min)} মিনিট`;
}

export function formatTvDurationShortBn(item: TvProgramItem): string {
  if (item && item.durationSec && Number(item.durationSec) > 0) {
    const total = Math.round(Number(item.durationSec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${bnNum(m)}:${toBnDigits(String(s).padStart(2, '0'))}`;
  }
  const min = Math.max(1, Number(item?.duration) || 15);
  return `${bnNum(min)} মি.`;
}

export function getTvItemMs(item: TvProgramItem): number {
  if (item && item.durationSec && Number(item.durationSec) > 0) {
    return Math.max(1000, Number(item.durationSec) * 1000);
  }
  return Math.max(1, Number(item?.duration) || 15) * 60000;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function bdKeyFromMs(ms: number): string {
  const d = new Date(ms + 6 * 3600000);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function parseBdTimeToMs(dateKey: string, timeStr: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [h, mi] = (timeStr || '00:00').split(':').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1, h || 0, mi || 0) - 6 * 3600000;
}

export interface TimelineEntry {
  item: TvProgramItem;
  idx: number;
  startMs: number;
  endMs: number;
  durMs: number;
}

export function computeDayScheduleTimeline(
  dateKey: string,
  list: TvProgramItem[],
  startTimeStr = '00:00'
): TimelineEntry[] {
  let cursorMs = parseBdTimeToMs(dateKey, startTimeStr);
  return list.map((item, idx) => {
    const itemStartMs = item.manualStart ? parseBdTimeToMs(dateKey, item.manualStart) : cursorMs;
    let durMs = getTvItemMs(item);
    let itemEndMs = itemStartMs + durMs;
    if (item.manualEnd) {
      let parsedEnd = parseBdTimeToMs(dateKey, item.manualEnd);
      if (parsedEnd <= itemStartMs) {
        parsedEnd += 24 * 3600 * 1000;
      }
      itemEndMs = parsedEnd;
      durMs = Math.max(1000, itemEndMs - itemStartMs);
    }
    cursorMs = itemEndMs;
    return { item, idx, startMs: itemStartMs, endMs: itemEndMs, durMs };
  });
}

const clientPreviewCache = new Map<string, LinkPreviewData>();

function extractBlocksFromHtmlClient(html: string): {
  title: string;
  description: string;
  image: string;
  siteName: string;
  blocks: AdFreeReaderData['blocks'];
} {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const meta = (k: string) =>
    doc.querySelector(`meta[property="${k}"], meta[name="${k}"]`)?.getAttribute('content')?.trim() || '';

  const title = meta('og:title') || meta('twitter:title') || doc.title || '';
  const description = meta('og:description') || meta('twitter:description') || meta('description') || '';
  const image = meta('og:image') || meta('twitter:image') || '';
  const siteName = meta('og:site_name') || '';

  doc
    .querySelectorAll(
      'script, style, noscript, iframe, ins, svg, canvas, form, nav, footer, aside, header, [class*="ad-"], [class*="adsby"], [id*="ad-"], [class*="advertisement"], [class*="sponsored"], [class*="cookie"]'
    )
    .forEach((el) => el.remove());

  const scope = doc.querySelector('article') || doc.querySelector('main') || doc.body;
  const blocks: AdFreeReaderData['blocks'] = [];
  const seen = new Set<string>();
  if (scope) {
    scope.querySelectorAll('h1, h2, h3, h4, p, blockquote, li').forEach((el) => {
      if (blocks.length >= 60) return;
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length < 18) return;
      if (/^(advertisement|sponsored|cookie|subscribe|sign up|log in|share this|follow us)/i.test(txt)) return;
      if (seen.has(txt)) return;
      seen.add(txt);
      const tag = el.tagName.toLowerCase();
      const type: AdFreeReaderData['blocks'][number]['type'] = tag.startsWith('h')
        ? 'h'
        : tag === 'blockquote'
          ? 'quote'
          : tag === 'li'
            ? 'li'
            : 'p';
      blocks.push({ type, text: txt.slice(0, 1800) });
    });
  }
  return { title, description, image, siteName, blocks };
}

export async function fetchLinkPreview(url: string): Promise<LinkPreviewData | null> {
  const clean = String(url || '').trim();
  if (!/^https?:\/\//i.test(clean)) return null;
  if (clientPreviewCache.has(clean)) return clientPreviewCache.get(clean)!;

  try {
    const resp = await fetch('/api/link-preview?url=' + encodeURIComponent(clean));
    const ctype = resp.headers.get('content-type') || '';
    if (resp.ok && ctype.includes('application/json')) {
      const data = (await resp.json()) as LinkPreviewData;
      clientPreviewCache.set(clean, data);
      return data;
    }
  } catch {
    // fallback below for standalone HTML usage
  }

  try {
    const ml = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(clean));
    if (ml.ok) {
      const json = await ml.json();
      const d = json?.data;
      if (d) {
        const u = new URL(clean);
        const domain = u.hostname.replace(/^www\./i, '');
        const preview: LinkPreviewData = {
          url: d.url || clean,
          domain,
          title: String(d.title || domain).slice(0, 180),
          description: String(d.description || '').slice(0, 300),
          image: d.image?.url || '',
          siteName: String(d.publisher || domain).slice(0, 80),
          favicon: d.logo?.url || `${u.origin}/favicon.ico`,
        };
        clientPreviewCache.set(clean, preview);
        return preview;
      }
    }
  } catch {
    // ignore
  }

  try {
    const u = new URL(clean);
    const domain = u.hostname.replace(/^www\./i, '');
    return {
      url: u.href,
      domain,
      title: domain,
      description: u.href,
      image: '',
      siteName: domain,
      favicon: `${u.origin}/favicon.ico`,
    };
  } catch {
    return null;
  }
}

export async function fetchAdFreeReader(url: string): Promise<AdFreeReaderData | null> {
  const clean = String(url || '').trim();
  if (!/^https?:\/\//i.test(clean)) return null;

  try {
    const resp = await fetch('/api/link-reader?url=' + encodeURIComponent(clean));
    const ctype = resp.headers.get('content-type') || '';
    if (resp.ok && ctype.includes('application/json')) {
      return (await resp.json()) as AdFreeReaderData;
    }
  } catch {
    // fallback below for standalone HTML usage
  }

  try {
    const u = new URL(clean);
    const domain = u.hostname.replace(/^www\./i, '');
    const resp = await fetch('https://api.allorigins.win/get?url=' + encodeURIComponent(clean));
    if (resp.ok) {
      const data = await resp.json();
      if (data?.contents) {
        const parsed = extractBlocksFromHtmlClient(String(data.contents));
        return {
          url: clean,
          domain,
          title: parsed.title || domain,
          description: parsed.description,
          image: parsed.image,
          siteName: parsed.siteName || domain,
          favicon: `${u.origin}/favicon.ico`,
          blocks: parsed.blocks,
          unavailable: parsed.blocks.length === 0,
        };
      }
    }
  } catch {
    // ignore
  }

  try {
    const u = new URL(clean);
    const domain = u.hostname.replace(/^www\./i, '');
    return {
      url: clean,
      domain,
      title: domain,
      description: '',
      image: '',
      siteName: domain,
      favicon: `${u.origin}/favicon.ico`,
      blocks: [],
      unavailable: true,
    };
  } catch {
    return null;
  }
}
