// ─── Social Archiver Sync — Obsidian Plugin ──────────────
// Syncs archived posts from Social Archiver API to Obsidian vault as Markdown

const { Plugin, PluginSettingTab, Setting, Notice, Modal, requestUrl } = require('obsidian');

const DEFAULT_SETTINGS = {
  apiUrl: 'http://localhost:3000',
  syncFolder: 'Social Archive',
  syncInterval: 5, // minutes
  fileTemplate: '{{platform}}-{{id}}',
  autoSync: true,
  lastSyncTime: null,
};

class SocialArchiverPlugin extends Plugin {
  settings = { ...DEFAULT_SETTINGS };
  syncTimer = null;

  async onload() {
    await this.loadSettings();

    // ─── Commands ───
    this.addCommand({
      id: 'sync-now',
      name: 'Sync archives now',
      callback: () => this.syncPosts(),
    });

    this.addCommand({
      id: 'archive-url',
      name: 'Archive a URL',
      callback: () => new ArchiveUrlModal(this.app, this).open(),
    });

    // ─── Settings Tab ───
    this.addSettingTab(new SocialArchiverSettingTab(this.app, this));

    // ─── Ribbon Icon ───
    this.addRibbonIcon('download', 'Sync Social Archives', () => this.syncPosts());

    // ─── Auto Sync ───
    if (this.settings.autoSync) {
      this.startAutoSync();
    }

    // Sync on load
    setTimeout(() => this.syncPosts(true), 3000);
  }

  onunload() {
    this.stopAutoSync();
  }

  // ─── Sync Logic ───────────────────────────────────────────
  async syncPosts(silent = false) {
    try {
      if (!silent) new Notice('🔄 Syncing archives...');

      const res = await requestUrl({
        url: `${this.settings.apiUrl}/api/posts`,
        method: 'GET',
      });

      const data = JSON.parse(res.text);
      if (!data.success || !data.data) {
        if (!silent) new Notice('❌ Sync failed: No data');
        return;
      }

      const posts = data.data;
      const folder = this.settings.syncFolder;

      // Ensure folder exists
      await this.ensureFolder(folder);

      let created = 0;
      let updated = 0;

      for (const post of posts) {
        const filename = this.getFilename(post);
        const filepath = `${folder}/${filename}.md`;
        const content = this.toMarkdown(post);

        const existing = this.app.vault.getAbstractFileByPath(filepath);
        if (existing) {
          // Update if content changed
          const currentContent = await this.app.vault.read(existing);
          if (currentContent !== content) {
            await this.app.vault.modify(existing, content);
            updated++;
          }
        } else {
          await this.app.vault.create(filepath, content);
          created++;
        }
      }

      this.settings.lastSyncTime = new Date().toISOString();
      await this.saveSettings();

      if (!silent) {
        if (created === 0 && updated === 0) {
          new Notice('✅ Already up to date');
        } else {
          new Notice(`✅ Synced: ${created} new, ${updated} updated`);
        }
      }
    } catch (err) {
      console.error('Social Archiver sync error:', err);
      if (!silent) new Notice(`❌ Sync error: ${err.message}`);
    }
  }

  // ─── Archive URL ──────────────────────────────────────────
  async archiveUrl(url, tags = []) {
    try {
      new Notice('📥 Archiving...');

      const res = await requestUrl({
        url: `${this.settings.apiUrl}/api/posts`,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, tags }),
      });

