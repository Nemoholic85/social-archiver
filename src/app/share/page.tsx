'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';

function ShareContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'idle'>('idle');
  const [message, setMessage] = useState('');

  const sharedUrl = searchParams.get('url') || '';
  const sharedText = searchParams.get('text') || '';
  const sharedTitle = searchParams.get('title') || '';

  // Extract URL from shared text (some apps put it in text, not url)
  const extractedUrl = sharedUrl || extractUrl(sharedText) || '';

  useEffect(() => {
    if (extractedUrl) {
      archiveShared(extractedUrl);
    }
  }, [extractedUrl]);

  async function archiveShared(url: string) {
    setStatus('loading');
    setMessage('$ archiving...');

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      const data = await res.json();

      if (data.success) {
        setStatus('success');
        setMessage('> archived ✓');
        setTimeout(() => router.push('/'), 1500);
      } else {
        setStatus('error');
        setMessage(`[!] ${data.error}`);
      }
    } catch {
      setStatus('error');
      setMessage('[!] archive failed');
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">&gt;</span>
            <h1>social_archiver</h1>
          </div>
          <p className="header-subtitle">// incoming share</p>
        </div>
      </header>

      <main className="main-content" style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center',
        minHeight: '60vh',
        gap: '24px'
      }}>
        {!extractedUrl ? (
          <div className="empty-state">
            <span className="empty-icon">[!]</span>
            <p>no url detected in shared content</p>
            <p className="empty-hint">
              shared: {sharedTitle || sharedText || 'nothing'}
            </p>
            <button
              className="archive-btn"
              style={{ marginTop: 16 }}
              onClick={() => router.push('/')}
            >
              $ go to dashboard
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <p className="section-label" style={{ marginBottom: 12 }}>// shared url</p>
            <p style={{ 
              fontSize: 13, 
              fontFamily: 'monospace', 
              color: '#6B7280',
              wordBreak: 'break-all',
              maxWidth: 400
            }}>
              {extractedUrl}
            </p>

            <div style={{ marginTop: 32, fontSize: 24 }}>
              {status === 'loading' && (
                <span style={{ color: '#F59E0B' }}>⏳</span>
              )}
              {status === 'success' && (
                <span style={{ color: '#10B981' }}>✓</span>
              )}
              {status === 'error' && (
                <span style={{ color: '#EF4444' }}>✗</span>
              )}
            </div>

            <p style={{ 
              marginTop: 12, 
              fontFamily: 'monospace', 
              fontSize: 14,
              color: status === 'success' ? '#10B981' : status === 'error' ? '#EF4444' : '#F59E0B'
            }}>
              {message}
            </p>

            {status === 'error' && (
              <button
                className="archive-btn"
                style={{ marginTop: 16 }}
                onClick={() => router.push('/')}
              >
                $ go to dashboard
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function SharePage() {
  return (
    <Suspense fallback={
      <div className="app-shell">
        <main className="main-content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <p style={{ fontFamily: 'monospace', color: '#F59E0B' }}>$ loading...</p>
        </main>
      </div>
    }>
      <ShareContent />
    </Suspense>
  );
}

function extractUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s]+/);
  return match ? match[0] : null;
}
