'use client';

import { useState, useEffect, useCallback } from 'react';
import { PLATFORMS } from '@/lib/types';
import type { Platform } from '@/lib/types';
import type { Post } from '@/lib/schema';

// ─── Platform Badge ───────────────────────────────────────

function PlatformBadge({ platform }: { platform: string }) {
  const meta = PLATFORMS[platform as Platform];
  if (!meta) return <span className="platform-badge">{platform}</span>;

  return (
    <span className="platform-badge">
      <span className="platform-icon">{meta.icon}</span>
      {meta.id}
    </span>
  );
}

// ─── Post Card ────────────────────────────────────────────

function PostCard({
  post,
  onToggleFavorite,
  onDelete,
}: {
  post: Post;
  onToggleFavorite: (id: string, current: boolean) => void;
  onDelete: (id: string) => void;
}) {
  const timeAgo = getTimeAgo(new Date(post.createdAt));

  return (
    <article className="post-card animate-fade-in">
      {post.thumbnailUrl && (
        <div className="post-thumbnail">
          <img src={post.thumbnailUrl} alt="" loading="lazy" />
        </div>
      )}

      <div className="post-body">
        <div className="post-header">
          <PlatformBadge platform={post.platform} />
          <span className="post-time">{timeAgo}</span>
        </div>

        {post.author && (
          <a
            href={post.authorUrl ?? '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="post-author"
          >
            {post.author}
          </a>
        )}

        {post.title && <h3 className="post-title">{post.title}</h3>}

        {post.content && (
          <p className="post-content">{truncate(post.content, 200)}</p>
        )}

        {post.tags && (post.tags as string[]).length > 0 && (
          <div className="post-tags">
            {(post.tags as string[]).map((tag) => (
              <span key={tag} className="tag">#{tag}</span>
            ))}
          </div>
        )}

        <div className="post-actions">
          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            className="action-btn"
            title="원본 보기"
          >
            ↗
          </a>
          <button
            className={`action-btn ${post.isFavorite ? 'is-favorite' : ''}`}
            onClick={() => onToggleFavorite(post.id, post.isFavorite ?? false)}
            title={post.isFavorite ? '즐겨찾기 해제' : '즐겨찾기'}
          >
            {post.isFavorite ? '★' : '☆'}
          </button>
          <button
            className="action-btn action-delete"
            onClick={() => onDelete(post.id)}
            title="삭제"
          >
            [x]
          </button>
        </div>
      </div>
    </article>
  );
}

// ─── Archive Form ─────────────────────────────────────────

function ArchiveForm({ onArchived }: { onArchived: () => void }) {
  const [url, setUrl] = useState('');
  const [tags, setTags] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setUrl('');
      setTags('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
      onArchived();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'archive failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="archive-form" onSubmit={handleSubmit}>
      <div className="form-row">
        <input
          type="url"
          className="url-input"
          placeholder="$ paste sns url here..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={loading}
          required
        />
        <button
          type="submit"
          className={`archive-btn ${success ? 'success' : ''}`}
          disabled={loading || !url.trim()}
        >
          {loading ? '$ archiving...' : success ? '$ archived ✓' : '$ archive'}
        </button>
      </div>
      <input
        type="text"
        className="tags-input"
        placeholder="tags: design, inspiration, dev (comma separated)"
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        disabled={loading}
      />
      {error && <p className="form-error">[!] {error}</p>}
    </form>
  );
}

// ─── Filter Tabs ──────────────────────────────────────────

function FilterTabs({
  active,
  onSelect,
  counts,
}: {
  active: string;
  onSelect: (p: string) => void;
  counts: Record<string, number>;
}) {
  const filters = [
    { id: 'all', label: 'all' },
    { id: 'favorites', label: '★ favorites', isFav: true },
    ...Object.entries(PLATFORMS).map(([id, meta]) => ({
      id,
      label: `${meta.icon} ${meta.id}`,
    })),
  ];

  return (
    <div className="filter-tabs">
      {filters.map(({ id, label }) => {
        const count = id === 'all'
          ? Object.values(counts).reduce((a, b) => a + b, 0)
          : counts[id] ?? 0;

        return (
          <button
            key={id}
            className={`filter-tab ${active === id ? 'active' : ''}`}
            onClick={() => onSelect(id)}
          >
            {label}
            {count > 0 && <span className="tab-count">[{count}]</span>}
          </button>
        );
      })}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────

export default function Home() {
  const [allPosts, setAllPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchPosts = useCallback(async () => {
    try {
      const res = await fetch('/api/posts');
      const data = await res.json();
      if (data.success) setAllPosts(data.data ?? []);
    } catch (err) {
      console.error('failed to fetch posts:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleToggleFavorite = async (id: string, current: boolean) => {
    setAllPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isFavorite: !current } : p))
    );

    try {
      await fetch(`/api/posts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isFavorite: !current }),
      });
    } catch {
      setAllPosts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isFavorite: current } : p))
      );
    }
  };

  const handleDelete = async (id: string) => {
    const previous = allPosts;
    setAllPosts((prev) => prev.filter((p) => p.id !== id));

    try {
      const res = await fetch(`/api/posts/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) setAllPosts(previous);
    } catch {
      setAllPosts(previous);
    }
  };

  const filteredPosts = allPosts.filter((post) => {
    if (filter === 'all') return true;
    if (filter === 'favorites') return post.isFavorite;
    return post.platform === filter;
  });

  const counts: Record<string, number> = {};
  allPosts.forEach((post) => {
    counts[post.platform] = (counts[post.platform] ?? 0) + 1;
  });
  counts['favorites'] = allPosts.filter((p) => p.isFavorite).length;

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="app-header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">&gt;</span>
            <h1>social_archiver</h1>
          </div>
          <p className="header-subtitle">// save what matters from your social feeds</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {/* Archive Form */}
        <section className="animate-slide-up">
          <p className="section-form-label">// archive a post</p>
          <ArchiveForm onArchived={fetchPosts} />
        </section>

        {/* Filters */}
        <section className="section-filters">
          <FilterTabs active={filter} onSelect={setFilter} counts={counts} />
        </section>

        {/* Timeline */}
        <section>
          <p className="section-label" style={{ marginBottom: 16 }}>// recent archives</p>
          {loading ? (
            <div className="skeleton-grid">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 180 }} />
              ))}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">&gt;_</span>
              <p>no archives yet</p>
              <p className="empty-hint">paste a sns url above to get started</p>
            </div>
          ) : (
            <div className="posts-grid">
              {filteredPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onToggleFavorite={handleToggleFavorite}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

// ─── Utils ────────────────────────────────────────────────

function truncate(str: string, max: number) {
  return str.length > max ? str.slice(0, max) + '...' : str;
}

function getTimeAgo(date: Date) {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}
