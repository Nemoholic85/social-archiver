import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';

// ─── Archived Posts ──────────────────────────────────────
export const posts = pgTable(
  'posts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    url: text('url').notNull().unique(),
    platform: text('platform').notNull(), // twitter | instagram | youtube | threads | ...
    title: text('title'),
    content: text('content'),
    author: text('author'),
    authorUrl: text('author_url'),
    authorAvatar: text('author_avatar'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    thumbnailUrl: text('thumbnail_url'),
    mediaUrls: jsonb('media_urls').$type<string[]>().default([]),
    likes: integer('likes'),
    comments: integer('comments'),
    shares: integer('shares'),
    views: integer('views'),
    tags: jsonb('tags').$type<string[]>().default([]),
    notes: text('notes'),
    isFavorite: boolean('is_favorite').default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_posts_platform').on(table.platform),
    index('idx_posts_created_at').on(table.createdAt),
    index('idx_posts_is_favorite').on(table.isFavorite),
  ]
);

export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;