      const data = JSON.parse(res.text);
      if (data.success) {
        new Notice('✅ Archived successfully');
        await this.syncPosts(true);
      } else {
        new Notice(`❌ ${data.error || 'Archive failed'}`);
      }
    } catch (err) {
      new Notice(`❌ Archive error: ${err.message}`);
    }
  }

  // ─── Markdown Converter ───────────────────────────────────
  toMarkdown(post) {
    const lines = [];

    // YAML frontmatter
    lines.push('---');
    lines.push(`platform: ${post.platform}`);
    if (post.author) lines.push(`author: "${post.author}"`);
    lines.push(`url: ${post.url}`);

    if (post.tags && post.tags.length > 0) {
      lines.push(`tags: [${post.tags.map(t => `social/${t}`).join(', ')}]`);
    }

    if (post.publishedAt) {
      lines.push(`published: ${new Date(post.publishedAt).toISOString().split('T')[0]}`);
    }
    lines.push(`archived: ${new Date(post.createdAt).toISOString().split('T')[0]}`);

    if (post.isFavorite) lines.push(`favorite: true`);
    if (post.likes) lines.push(`likes: ${post.likes}`);
    if (post.views) lines.push(`views: ${post.views}`);

    lines.push('---');
    lines.push('');

    // Title
    if (post.title) {
      lines.push(`# ${post.title}`);
      lines.push('');
    }

    // Author
    if (post.author) {
      const authorLink = post.authorUrl
        ? `[${post.author}](${post.authorUrl})`
        : post.author;
      lines.push(`**${authorLink}** · ${post.platform}`);
      lines.push('');
    }

    // Content
    if (post.content) {
      lines.push('> ' + post.content.split('\n').join('\n> '));
      lines.push('');
    }

    // Thumbnail
    if (post.thumbnailUrl) {
      lines.push(`![thumbnail](${post.thumbnailUrl})`);
      lines.push('');
    }

    // YouTube embed
    if (post.platform === 'youtube' && post.url) {
      const videoId = this.extractYouTubeId(post.url);
      if (videoId) {
        lines.push(`\`\`\`embed`);
        lines.push(`https://www.youtube.com/embed/${videoId}`);
        lines.push(`\`\`\``);
        lines.push('');
      }
    }

    // Notes
    if (post.notes) {
      lines.push('## Notes');
      lines.push(post.notes);
      lines.push('');
    }

    // Footer
    lines.push('---');
    lines.push(`[원본 보기](${post.url})`);

    return lines.join('\n');
  }

  // ─── Helpers ──────────────────────────────────────────────
  getFilename(post) {
    const date = new Date(post.createdAt).toISOString().split('T')[0];
    const slug = (post.title || post.author || post.id)
      .replace(/[^a-zA-Z0-9가-힣\s-]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60);
    return `${date}-${post.platform}-${slug}`;
  }

  extractYouTubeId(url) {
    const match = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  async ensureFolder(path) {
    const parts = path.split('/');
    let current = '';
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      const existing = this.app.vault.getAbstractFileByPath(current);
      if (!existing) {
        await this.app.vault.createFolder(current);
      }
    }
  }

  startAutoSync() {
    this.stopAutoSync();
    const ms = this.settings.syncInterval * 60 * 1000;
    this.syncTimer = setInterval(() => this.syncPosts(true), ms);
  }

  stopAutoSync() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

// ─── Archive URL Modal ──────────────────────────────────────
class ArchiveUrlModal extends Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: '> archive a url' });

    const urlInput = contentEl.createEl('input', {
      type: 'url',
      placeholder: '$ paste sns url here...',
    });
    urlInput.style.width = '100%';
    urlInput.style.marginBottom = '8px';
    urlInput.style.padding = '8px';
    urlInput.style.fontFamily = 'monospace';

    const tagsInput = contentEl.createEl('input', {
      type: 'text',
      placeholder: 'tags: ai, dev (comma separated)',
    });
    tagsInput.style.width = '100%';
    tagsInput.style.marginBottom = '12px';
    tagsInput.style.padding = '8px';
    tagsInput.style.fontFamily = 'monospace';

    const btn = contentEl.createEl('button', { text: '$ archive' });
    btn.style.width = '100%';
    btn.style.padding = '8px';
    btn.style.fontFamily = 'monospace';
    btn.style.fontWeight = 'bold';

    btn.addEventListener('click', async () => {
      const url = urlInput.value.trim();
      if (!url) return;
      const tags = tagsInput.value.split(',').map(t => t.trim()).filter(Boolean);
      this.close();
      await this.plugin.archiveUrl(url, tags);
    });

    urlInput.focus();
  }

  onClose() {
    this.contentEl.empty();
  }
}

// ─── Settings Tab ───────────────────────────────────────────
class SocialArchiverSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h2', { text: '> social_archiver settings' });

    new Setting(containerEl)
      .setName('API URL')
      .setDesc('Social Archiver server address')
      .addText((text) =>
        text
          .setPlaceholder('http://localhost:3000')
          .setValue(this.plugin.settings.apiUrl)
          .onChange(async (value) => {
            this.plugin.settings.apiUrl = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Sync folder')
      .setDesc('Vault folder for archived posts')
      .addText((text) =>
        text
          .setPlaceholder('Social Archive')
          .setValue(this.plugin.settings.syncFolder)
          .onChange(async (value) => {
            this.plugin.settings.syncFolder = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Auto sync interval (minutes)')
      .setDesc('How often to check for new posts')
      .addText((text) =>
        text
          .setPlaceholder('5')
          .setValue(String(this.plugin.settings.syncInterval))
          .onChange(async (value) => {
            const num = parseInt(value);
            if (!isNaN(num) && num >= 1) {
              this.plugin.settings.syncInterval = num;
              await this.plugin.saveSettings();
              this.plugin.startAutoSync();
            }
          })
      );

    new Setting(containerEl)
      .setName('Auto sync')
      .setDesc('Automatically sync on startup and periodically')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.autoSync)
          .onChange(async (value) => {
            this.plugin.settings.autoSync = value;
            await this.plugin.saveSettings();
            if (value) {
              this.plugin.startAutoSync();
            } else {
              this.plugin.stopAutoSync();
            }
          })
      );

    // Last sync info
    if (this.plugin.settings.lastSyncTime) {
      containerEl.createEl('p', {
        text: `Last synced: ${new Date(this.plugin.settings.lastSyncTime).toLocaleString('ko-KR')}`,
        cls: 'setting-item-description',
      });
    }
  }
}

module.exports = SocialArchiverPlugin;
