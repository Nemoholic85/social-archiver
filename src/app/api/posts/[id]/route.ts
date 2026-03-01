import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { posts } from '@/lib/schema';
import { eq } from 'drizzle-orm';
import type { ApiResponse } from '@/lib/types';

// ─── DELETE /api/posts/[id] ──────────────────────────────
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const db = getDb();
    const { id } = await params;
    const [deleted] = await db.delete(posts).where(eq(posts.id, id)).returning();

    if (!deleted) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse>({ success: true });
  } catch (error) {
    console.error('Failed to delete post:', error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: 'Failed to delete post' },
      { status: 500 }
    );
  }
}

// ─── PATCH /api/posts/[id] — Toggle favorite, update tags/notes ─
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const db = getDb();
    const { id } = await params;
    const body = await req.json();

    const updateData: Record<string, unknown> = { updatedAt: new Date() };

    if (typeof body.isFavorite === 'boolean') updateData.isFavorite = body.isFavorite;
    if (Array.isArray(body.tags)) updateData.tags = body.tags;
    if (typeof body.notes === 'string') updateData.notes = body.notes;

    const [updated] = await db
      .update(posts)
      .set(updateData)
      .where(eq(posts.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse<typeof updated>>({
      success: true,
      data: updated,
    });
  } catch (error) {
    console.error('Failed to update post:', error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: 'Failed to update post' },
      { status: 500 }
    );
  }
}
