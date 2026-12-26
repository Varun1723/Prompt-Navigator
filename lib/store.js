// store.js - the index of one conversation.
//
// ChatGPT, Claude and Perplexity only keep the messages near the viewport in
// the page. The store therefore merges each mounted "window" into what it has
// already seen, instead of rebuilding from whatever is on screen right now.
(() => {
  const PN = (globalThis.PN = globalThis.PN || {});

  PN.MessageStore = class MessageStore {
    constructor() {
      this.map = new Map();    // key -> message
      this.order = [];         // keys, oldest first
      this.unvisited = null;   // during a scan: keys not yet re-seen
      this.complete = false;   // true once the start of the chat was reached
      this.tail = null;        // last key seen while resting at the bottom
    }

    get size() { return this.map.size; }
    list() { return this.order.map((key) => this.map.get(key)); }

    // A scan walks the chat bottom to top with overlapping windows, so it can
    // rebuild the order from scratch and drop anything that no longer exists.
    beginScan() { this.unvisited = new Set(this.order); }

    endScan(reachedStart) {
      if (reachedStart && this.unvisited) {
        for (const key of this.unvisited) this.map.delete(key);
        this.order = this.order.filter((key) => this.map.has(key));
        this.complete = true;
      }
      this.unvisited = null;
    }

    /**
     * Merge the mounted messages (document order).
     * @returns {{changed: boolean, connected: boolean}} connected is false when
     *   the window shares no message with the part already walked.
     */
    ingest(win, { atBottom = false, windowed = true } = {}) {
      if (!win.length) return { changed: false, connected: true };
      const before = this.order.join('\n');
      let changed = false;
      const known = (key) => this.map.has(key) && !(this.unvisited && this.unvisited.has(key));
      const connected = !this.order.some(known) || win.some((m) => known(m.key));

      for (const msg of win) {
        const old = this.map.get(msg.key);
        if (!old || old.text !== msg.text || old.streaming !== msg.streaming ||
            old.attachments.join() !== msg.attachments.join()) changed = true;
        this.map.set(msg.key, msg);
      }

      const keys = win.map((m) => m.key);
      if (!windowed) {
        // Everything that is loaded stays mounted: the page is the truth.
        this.order = keys;
        const live = new Set(keys);
        for (const key of this.map.keys()) if (!live.has(key)) this.map.delete(key);
      } else {
        this.merge(keys);
        this.sortByIndex();
        this.trimTail(keys, atBottom);
      }
      if (this.unvisited) for (const key of keys) this.unvisited.delete(key);
      return { changed: changed || before !== this.order.join('\n'), connected };
    }

    merge(keys) {
      const inWindow = new Set(keys);
      const at = this.order.findIndex((key) => inWindow.has(key));
      const isNew = new Set(keys.filter((key) => !this.order.includes(key)));
      if (at < 0) {
        // No overlap: place the block by where it was seen in the scroll range.
        const pos = this.map.get(keys[0]).pos;
        const next = this.order.findIndex((key) => this.map.get(key).pos > pos);
        this.order.splice(next < 0 ? this.order.length : next, 0, ...keys);
        return;
      }
      if (!isNew.size) {
        const idx = keys.map((key) => this.order.indexOf(key));
        if (idx.every((v, i) => i === 0 || v > idx[i - 1])) return;
      }
      // The window's own order is authoritative; re-seat it around its anchor.
      const firstKnown = keys.findIndex((key) => !isNew.has(key));
      const seated = new Set([keys[firstKnown]]);
      this.order.splice(this.order.indexOf(keys[firstKnown]), 0, ...keys.slice(0, firstKnown));
      keys.slice(0, firstKnown).forEach((key) => seated.add(key));
      for (let i = firstKnown + 1; i < keys.length; i++) {
        const current = this.order.indexOf(keys[i]);
        const prev = this.order.indexOf(keys[i - 1]);
        if (current > prev) continue;
        if (current >= 0) this.order.splice(current, 1);
        this.order.splice(this.order.indexOf(keys[i - 1]) + 1, 0, keys[i]);
      }
    }

    // Claude and older ChatGPT pages number their rows; two messages claiming
    // the same row means one of them was replaced by an edit or a retry.
    sortByIndex() {
      const rows = new Map();
      for (const key of this.order) {
        const { index, seen } = this.map.get(key);
        if (index == null) return;
        const row = rows.get(index);
        if (!row || row.seen < seen) rows.set(index, { seen, keys: [key] });
        else if (row.seen === seen) row.keys.push(key);
      }
      this.order = [...rows.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, row]) => row.keys);
      const live = new Set(this.order);
      for (const key of this.map.keys()) if (!live.has(key)) this.map.delete(key);
    }

    // Resting at the bottom twice with the same last message proves that
    // anything we still hold after it was removed (edited prompt, new branch).
    trimTail(keys, atBottom) {
      const last = keys[keys.length - 1];
      if (atBottom && this.tail === last && !this.unvisited) {
        for (const key of this.order.splice(this.order.indexOf(last) + 1)) this.map.delete(key);
      }
      this.tail = atBottom ? last : null;
    }
  };
})();
