import { Platform, PLATFORMS, MESSENGER_DOMAINS } from './types';

/**
 * Detect which platform a URL belongs to.
 */
export function detectPlatform(url: string): Platform | null {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    for (const [id, meta] of Object.entries(PLATFORMS)) {
      if (meta.urlPatterns.some((p) => p.test(hostname))) {
        return id as Platform;
      }
    }

    // Any valid URL → classify as "blog" (generic web content)
    if (parsed.protocol.startsWith('http')) {
      return 'blog';
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Check if a URL is from a messenger (not a content platform).
 * If so, try to extract the actual content URL from shared text.
 */
export function isMessengerUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return MESSENGER_DOMAINS.some((p) => p.test(hostname));
  } catch {
    return false;
  }
}

/**
 * Extract all URLs from a text string.
 * Used to find the real content URL when shared via messenger.
 */
export function extractUrlsFromText(text: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"')\]]+/g;
  return (text.match(urlRegex) || []).map((u) => u.replace(/[.,;:!?]+$/, ''));
}

/**
 * Smart URL resolver: if the URL is from a messenger, try to find the
 * actual content URL. Returns the best URL to archive.
 */
export function resolveContentUrl(url: string, sharedText?: string): string {
  // If the URL itself is NOT from a messenger, use it directly
  if (!isMessengerUrl(url)) {
    return url;
  }

  // If there's shared text, extract URLs from it
  if (sharedText) {
    const urls = extractUrlsFromText(sharedText);
    // Find the first URL that's NOT a messenger URL
    const contentUrl = urls.find((u) => !isMessengerUrl(u));
    if (contentUrl) return contentUrl;
  }

  // Telegram t.me links can contain actual content (public channel posts)
  // so fall through and use the original URL
  return url;
}

/**
 * Normalize a social media URL to a canonical form.
 */
export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);

    // Remove tracking parameters
    const trackingParams = [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
      'ref', 'ref_src', 'ref_url', 's', 'fbclid', 'igshid', 'igsh',
      'feature', 'si', 'context',
    ];
    trackingParams.forEach((p) => parsed.searchParams.delete(p));

    // Twitter/X: normalize x.com → twitter.com
    if (parsed.hostname === 'x.com') {
      parsed.hostname = 'twitter.com';
    }

    // YouTube: normalize youtu.be → youtube.com/watch
    if (parsed.hostname === 'youtu.be') {
      const videoId = parsed.pathname.slice(1);
      parsed.hostname = 'www.youtube.com';
      parsed.pathname = '/watch';
      parsed.searchParams.set('v', videoId);
    }

    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * Extract the post/video ID from a URL.
 */
export function extractPostId(url: string, platform: Platform): string | null {
  try {
    const parsed = new URL(url);

    switch (platform) {
      case 'twitter': {
        const match = parsed.pathname.match(/\/status\/(\d+)/);
        return match?.[1] ?? null;
      }
      case 'instagram': {
        const match = parsed.pathname.match(/\/(p|reel)\/([A-Za-z0-9_-]+)/);
        return match?.[2] ?? null;
      }
      case 'youtube': {
        return parsed.searchParams.get('v') ?? parsed.pathname.slice(1) ?? null;
      }
      case 'threads': {
        const match = parsed.pathname.match(/\/post\/([A-Za-z0-9_-]+)/);
        return match?.[1] ?? null;
      }
      case 'reddit': {
        const match = parsed.pathname.match(/\/comments\/([A-Za-z0-9]+)/);
        return match?.[1] ?? null;
      }
      case 'github': {
        // github.com/<user>/<repo>
        return parsed.pathname.slice(1) || null;
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}
