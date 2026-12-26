// content.js - connects the site adapter, the message store and the sidebar.
(() => {
  const PN = globalThis.PN;
  const adapter = PN.pickAdapter(location.hostname);
  if (!adapter) return;

  // A tab that is loading while the extension installs is injected twice: by
  // the manifest and by background.js. Two copies would fight over scrolling.
  if (PN.running) return;
  PN.running = true;

  // Remove what an older copy of the extension left in the page.
  document.querySelectorAll('prompt-navigator, #pn-sidebar, #pn-toggle, #pn-context-menu').forEach((el) => el.remove());

  // After an update Chrome cuts old content scripts off from the extension.
  const alive = () => !!(chrome.runtime && chrome.runtime.id);

  // Runs during a burst as well as after it, so streaming answers show up.
  function throttle(fn, ms) {
    let timer = 0;
    let last = 0;
    return () => {
      if (timer) return;
      timer = setTimeout(() => { timer = 0; last = Date.now(); fn(); }, Math.max(0, ms - (Date.now() - last)));
    };
  }

  class Navigator {
    constructor() {
      this.stores = new Map(); // conversation id -> MessageStore, for this tab only
      this.tick = 0;
      this.scan = null;
      this.prefs = { autoLoad: false, dark: undefined, open: false };
      this.allTitles = {};
      this.panel = new PN.Panel({
        logo: chrome.runtime.getURL('icons/icon48.png'),
        settingsUrl: chrome.runtime.getURL('ui/options.html'),
        on: {
          toggle: (open) => this.setOpen(open, true),
          theme: () => this.toggleTheme(),
          loadHistory: () => this.loadHistory(),
          stopHistory: () => this.scan && this.scan.abort('stop'),
          refresh: () => this.refresh(),
          jump: (key) => this.jump(key),
          copy: (key) => this.copy(key),
          title: (key) => this.makeTitle(key)
        }
      });
      this.start();
    }

    async start() {
      const saved = await chrome.storage.local.get(['darkMode', 'pn_open', 'pn_autoload', 'pn_titles']);
      this.prefs = { dark: saved.darkMode, open: !!saved.pn_open, autoLoad: saved.pn_autoload === true };
      this.allTitles = saved.pn_titles || {};
      this.applyTheme();
      this.panel.mount();

      this.update = throttle(() => this.index(), 350);
      this.track = throttle(() => this.trackPosition(), 120);
      this.observer = new MutationObserver(() => this.update());
      this.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      this.onScroll = () => this.track();
      document.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.applyTheme());
      this.timer = setInterval(() => this.heartbeat(), 1000);

      chrome.storage.onChanged.addListener((changes) => {
        if (changes.darkMode) { this.prefs.dark = changes.darkMode.newValue; this.applyTheme(); }
        if (changes.pn_autoload) this.prefs.autoLoad = changes.pn_autoload.newValue === true;
        if (changes.pn_titles) { this.allTitles = changes.pn_titles.newValue || {}; this.render(); }
      });
      chrome.runtime.onMessage.addListener((msg, sender, reply) => {
        if (msg.type === 'PN_TOGGLE') {
          this.setOpen(msg.open === undefined ? !this.panel.open : msg.open, true);
          return;
        }
        if (msg.type !== 'PN_STATUS') return;
        const list = this.store.list();
        const prompts = list.filter((m) => m.role === 'user').length;
        reply({ label: adapter.label, prompts, replies: list.length - prompts, complete: this.store.complete });
      });

      this.switchTo(adapter.conversationId());
      this.setOpen(this.prefs.open, false);
    }

    heartbeat() {
      if (!alive()) return this.destroy();
      this.panel.mount();
      this.checkUrl();
      // Catches state that changes without a DOM mutation, e.g. layout.
      if (!document.hidden) this.update();
    }

    destroy() {
      PN.running = false;
      clearInterval(this.timer);
      this.observer.disconnect();
      document.removeEventListener('scroll', this.onScroll, { capture: true });
      if (this.scan) this.scan.abort();
      if (this.jumping) this.jumping.abort();
      this.panel.destroy();
    }

    send(message) {
      return alive()
        ? chrome.runtime.sendMessage(message).catch((e) => ({ error: e.message }))
        : Promise.resolve({ error: 'Reload this page to finish updating Prompt Navigator.' });
    }
    save(values) { if (alive()) chrome.storage.local.set(values); }

    // ---- which conversation ----

    checkUrl() {
      const id = adapter.conversationId();
      if (id !== this.id) this.switchTo(id);
    }

    switchTo(id) {
      if (this.scan) this.scan.abort('switch');
      if (this.jumping) this.jumping.abort();
      this.holding = false;
      this.pinnedAt = null;
      // The address changes before the page swaps its messages. Remember what is
      // mounted now so the old chat is not filed under the new one.
      const first = this.id === undefined;
      this.stale = new Set(first ? [] : this.collect().map((m) => m.key));
      // A new chat only gains its address; its own messages are kept.
      this.staleUntil = Date.now() + (this.id ? 8000 : 1500);
      this.id = id;
      this.autoTried = false;
      this.fits = null;
      const key = id || 'new';
      if (!id) this.stores.delete(key);
      if (!this.stores.has(key)) this.stores.set(key, new PN.MessageStore());
      this.store = this.stores.get(key);
      this.store.tail = null;
      if (this.stores.size > 20) this.stores.delete(this.stores.keys().next().value);
      this.render();
      this.update();
    }

    // ---- reading the page ----

    collect() {
      try { return adapter.collect(); } catch (e) { console.warn('[Prompt Navigator]', e); return []; }
    }

    /** The scroller that holds `node` (default: the messages on screen). */
    axis(node) {
      const shown = this.mounted && this.mounted.find((m) => m.node.isConnected);
      const sample = node || (shown && shown.node);
      const last = this.lastAxis;
      if (last && sample && last.usable(sample)) return last;
      const el = PN.findScroller(adapter.scrollers, sample);
      if (!last || last.el !== el) this.lastAxis = new PN.ScrollAxis(el);
      return this.lastAxis;
    }

    /** Merge what is mounted into the store. */
    ingest() {
      this.checkUrl();
      let messages = this.collect();
      if (this.stale.size) {
        const fresh = messages.filter((m) => !this.stale.has(m.key));
        const swapped = fresh.length > 0 && fresh.length === messages.length;
        if (swapped || Date.now() > this.staleUntil) this.stale = new Set();
        else messages = fresh;
      }
      this.mounted = messages;
      if (!messages.length) return { messages, changed: false, connected: true };
      const axis = this.axis(messages[0].node);
      const base = axis.distance;
      const range = axis.range || 1;
      const seen = ++this.tick;
      for (const m of messages) {
        m.seen = seen;
        m.pos = Math.min(1, Math.max(0, (base + axis.offsetOf(m.node)) / range));
      }
      const result = this.store.ingest(messages, { atBottom: axis.atBottom, windowed: adapter.windowed });
      return { messages, ...result };
    }

    index() {
      if (!alive()) return this.destroy();
      if (this.scan) return;
      const { messages, changed } = this.ingest();
      if (messages.length && !this.store.complete) this.checkFits();
      if (changed || this.lastComplete !== this.store.complete) this.render();
      this.trackPosition();
      this.maybeAutoLoad();
    }

    // A chat without a scroll range has nothing further up. Require it to stay
    // that way for a moment, because a long chat also starts out short.
    checkFits() {
      if (this.axis().range >= 8) { this.fits = null; return; }
      if (!this.fits || this.fits.size !== this.store.size) this.fits = { size: this.store.size, since: Date.now() };
      else if (Date.now() - this.fits.since > 1500) this.store.complete = true;
    }

    // Mark the message being read. Not while a jump is settling: the clicked
    // message stays marked.
    trackPosition() {
      if (!this.panel.open || this.scan || this.holding || !this.mounted || !this.mounted.length) return;
      const axis = this.axis();
      // The clicked message stays marked until the reader scrolls away from it.
      if (this.pinnedAt != null && Math.abs(axis.distance - this.pinnedAt) < 60) return;
      this.pinnedAt = null;
      let current = this.mounted[0];
      for (const m of this.mounted) {
        if (m.node.isConnected && axis.offsetOf(m.node) < axis.height * 0.4) current = m;
      }
      this.panel.setCurrent(current.key);
    }

    render() {
      const prefix = `${adapter.id}/${this.id}/`;
      const titles = {};
      for (const [k, v] of Object.entries(this.allTitles)) if (k.startsWith(prefix)) titles[k.slice(prefix.length)] = v;
      this.lastComplete = this.store.complete;
      this.panel.update({
        site: adapter.label,
        messages: this.store.list(),
        titles,
        complete: this.store.complete,
        hasChat: !!this.id,
        history: this.scan ? 'loading' : this.store.complete || !this.store.size ? 'none' : 'available'
      });
    }

    // ---- full history ----

    // Off unless the reader switched it on in Settings: loading scrolls the
    // page, so by default it waits for the "Load all" button.
    maybeAutoLoad() {
      if (!this.prefs.autoLoad || !this.panel.open || this.autoTried || document.hidden) return;
      if (this.store.complete || !this.store.size || this.stale.size || adapter.isBusy()) return;
      if (this.holding || this.axis().range < 8) return;
      this.autoTried = true;
      this.loadHistory();
    }

    loadHistory() {
      if (this.scan || !this.mounted || !this.mounted.length) return this.scanDone;
      if (adapter.isBusy()) return this.panel.toast('Wait for the current answer to finish, then load the history.');
      this.scanDone = this.walk();
      return this.scanDone;
    }

    async walk() {
      const scan = (this.scan = new AbortController());
      const { signal } = scan;
      const store = this.store;

      // Remember the reading position so it can be put back afterwards.
      const axis = this.axis();
      const wasAtBottom = axis.atBottom;
      const anchor = this.mounted.find((m) => axis.offsetOf(m.node) + m.node.offsetHeight > 0) || this.mounted[0];
      const offset = axis.offsetOf(anchor.node);

      // The reader always wins: any real scroll input ends the walk.
      const yieldToReader = (e) => {
        if (!e.isTrusted || this.panel.contains(e)) return;
        if (e.type === 'keydown' && !/^(Arrow|Page|Home|End| )/.test(e.key)) return;
        scan.abort('reader');
      };
      const inputs = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
      inputs.forEach((t) => addEventListener(t, yieldToReader, { capture: true, passive: true }));

      store.beginScan();
      this.render();
      this.panel.setProgress(0, store.size);
      let result;
      try {
        result = await PN.walkToStart({
          signal,
          axis: () => this.axis(),
          ingest: () => (signal.aborted ? { messages: [], connected: true } : this.ingest()),
          progress: (fraction) => {
            this.panel.update({ messages: store.list() });
            this.panel.setProgress(fraction, store.size);
          },
          topWaitMs: adapter.topWaitMs,
          rearmTop: adapter.rearmTop,
          leap: !adapter.windowed
        });
      } catch (e) {
        console.warn('[Prompt Navigator]', e);
        result = 'stalled';
      }
      inputs.forEach((t) => removeEventListener(t, yieldToReader, { capture: true }));
      store.endScan(result === 'complete');

      // Put the view back, unless the reader has taken over or picked a message.
      const moved = signal.reason === 'reader' || signal.reason === 'jump';
      if (this.store === store && !moved) await this.restore(wasAtBottom, anchor.key, offset);
      if (this.scan === scan) this.scan = null;
      if (result === 'stalled') this.panel.toast('The page stopped loading older messages. Try again in a moment.');
      this.render();
      if (!moved) {
        this.trackPosition();
        this.panel.revealCurrent();
      }
      return result;
    }

    async restore(toBottom, key, offset) {
      if (toBottom) {
        for (let i = 0; i < 2; i++) {
          this.axis().set(this.axis().range);
          await PN.settle(this.axis().el);
        }
        return;
      }
      const hit = await this.seek(key, new AbortController().signal);
      if (hit) this.axis().set(this.axis().distance + this.axis().offsetOf(hit.node) - offset);
    }

    async refresh() {
      if (this.scan) return;
      this.store = new PN.MessageStore();
      this.stores.set(this.id || 'new', this.store);
      this.fits = null;
      this.autoTried = true;
      this.index();
      this.render();
      if (this.axis().range >= 8) await this.loadHistory();
    }

    // ---- actions ----

    setOpen(open, focus) {
      this.panel.setOpen(open, focus);
      if (open !== this.prefs.open) this.save({ pn_open: open });
      this.prefs.open = open;
      if (open) { this.render(); this.update(); }
    }

    isDark() {
      if (typeof this.prefs.dark === 'boolean') return this.prefs.dark;
      return matchMedia('(prefers-color-scheme: dark)').matches;
    }
    applyTheme() { this.panel.setTheme(this.isDark()); }
    toggleTheme() {
      this.prefs.dark = !this.isDark();
      this.applyTheme();
      this.save({ darkMode: this.prefs.dark });
    }

    seek(key, signal) {
      return PN.seek({ axis: () => this.axis(), ingest: () => this.ingest(), store: this.store, key, signal });
    }

    /** Go to a message: the reason this extension exists. */
    async jump(key) {
      if (!key) return;
      // A click beats a history load that is still running.
      if (this.scan) { this.scan.abort('jump'); await this.scanDone; }
      if (this.jumping) this.jumping.abort();
      const { signal } = (this.jumping = new AbortController());
      this.holding = true;
      this.panel.setCurrent(key);

      const find = () => { const m = this.collect().find((x) => x.key === key); return m && m.node; };
      let node = find();
      if (!node) {
        const hit = await this.seek(key, signal);
        node = hit && hit.node;
      }
      if (signal.aborted) return;
      if (!node) {
        this.holding = false;
        return this.panel.toast('That message is no longer in this chat.');
      }
      const axisOf = (n) => this.axis(n);
      PN.announce(node);
      PN.place(axisOf, node);
      this.flash(node);
      // Stay on it while the page settles; ends early if the reader scrolls.
      await PN.keepInView({ axis: axisOf, resolve: find, signal });
      if (signal.aborted) return;
      this.holding = false;
      this.ingest();
      this.pinnedAt = this.axis().distance;
    }

    // The Web Animations API leaves the site's own styles untouched.
    flash(node) {
      const ring = { outlineOffset: '4px', borderRadius: '10px' };
      node.animate([
        { outline: '3px solid rgb(59 130 246 / .95)', ...ring },
        { outline: '3px solid rgb(59 130 246 / .95)', ...ring, offset: 0.35 },
        { outline: '3px solid rgb(59 130 246 / 0)', ...ring }
      ], { duration: 1600, easing: 'ease-out' });
    }

    async copy(key) {
      const msg = this.store.map.get(key);
      if (!msg) return;
      try {
        await navigator.clipboard.writeText(msg.text);
        this.panel.toast('Copied.');
      } catch {
        this.panel.toast('The browser blocked copying. Click the page once and try again.');
      }
    }

    async makeTitle(key) {
      const msg = this.store.map.get(key);
      if (!msg) return;
      const id = `${adapter.id}/${this.id}/${key}`;
      this.panel.toast('Writing a title…');
      const res = await this.send({ type: 'PN_TITLE', text: msg.text.slice(0, 4000) });
      if (res && res.needsKey) {
        this.panel.showSettings(true);
        return this.panel.toast('Add your OpenAI or Gemini API key to generate titles.');
      }
      if (!res || res.error) return this.panel.toast(`No title: ${(res && res.error) || 'no response'}`);
      this.allTitles = Object.fromEntries(Object.entries({ ...this.allTitles, [id]: res.title }).slice(-500));
      this.save({ pn_titles: this.allTitles });
      this.panel.toast('Title added.');
      this.render();
    }
  }

  new Navigator();
})();
