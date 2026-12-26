// panel.js - draws the sidebar. Knows nothing about chat sites or scrolling;
// content.js passes state in and receives events through `on`.
(() => {
  const PN = (globalThis.PN = globalThis.PN || {});
  const SVG = 'http://www.w3.org/2000/svg';
  const ICONS = {
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    close: 'M6 6l12 12M18 6L6 18',
    back: 'M15 18l-6-6 6-6',
    moon: 'M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    settings: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3M15 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    refresh: 'M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6',
    copy: 'M9 9h10v11H9zM5 15V4h10',
    title: 'M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8zM19 17v4M17 19h4',
    reply: 'M15 10l5 5-5 5M4 4v7a4 4 0 0 0 4 4h12',
    chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
    image: 'M4 5h16v14H4zM4 16l5-5 5 5 2-2 4 4M15 9.5h.01',
    pdf: 'M14 3H6v18h12V7zM14 3v4h4M9 14h6M9 17h4',
    document: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 15h6M9 18h4',
    code: 'M8 7l-5 5 5 5M16 7l5 5-5 5'
  };
  const KIND = { image: 'Image', pdf: 'PDF', document: 'Document', code: 'Code file' };
  const FILTERS = [['all', 'All'], ['user', 'Prompts'], ['assistant', 'Replies'], ['files', 'Files']];

  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    el.append(...kids.filter((x) => x != null));
    return el;
  }
  function icon(name) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }
  const iconButton = (name, label, onclick) =>
    h('button', { class: 'icon', type: 'button', title: label, 'aria-label': label, onclick }, icon(name));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  PN.Panel = class Panel {
    constructor({ logo, settingsUrl, on }) {
      this.on = on;
      this.settingsUrl = settingsUrl;
      this.filter = 'all';
      this.query = '';
      this.rows = new Map();
      this.keys = new WeakMap(); // list row -> message key
      this.state = { messages: [], titles: {}, history: 'none', site: '' };

      this.host = h('prompt-navigator');
      const shadow = (this.shadow = this.host.attachShadow({ mode: 'closed' }));
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(PN.styles);
      shadow.adoptedStyleSheets = [sheet];

      this.toggle = h('button', {
        class: 'toggle', type: 'button', title: 'Prompt Navigator (Alt+Shift+P)',
        'aria-label': 'Open Prompt Navigator', onclick: () => on.toggle(true)
      }, h('img', { src: logo, alt: '' }));

      // Header
      this.sub = h('span', { class: 'sub' });
      this.themeButton = iconButton('moon', 'Switch light or dark theme', on.theme);
      const head = h('div', { class: 'head' }, h('img', { src: logo, alt: '' }),
        h('div', { class: 'brand' }, h('h2', {}, 'Prompt Navigator'), this.sub),
        h('div', { class: 'icons' },
          iconButton('refresh', 'Reload the whole chat', on.refresh),
          this.themeButton,
          iconButton('settings', 'Settings', () => this.showSettings(true)),
          iconButton('close', 'Close sidebar', () => on.toggle(false))));

      // Message list view
      this.search = h('input', {
        type: 'search', placeholder: 'Search this chat', 'aria-label': 'Search this chat',
        oninput: () => this.setQuery(this.search.value)
      });
      this.clear = iconButton('close', 'Clear search', () => { this.search.value = ''; this.setQuery(''); this.search.focus(); });
      this.clear.hidden = true;
      this.tabCounts = FILTERS.map(() => h('i'));
      this.tabs = FILTERS.map(([id, label], i) => h('button', {
        type: 'button', 'aria-pressed': String(id === 'all'), onclick: () => this.setFilter(id)
      }, label, id === 'all' ? null : this.tabCounts[i]));
      this.count = h('span', { class: 'count sr', role: 'status' });
      this.historyText = h('div');
      this.historyButton = h('button', {
        class: 'pill', type: 'button',
        onclick: () => (this.state.history === 'loading' ? on.stopHistory() : on.loadHistory())
      });
      this.fill = h('i');
      this.bar = h('div', { class: 'bar' }, this.fill);
      this.history = h('div', { class: 'history', hidden: true },
        h('div', { class: 'row' }, this.historyText, this.historyButton), this.bar);
      // One listener for the whole list: a row that is redrawn between press
      // and release (a reply still being written) still gets its click.
      this.list = h('ol', {
        class: 'list', 'aria-label': 'Messages in this chat',
        onkeydown: (e) => this.arrows(e),
        onclick: (e) => {
          const row = e.target.closest('.item');
          if (row && !e.target.closest('.acts')) on.jump(this.keys.get(row));
        }
      });
      this.empty = h('li', { class: 'empty' });
      this.listView = h('div', { class: 'view' },
        h('div', { class: 'tools' },
          h('label', { class: 'search' }, icon('search'), this.search, this.clear),
          h('div', { class: 'tabs', role: 'group', 'aria-label': 'Show' }, ...this.tabs)),
        this.history, this.list, this.count);

      // Settings view: the extension's own page in a frame, so the chat site
      // cannot see what is typed there (an API key, for example).
      this.settingsView = h('div', { class: 'view settings', hidden: true },
        h('div', { class: 'subhead' },
          iconButton('back', 'Back to messages', () => this.showSettings(false)),
          h('h3', {}, 'Settings')));

      this.toastEl = h('div', { class: 'toast', role: 'alert', hidden: true });
      this.panel = h('aside', { class: 'panel closed', 'aria-label': 'Prompt Navigator' },
        head, this.listView, this.settingsView, this.toastEl);
      this.root = h('div', { class: 'root' }, this.toggle, this.panel);
      shadow.append(this.root);

      // Chat sites focus their composer when a key is pressed anywhere; keep
      // typing in the sidebar from reaching them.
      for (const type of ['keydown', 'keypress', 'keyup', 'input', 'paste', 'copy', 'cut']) {
        this.host.addEventListener(type, (e) => e.stopPropagation());
      }
      this.panel.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (!this.settingsView.hidden) this.showSettings(false);
        else on.toggle(false);
      });
    }

    mount() { if (!this.host.isConnected) document.documentElement.append(this.host); }
    destroy() { this.host.remove(); }
    contains(event) { return event.composedPath().includes(this.host); }

    setTheme(dark) {
      this.root.classList.toggle('dark', dark);
      this.themeButton.replaceChildren(icon(dark ? 'sun' : 'moon'));
    }

    setOpen(open, focus) {
      this.open = open;
      this.panel.classList.toggle('closed', !open);
      this.toggle.hidden = open;
      if (open) this.draw();
      else this.showSettings(false);
      if (focus) (open ? this.search : this.toggle).focus({ preventScroll: true });
    }

    showSettings(show) {
      if (show === this.settingsView.hidden) {
        this.settingsView.hidden = !show;
        this.listView.hidden = show;
        if (show) {
          this.frame = h('iframe', { class: 'frame', title: 'Prompt Navigator settings', src: this.settingsUrl });
          this.settingsView.append(this.frame);
        } else if (this.frame) {
          this.frame.remove();
          this.frame = null;
          this.draw();
        }
      }
    }

    setQuery(value) {
      this.query = value.trim();
      this.clear.hidden = !value;
      this.draw();
    }

    setFilter(id) {
      this.filter = id;
      this.tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(FILTERS[i][0] === id)));
      this.draw();
    }

    update(state) {
      Object.assign(this.state, state);
      if (this.open) this.draw();
    }

    setProgress(fraction, found) {
      this.fill.style.transform = `scaleX(${Math.max(0.02, Math.min(1, fraction))})`;
      this.historyText.textContent = `Loading earlier messages… ${found} found`;
    }

    draw() {
      const { messages, titles, history, complete, hasChat, site } = this.state;
      const prompts = messages.filter((m) => m.role === 'user').length;
      const replies = messages.length - prompts;
      const files = messages.filter((m) => m.attachments.length).length;
      const partial = !complete && messages.length > 0;
      this.count.textContent = `${plural(prompts, 'prompt', 'prompts')}, ${plural(replies, 'reply', 'replies')}${partial ? ' so far' : ''}`;
      this.sub.textContent = [site, messages.length ? `${plural(messages.length, 'message', 'messages')}${partial ? ' so far' : ''}` : '']
        .filter(Boolean).join(' · ');
      [null, prompts, replies, files].forEach((n, i) => { if (n != null) this.tabCounts[i].textContent = String(n); });

      this.history.hidden = history === 'none';
      this.bar.hidden = history !== 'loading';
      this.historyButton.textContent = history === 'loading' ? 'Stop' : 'Load all';
      if (history === 'available') this.historyText.textContent = 'Only messages loaded so far are listed.';

      const q = this.query.toLowerCase();
      let n = 0;
      const shown = [];
      for (const msg of messages) {
        if (msg.role === 'user') n++;
        const title = titles[msg.key] || '';
        if (this.filter === 'files' ? !msg.attachments.length : this.filter !== 'all' && msg.role !== this.filter) continue;
        if (q && !msg.text.toLowerCase().includes(q) && !title.toLowerCase().includes(q)) continue;
        // Numbers count from the first prompt, so they wait for the full chat.
        shown.push({ msg, title, n: msg.role === 'user' && complete ? n : null });
      }

      const keep = new Set(shown.map((s) => s.msg.key));
      for (const [key, row] of this.rows) if (!keep.has(key)) { row.el.remove(); this.rows.delete(key); }
      if (shown.length) this.empty.remove();
      let cursor = this.list.firstChild;
      for (const s of shown) {
        const row = this.row(s, q);
        if (row === cursor) cursor = cursor.nextSibling;
        else this.list.insertBefore(row, cursor);
      }
      if (!shown.length) {
        this.empty.replaceChildren(...this.emptyText(messages.length, complete, hasChat));
        this.list.append(this.empty);
      }
      this.setCurrent(this.currentKey);
    }

    emptyText(total, complete, hasChat) {
      const ring = (name) => h('span', { class: 'ring' }, icon(name));
      if (total) {
        return [ring('search'), h('b', {}, 'No matches'),
          complete ? 'Try another word or filter.' : 'Load all messages to search the whole chat.'];
      }
      return hasChat
        ? [ring('chat'), h('b', {}, 'Reading this chat'), 'Messages appear here as the page loads them.']
        : [ring('chat'), h('b', {}, 'No messages yet'), 'Open a chat or send a prompt to start the list.'];
    }

    row({ msg, title, n }, q) {
      const sig = [PN.hash(msg.text), msg.text.length, title, n, msg.attachments.join(), q].join('|');
      const old = this.rows.get(msg.key);
      if (old && old.sig === sig) return old.el;

      const isUser = msg.role === 'user';
      const preview = PN.toPreview(msg.text);
      const meta = msg.attachments.map((k) => h('span', {}, icon(k), KIND[k]));
      const body = h('span', { class: 'body' },
        title ? h('span', { class: 'preview title' }, ...this.highlight(title, q)) : null,
        preview ? h('span', { class: 'preview' }, ...this.highlight(this.snippet(msg.text, preview, q), q)) : null,
        meta.length ? h('span', { class: 'meta' }, ...meta) : null);
      const el = old ? old.el : h('li');
      const hadFocus = old && el.contains(this.shadow.activeElement);
      el.className = `item ${isUser ? 'user' : 'assistant'}`;
      const name = `${isUser ? `Prompt ${n || ''}`.trim() : 'Reply'}: ${title || preview || KIND[msg.attachments[0]]}`;
      const mark = isUser ? (n ? String(n) : '') : icon('reply');
      el.replaceChildren(
        h('button', { class: 'go', type: 'button', 'aria-label': name },
          h('span', { class: 'num' }, mark), body),
        h('span', { class: 'acts' },
          iconButton('copy', 'Copy text', () => this.on.copy(msg.key)),
          isUser ? iconButton('title', 'Generate a title with AI', () => this.on.title(msg.key)) : null));
      if (hadFocus) el.querySelector('.go').focus({ preventScroll: true });
      this.keys.set(el, msg.key);
      this.rows.set(msg.key, { el, sig });
      return el;
    }

    // Show the part of the message that matched, not just its first lines.
    snippet(text, preview, q) {
      if (!q || preview.toLowerCase().includes(q)) return preview;
      const at = text.toLowerCase().indexOf(q);
      return at < 0 ? preview : `… ${text.slice(Math.max(0, at - 40), at + 160).replace(/\s+/g, ' ')}`;
    }

    highlight(text, q) {
      const at = q ? text.toLowerCase().indexOf(q) : -1;
      return at < 0 ? [text] : [text.slice(0, at), h('mark', {}, text.slice(at, at + q.length)), text.slice(at + q.length)];
    }

    setCurrent(key) {
      const changed = key !== this.currentKey;
      this.currentKey = key;
      for (const [k, row] of this.rows) row.el.classList.toggle('current', k === key);
      const row = this.rows.get(key);
      if (changed && row && this.open && !this.list.matches(':hover, :focus-within')) {
        row.el.scrollIntoView({ block: 'nearest' });
      }
    }

    // After older rows were added above, the list would sit at the oldest one.
    revealCurrent() {
      const row = this.rows.get(this.currentKey);
      if (row) row.el.scrollIntoView({ block: 'center' });
    }

    arrows(e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const li = e.target.closest('li');
      const next = li && (e.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling);
      e.preventDefault();
      if (next && next.querySelector('.go')) next.querySelector('.go').focus();
    }

    toast(text) {
      this.toastEl.textContent = text;
      this.toastEl.hidden = false;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => { this.toastEl.hidden = true; }, 4000);
    }
  };
})();
