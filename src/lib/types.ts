// ─── Platform Types ───────────────────────────────────────
export type Platform =
  | "twitter"
  | "instagram"
  | "youtube"
  | "threads"
  | "facebook"
  | "reddit"
  | "linkedin"
  | "github"
  | "telegram"
  | "blog";

export interface PlatformMeta {
  id: Platform;
  name: string;
  icon: string;
  color: string;
  urlPatterns: RegExp[];
}

export const PLATFORMS: Record<Platform, PlatformMeta> = {
  twitter: {
    id: "twitter",
    name: "X (Twitter)",
    icon: "𝕏",
    color: "#000000",
    urlPatterns: [/twitter\.com/, /x\.com/],
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    icon: "📸",
    color: "#E4405F",
    urlPatterns: [/instagram\.com/],
  },
  youtube: {
    id: "youtube",
    name: "YouTube",
    icon: "▶️",
    color: "#FF0000",
    urlPatterns: [/youtube\.com/, /youtu\.be/],
  },
  threads: {
    id: "threads",
    name: "Threads",
    icon: "🧵",
    color: "#000000",
    urlPatterns: [/threads\.net/],
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    icon: "📘",
    color: "#1877F2",
    urlPatterns: [/facebook\.com/, /fb\.watch/],
  },
  reddit: {
    id: "reddit",
    name: "Reddit",
    icon: "🤖",
    color: "#FF4500",
    urlPatterns: [/reddit\.com/],
  },
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    icon: "💼",
    color: "#0A66C2",
    urlPatterns: [/linkedin\.com/],
  },
  github: {
    id: "github",
    name: "GitHub",
    icon: "🐙",
    color: "#333333",
    urlPatterns: [/github\.com/, /gist\.github\.com/],
  },
  telegram: {
    id: "telegram",
    name: "Telegram",
    icon: "✈️",
    color: "#26A5E4",
    urlPatterns: [/t\.me/, /telegram\.me/],
  },
  blog: {
    id: "blog",
    name: "Blog / Web",
    icon: "📝",
    color: "#6B7280",
    urlPatterns: [
      /medium\.com/,
      /dev\.to/,
      /velog\.io/,
      /tistory\.com/,
      /naver\.com\/blog/,
      /brunch\.co\.kr/,
      /substack\.com/,
      /hashnode\.dev/,
      /notion\.so/,
      /blog\./,
    ],
  },
};

// ─── Messenger Domains (not content platforms) ────────────
// When a URL comes from these, try to find the actual content URL inside
export const MESSENGER_DOMAINS = [
  /t\.me/,
  /telegram\.me/,
  /kakaotalk/,
  /kakao\.com/,
  /line\.me/,
  /wa\.me/,
  /whatsapp\.com/,
];

// ─── Scraped Post ─────────────────────────────────────────
export interface ScrapedPost {
  url: string;
  platform: Platform;
  title: string | null;
  content: string | null;
  author: string | null;
  authorUrl: string | null;
  authorAvatar: string | null;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  mediaUrls: string[];
  engagement: {
    likes?: number;
    comments?: number;
    shares?: number;
    views?: number;
  };
  tags: string[];
  raw: Record<string, unknown>;
}

// ─── Database Post ────────────────────────────────────────
export interface ArchivedPost {
  id: string;
  url: string;
  platform: Platform;
  title: string | null;
  content: string | null;
  author: string | null;
  author_url: string | null;
  author_avatar: string | null;
  published_at: string | null;
  thumbnail_url: string | null;
  media_urls: string[];
  likes: number | null;
  comments: number | null;
  shares: number | null;
  views: number | null;
  tags: string[];
  notes: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

// ─── API ──────────────────────────────────────────────────
export interface ArchiveRequest {
  url: string;
  tags?: string[];
  notes?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
