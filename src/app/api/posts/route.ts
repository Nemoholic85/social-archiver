import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { posts } from '@/lib/schema';
import { scrapeUrl } from '@/lib/scraper';
import { detectPlatform, normalizeUrl, resolveContentUrl } from '@/lib/platform-detect';
import { eq, desc } from 'drizzle-orm';
import type { ApiResponse, ArchiveRequest, ArchivedPost } from '@/lib/types';
import { corsHeaders, handleCors } from '@/lib/cors';

// ─── OPTIONS (CORS preflight) ─────────────────────────────
export async function OPTIONS(req: NextRequest) {
  return handleCors(req);
}

// ─── GET /api/posts — List all archived posts ────────────
export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const allPosts = await db
      .select()
      .from(posts)
      .orderBy(desc(posts.createdAt));

    return NextResponse.json<ApiResponse<typeof allPosts>>({
      success: true,
      data: allPosts,
    }, { headers: corsHeaders(req) });
  } catch (error) {
    console.error('Failed to fetch posts:', error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: 'Failed to fetch posts' },
      { status: 500 }
    );
  }
}

// ─── POST /api/posts — Archive a new post ────────────────
export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    const body: ArchiveRequest = await req.json();
    const { url: rawUrl, tags = [], notes } = body;

    if (!rawUrl || typeof rawUrl !== 'string') {
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'URL is required' },
        { status: 400 }
      );
    }

    // Smart resolve: if shared from messenger, extract real content URL
    const resolvedUrl = resolveContentUrl(rawUrl, notes);

    // Normalize and detect platform
    const normalizedUrl = normalizeUrl(resolvedUrl);
    const platform = detectPlatform(normalizedUrl);

    if (!platform) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'Unsupported platform. Supported: X, Instagram, YouTube, Threads, Facebook, Reddit, LinkedIn' },
        { status: 400 }
      );
    }

    // Check for duplicates
    const existing = await db
      .select({ id: posts.id })
      .from(posts)
      .where(eq(posts.url, normalizedUrl))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'This post is already archived' },
        { status: 409 }
      );
    }

    // Scrape post data
    const scraped = await scrapeUrl(normalizedUrl, platform);

    // Insert into DB
    const [inserted] = await db
      .insert(posts)
      .values({
        url: normalizedUrl,
        platform: scraped.platform,
        title: scraped.title,
        content: scraped.content,
        author: scraped.author,
        authorUrl: scraped.authorUrl,
        authorAvatar: scraped.authorAvatar,
        publishedAt: scraped.publishedAt ? new Date(scraped.publishedAt) : null,
        thumbnailUrl: scraped.thumbnailUrl,
        mediaUrls: scraped.mediaUrls,
        likes: scraped.engagement.likes ?? null,
        comments: scraped.engagement.comments ?? null,
        shares: scraped.engagement.shares ?? null,
        views: scraped.engagement.views ?? null,
        tags,
        notes: notes ?? null,
      })
      .returning();

    return NextResponse.json<ApiResponse<typeof inserted>>({
      success: true,
      data: inserted,
    }, { status: 201, headers: corsHeaders(req) });
  } catch (error) {
    console.error('Failed to archive post:', error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: 'Failed to archive post' },
      { status: 500 }
    );
  }
}
