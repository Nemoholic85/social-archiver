import * as cheerio from 'cheerio';
import type { ScrapedPost, Platform } from './types';

// ─── Base Scraper ─────────────────────────────────────────

async function fetchPage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
    },
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }

  return res.text();
}

/**
 * Extract OpenGraph / meta tag data — universal fallback for all platforms.
 */
function extractMetaTags(html: string, url: string, platform: Platform): ScrapedPost {
  const $ = cheerio.load(html);

  const og = (prop: string) =>
    $(`meta[property="og:${prop}"]`).attr('content') ??
    $(`meta[name="og:${prop}"]`).attr('content') ??
    null;

  const twitter = (name: string) =>
    $(`meta[name="twitter:${name}"]`).attr('content') ??
    $(`meta[property="twitter:${name}"]`).attr('content') ??
    null;

  const title = og('title') ?? twitter('title') ?? $('title').text().trim() ?? null;
  const content = og('description') ?? twitter('description') ?? $('meta[name="description"]').attr('content') ?? null;
  const thumbnailUrl = og('image') ?? twitter('image') ?? null;
  const author = og('site_name') ?? $('meta[name="author"]').attr('content') ?? null;
  const publishedAt = $('meta[property="article:published_time"]').attr('content') ??
    $('meta[name="date"]').attr('content') ?? null;

  return {
    url,
    platform,
    title,
    content,
    author,
    authorUrl: null,
    authorAvatar: null,
    publishedAt,
    thumbnailUrl,
    mediaUrls: thumbnailUrl ? [thumbnailUrl] : [],
    engagement: {},
    tags: [],
    raw: {},
  };
}

// ─── Platform-Specific Scrapers ──────────────────────────

function scrapeTwitter(html: string, url: string): Partial<ScrapedPost> {
  const $ = cheerio.load(html);

  // X/Twitter renders client-side, so OG meta is the best we get without a headless browser.
  // The author handle is often in the URL.
  const pathMatch = url.match(/(?:twitter|x)\.com\/(@?\w+)\/status/);
  const author = pathMatch ? `@${pathMatch[1].replace('@', '')}` : null;
  const authorUrl = author ? `https://x.com/${author.replace('@', '')}` : null;

  return { author, authorUrl };
}

function scrapeYouTube(html: string, url: string): Partial<ScrapedPost> {
  const $ = cheerio.load(html);

  const author = $('link[itemprop="name"]').attr('content') ??
    $('span[itemprop="author"] link[itemprop="name"]').attr('content') ?? null;
  const authorUrl = $('span[itemprop="author"] link[itemprop="url"]').attr('href') ?? null;

  // Attempt to extract view count from meta
  const viewStr = $('meta[itemprop="interactionCount"]').attr('content');
  const views = viewStr ? parseInt(viewStr, 10) : undefined;

  // Published date
  const publishedAt = $('meta[itemprop="datePublished"]').attr('content') ??
    $('meta[itemprop="uploadDate"]').attr('content') ?? null;

  return { author, authorUrl, publishedAt, engagement: { views } };
}

function scrapeInstagram(html: string, url: string): Partial<ScrapedPost> {
  const pathMatch = url.match(/instagram\.com\/([^/]+)/);
  const author = pathMatch && !['p', 'reel', 'stories'].includes(pathMatch[1])
    ? `@${pathMatch[1]}`
    : null;
  const authorUrl = author ? `https://instagram.com/${author.replace('@', '')}` : null;

  return { author, authorUrl };
}

function scrapeThreads(html: string, url: string): Partial<ScrapedPost> {
  const pathMatch = url.match(/threads\.net\/@?(\w+)/);
  const author = pathMatch ? `@${pathMatch[1]}` : null;
  const authorUrl = author ? `https://threads.net/@${author.replace('@', '')}` : null;

  return { author, authorUrl };
}

// ─── oEmbed Fetcher (YouTube, Twitter, Instagram, etc.) ──

interface OEmbedData {
  title?: string;
  author_name?: string;
  author_url?: string;
  thumbnail_url?: string;
  html?: string;
}

const OEMBED_ENDPOINTS: Partial<Record<Platform, string>> = {
  youtube: 'https://www.youtube.com/oembed',
  twitter: 'https://publish.twitter.com/oembed',
};

async function fetchOEmbed(url: string, platform: Platform): Promise<OEmbedData | null> {
  const endpoint = OEMBED_ENDPOINTS[platform];
  if (!endpoint) return null;

  try {
    const oembedUrl = `${endpoint}?url=${encodeURIComponent(url)}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

// ─── Main Scraper Entry ──────────────────────────────────

export async function scrapeUrl(url: string, platform: Platform): Promise<ScrapedPost> {
  // 1. Fetch oEmbed data (fast, structured)
  const oembed = await fetchOEmbed(url, platform);

  // 2. Fetch HTML and extract meta tags
  let html: string;
  try {
    html = await fetchPage(url);
  } catch {
    // If fetch fails, build from oEmbed only
    return {
      url,
      platform,
      title: oembed?.title ?? null,
      content: null,
      author: oembed?.author_name ?? null,
      authorUrl: oembed?.author_url ?? null,
      authorAvatar: null,
      publishedAt: null,
      thumbnailUrl: oembed?.thumbnail_url ?? null,
      mediaUrls: oembed?.thumbnail_url ? [oembed.thumbnail_url] : [],
      engagement: {},
      tags: [],
      raw: { oembed },
    };
  }

  // 3. Extract base data from meta tags
  const base = extractMetaTags(html, url, platform);

  // 4. Run platform-specific parser
  let platformData: Partial<ScrapedPost> = {};
  switch (platform) {
    case 'twitter':
      platformData = scrapeTwitter(html, url);
      break;
    case 'youtube':
      platformData = scrapeYouTube(html, url);
      break;
    case 'instagram':
      platformData = scrapeInstagram(html, url);
      break;
    case 'threads':
      platformData = scrapeThreads(html, url);
      break;
  }

  // 5. Merge: oEmbed → meta tags → platform-specific (priority: right wins)
  const merged: ScrapedPost = {
    ...base,
    title: platformData.title ?? oembed?.title ?? base.title,
    author: platformData.author ?? oembed?.author_name ?? base.author,
    authorUrl: platformData.authorUrl ?? oembed?.author_url ?? base.authorUrl,
    thumbnailUrl: platformData.thumbnailUrl ?? oembed?.thumbnail_url ?? base.thumbnailUrl,
    publishedAt: platformData.publishedAt ?? base.publishedAt,
    engagement: { ...base.engagement, ...platformData.engagement },
    raw: { oembed, ...base.raw },
  };

  // Ensure mediaUrls includes thumbnail
  if (merged.thumbnailUrl && !merged.mediaUrls.includes(merged.thumbnailUrl)) {
    merged.mediaUrls = [merged.thumbnailUrl, ...merged.mediaUrls];
  }

  return merged;
}
