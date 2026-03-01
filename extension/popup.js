// ─── Social Archiver — Popup Logic ────────────────────────

const PLATFORMS = {
  twitter: { pattern: /twitter\.com|x\.com/i, label: '𝕏 twitter' },
  youtube: { pattern: /youtube\.com|youtu\.be/i, label: '▶ youtube' },
  instagram: { pattern: /instagram\.com/i, label: '📸 instagram' },
  threads: { pattern: /threads\.net/i, label: '🧵 threads' },
  facebook: { pattern: /facebook\.com|fb\.com/i, label: '📘 facebook' },
  reddit: { pattern: /reddit\.com/i, label: '🔴 reddit' },
  linkedin: { pattern: /linkedin\.com/i, label: '💼 linkedin' },
};

let currentUrl = '';

// ─── Init ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Get current tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentUrl = tab?.url || '';

  // Detect platform
  const badge = document.getElementById('platform-badge');
  const urlEl = document.getElementById('tab-url');

  let detected = null;
  for (const [id, { pattern, label }] of Object.entries(PLATFORMS)) {
    if (pattern.test(currentUrl)) {
      detected = { id, label };
      break;
    }
  }

  if (detected) {
    badge.textContent = detected.label;
    badge.className = 'badge';
  } else {
    badge.textContent = '[!] unsupported';
    badge.className = 'badge unsupported';
  }

  urlEl.textContent = truncateUrl(currentUrl);

  // Toggle archive button
  const btn = document.getElementById('archive-btn');
  if (!detected) {
    btn.disabled = true;
    btn.textContent = '$ not a supported platform';
  }

  // Bind events
  btn.addEventListener('click', handleArchive);

  // Load recent
  loadRecent();
});

// ─── Archive ──────────────────────────────────────────────
async function handleArchive() {
  const btn = document.getElementById('archive-btn');
  const tagsInput = document.getElementById('tags-input');
  const status = document.getElementById('status');

  const tags = tagsInput.value
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  btn.disabled = true;
  btn.textContent = '$ archiving...';
  btn.className = 'archive-btn loading';
  status.className = 'status hidden';

  const result = await chrome.runtime.sendMessage({
    action: 'archive',
    url: currentUrl,
    tags,
  });

  if (result?.success) {
    btn.textContent = '$ archived ✓';
    btn.className = 'archive-btn success';
    status.textContent = '> saved successfully';
    status.className = 'status success';
    tagsInput.value = '';
    loadRecent();
  } else {
    btn.textContent = '$ archive';
    btn.className = 'archive-btn error';
    btn.disabled = false;
    status.textContent = `[!] ${result?.error || 'failed'}`;
    status.className = 'status error';
  }

  setTimeout(() => {
    if (btn.className.includes('success')) {
      btn.textContent = '$ archive';
      btn.className = 'archive-btn';
      btn.disabled = false;
    }
  }, 2000);
}

// ─── Recent Posts ─────────────────────────────────────────
async function loadRecent() {
  const section = document.getElementById('recent-section');
  const list = document.getElementById('recent-list');

  try {
    const result = await chrome.runtime.sendMessage({ action: 'getRecentPosts' });

    if (result?.success && result.data?.length > 0) {
      list.innerHTML = '';
      result.data.forEach((post) => {
        const link = document.createElement('a');
        link.href = post.url;
        link.target = '_blank';
        link.className = 'recent-item';
        link.innerHTML = `
          <span class="recent-platform">${post.platform}</span>
          <span class="recent-title">${post.title || post.content?.slice(0, 50) || post.url}</span>
        `;
        list.appendChild(link);
      });
      section.classList.remove('hidden');
    }
  } catch {
    // silent
  }
}

// ─── Utils ────────────────────────────────────────────────
function truncateUrl(url) {
  try {
    const u = new URL(url);
    const path = u.pathname.length > 30
      ? u.pathname.slice(0, 30) + '...'
      : u.pathname;
    return u.host + path;
  } catch {
    return url?.slice(0, 50) || '';
  }
}
