import express from 'express';
import fs from 'fs';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === '::1' || norm === '::' || norm.startsWith('fc') || norm.startsWith('fd') || norm.startsWith('fe80')) {
      return true;
    }
    if (norm.startsWith('::ffff:')) {
      return isPrivateIp(norm.slice(7));
    }
    return false;
  }
  return true;
}

async function validatePublicHttpUrl(rawUrl: string): Promise<URL | null> {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return null;
    }
    if (net.isIP(host)) {
      return isPrivateIp(host) ? null : parsed;
    }
    const records = await dns.lookup(host, { all: true }).catch(() => []);
    if (!records.length) return null;
    if (records.some((r) => isPrivateIp(r.address))) return null;
    return parsed;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const n = Number(num);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function extractMetaTag(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["'][^>]*>`,
    'i'
  );
  const m = html.match(re1) || html.match(re2);
  return m && m[1] ? decodeHtmlEntities(m[1].trim()) : '';
}

function resolveMaybeRelative(base: URL, candidate: string): string {
  if (!candidate) return '';
  try {
    const resolved = new URL(candidate, base.href);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.href;
    }
    return '';
  } catch {
    return '';
  }
}

async function fetchPublicHtml(target: URL): Promise<{ html: string; finalUrl: URL } | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7500);
  try {
    const resp = await fetch(target.href, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BoithokkhanaReader/1.0)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    if (!resp.ok) return null;
    const finalUrl = await validatePublicHttpUrl(resp.url || target.href);
    if (!finalUrl) return null;
    const ctype = (resp.headers.get('content-type') || '').toLowerCase();
    if (!ctype.includes('text/html') && !ctype.includes('application/xhtml+xml') && !ctype.includes('text/plain')) {
      return null;
    }
    const text = await resp.text();
    return { html: text.slice(0, 800_000), finalUrl };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildLinkPreview(html: string, finalUrl: URL) {
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleTag = titleTagMatch ? stripTags(titleTagMatch[1]) : '';
  const title =
    extractMetaTag(html, 'og:title') ||
    extractMetaTag(html, 'twitter:title') ||
    titleTag ||
    finalUrl.hostname;

  const description =
    extractMetaTag(html, 'og:description') ||
    extractMetaTag(html, 'twitter:description') ||
    extractMetaTag(html, 'description') ||
    '';

  const rawImg =
    extractMetaTag(html, 'og:image') ||
    extractMetaTag(html, 'twitter:image') ||
    extractMetaTag(html, 'twitter:image:src') ||
    '';
  const image = resolveMaybeRelative(finalUrl, rawImg);

  const siteName =
    extractMetaTag(html, 'og:site_name') ||
    finalUrl.hostname.replace(/^www\./i, '');

  const iconMatch = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>/i)
    || html.match(/<link[^>]+href=["']([^"']+)["'][^>]*rel=["'][^"']*icon[^"']*["'][^>]*>/i);
  const favicon = iconMatch && iconMatch[1]
    ? resolveMaybeRelative(finalUrl, iconMatch[1])
    : `${finalUrl.origin}/favicon.ico`;

  return {
    url: finalUrl.href,
    domain: finalUrl.hostname.replace(/^www\./i, ''),
    title: title.slice(0, 180),
    description: description.slice(0, 300),
    image,
    siteName: siteName.slice(0, 80),
    favicon,
  };
}

interface ReaderBlock {
  type: 'h' | 'p' | 'li' | 'quote';
  text: string;
}

function extractAdFreeReader(html: string, finalUrl: URL) {
  const preview = buildLinkPreview(html, finalUrl);

  // Strip scripts, styles, iframes, SVGs, forms, nav, footer, aside, and common ad containers
  let cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|iframe|ins|svg|canvas|form|nav|footer|aside|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<div[^>]+(?:class|id)=["'][^"']*(?:adsby|ad-slot|ad-banner|ad-container|advertisement|sponsored|promo-box|popup-banner|cookie-banner)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, ' ');

  const articleMatch = cleaned.match(/<article[^>]*>([\s\S]*?)<\/article>/i)
    || cleaned.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const scope = articleMatch && articleMatch[1].length > 250 ? articleMatch[1] : cleaned;

  const blocks: ReaderBlock[] = [];
  const blockRe = /<(h1|h2|h3|h4|p|blockquote|li)[^>]*>([\s\S]*?)<\/\1>/gi;
  const seen = new Set<string>();
  let m: RegExpExecArray | null;

  while ((m = blockRe.exec(scope)) !== null) {
    const tag = m[1].toLowerCase();
    const txt = stripTags(m[2]);
    if (!txt || txt.length < 18) continue;
    if (/^(advertisement|sponsored|cookie|subscribe|sign up|log in|share this|follow us)/i.test(txt)) continue;
    if (seen.has(txt)) continue;
    seen.add(txt);

    let type: ReaderBlock['type'] = 'p';
    if (tag.startsWith('h')) type = 'h';
    else if (tag === 'blockquote') type = 'quote';
    else if (tag === 'li') type = 'li';

    blocks.push({ type, text: txt.slice(0, 1800) });
    if (blocks.length >= 60) break;
  }

  return {
    ...preview,
    blocks,
  };
}

const previewCache = new Map<string, { ts: number; data: ReturnType<typeof buildLinkPreview> }>();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/link-preview', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }

    const cached = previewCache.get(rawUrl);
    if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
      res.json(cached.data);
      return;
    }

    const validated = await validatePublicHttpUrl(rawUrl);
    if (!validated) {
      res.status(400).json({ error: 'Unsafe or invalid URL' });
      return;
    }

    const fetched = await fetchPublicHtml(validated);
    if (!fetched) {
      const fallback = {
        url: validated.href,
        domain: validated.hostname.replace(/^www\./i, ''),
        title: validated.hostname.replace(/^www\./i, ''),
        description: validated.href,
        image: '',
        siteName: validated.hostname.replace(/^www\./i, ''),
        favicon: `${validated.origin}/favicon.ico`,
      };
      res.json(fallback);
      return;
    }

    const data = buildLinkPreview(fetched.html, fetched.finalUrl);
    previewCache.set(rawUrl, { ts: Date.now(), data });
    if (previewCache.size > 200) {
      const firstKey = previewCache.keys().next().value;
      if (firstKey) previewCache.delete(firstKey);
    }
    res.json(data);
  });

  app.get('/api/link-reader', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }
    const validated = await validatePublicHttpUrl(rawUrl);
    if (!validated) {
      res.status(400).json({ error: 'Unsafe or invalid URL' });
      return;
    }

    const fetched = await fetchPublicHtml(validated);
    if (!fetched) {
      res.json({
        url: validated.href,
        domain: validated.hostname.replace(/^www\./i, ''),
        title: validated.hostname.replace(/^www\./i, ''),
        description: '',
        image: '',
        siteName: validated.hostname.replace(/^www\./i, ''),
        favicon: `${validated.origin}/favicon.ico`,
        blocks: [],
        unavailable: true,
      });
      return;
    }

    const readerData = extractAdFreeReader(fetched.html, fetched.finalUrl);
    res.json({ ...readerData, unavailable: readerData.blocks.length === 0 });
  });

  app.get('/download-html', (_req, res) => {
    const candidates = [
      path.resolve(__dirname, 'public', 'boithokkhana.html'),
      path.resolve(__dirname, 'dist', 'boithokkhana.html'),
    ];
    const target = candidates.find((p) => fs.existsSync(p));
    if (!target) {
      res.status(404).send('HTML file is not built yet.');
      return;
    }
    res.download(target, 'boithokkhana.html');
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Server running on http://0.0.0.0:3000');
  });
}

startServer();
