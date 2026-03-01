// ─── Social Archiver — Background Service Worker ─────────
const API_BASE = 'http://localhost:3000';

// ─── Context Menu ─────────────────────────────────────────
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'archive-page',
    title: '> archive to social_archiver',
    contexts: ['page', 'link'],
  });
});

// ─── Context Menu Click Handler ───────────────────────────
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'archive-page') {
    const url = info.linkUrl || info.pageUrl || tab?.url;
    if (url) {
      await archiveUrl(url, tab?.id);
    }
  }
});

// ─── Keyboard Shortcut Handler ────────────────────────────
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'archive-current-tab') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      await archiveUrl(tab.url, tab.id);
    }
  }
});

// ─── Message Handler (from Popup) ─────────────────────────
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'archive') {
    archiveUrl(message.url, undefined, message.tags)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true; // async response
  }

  if (message.action === 'getRecentPosts') {
    fetchRecentPosts()
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

// ─── API Calls ────────────────────────────────────────────
async function archiveUrl(url, tabId, tags = []) {
  try {
    setBadge('...', '#F59E0B', tabId);

    const res = await fetch(`${API_BASE}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, tags }),
    });

    const data = await res.json();

    if (data.success) {
      setBadge('✓', '#10B981', tabId);
      setTimeout(() => clearBadge(tabId), 3000);
      return { success: true, data: data.data };
    } else {
      setBadge('!', '#EF4444', tabId);
      setTimeout(() => clearBadge(tabId), 3000);
      return { success: false, error: data.error };
    }
  } catch (err) {
    setBadge('!', '#EF4444', tabId);
    setTimeout(() => clearBadge(tabId), 3000);
    return { success: false, error: err.message };
  }
}

async function fetchRecentPosts() {
  const res = await fetch(`${API_BASE}/api/posts`);
  const data = await res.json();
  if (data.success) {
    return { success: true, data: (data.data || []).slice(0, 3) };
  }
  return { success: false, error: 'failed to fetch' };
}

// ─── Badge Helpers ────────────────────────────────────────
function setBadge(text, color, tabId) {
  const opts = tabId ? { tabId } : {};
  chrome.action.setBadgeText({ text, ...opts });
  chrome.action.setBadgeBackgroundColor({ color, ...opts });
}

function clearBadge(tabId) {
  const opts = tabId ? { tabId } : {};
  chrome.action.setBadgeText({ text: '', ...opts });
}
