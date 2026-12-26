// scroll.js - moves through chats whose off-screen messages are not in the page.
(() => {
  const PN = (globalThis.PN = globalThis.PN || {});

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => Promise.race([new Promise((r) => requestAnimationFrame(r)), sleep(120)]);
  const canScroll = (el) => el.scrollHeight > el.clientHeight + 4 && /auto|scroll|overlay/.test(getComputedStyle(el).overflowY);

  // Distance from the oldest message, whichever way the scroller is built.
  // One ChatGPT layout is column-reverse: scrollTop is 0 at the newest message
  // and negative above it. Another scrolls the document itself.
  PN.ScrollAxis = class ScrollAxis {
    constructor(el) {
      this.el = el;
      this.reversed = getComputedStyle(el).flexDirection === 'column-reverse' || el.scrollTop < 0;
      this.isRoot = el === document.scrollingElement;
    }
    get height() { return this.isRoot ? innerHeight : this.el.clientHeight; }
    get range() { return Math.max(0, this.el.scrollHeight - this.height); }
    get distance() { return this.reversed ? this.el.scrollTop + this.range : this.el.scrollTop; }
    get atBottom() { return this.range - this.distance < 8; }
    set(distance) {
      const d = Math.min(this.range, Math.max(0, distance));
      this.el.scrollTo({ top: this.reversed ? d - this.range : d, behavior: 'instant' });
    }
    // Element top relative to the visible top of the scroller.
    offsetOf(node) {
      return node.getBoundingClientRect().top - (this.isRoot ? 0 : this.el.getBoundingClientRect().top);
    }
    holds(node) { return this.isRoot || this.el.contains(node); }
    usable(node) { return this.el.isConnected && !this.isRoot && this.el.contains(node) && canScroll(this.el); }
  };

  // The element that scrolls the chat. A selector is only a hint: it is used
  // when it really contains the message and really scrolls, because sites
  // keep old marker attributes on elements that no longer do either.
  PN.findScroller = (selectors, node) => {
    for (const selector of selectors) {
      for (const el of document.querySelectorAll(selector)) {
        if ((!node || el.contains(node)) && canScroll(el)) return el;
      }
    }
    for (let el = node && node.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.clientHeight > innerHeight * 0.4 && canScroll(el)) return el;
    }
    const page = document.scrollingElement || document.documentElement;
    const body = document.body;
    if (page.scrollHeight <= innerHeight + 4 && body && canScroll(body)) return body;
    return page;
  };

  // Chat sites pin the view to the newest message and undo scripted scrolling
  // (ChatGPT snaps back about a second later) until they see scroll input.
  // This wheel event scrolls nothing itself; it tells the page that the
  // scrolling which follows was asked for by the reader.
  PN.announce = (target) => {
    const el = !target || target === document.documentElement ? document.body : target;
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true, composed: true }));
  };

  // Wait for the page to finish mounting rows after a scroll.
  async function settle(root, maxMs = 400, quiet = 28) {
    let last = performance.now();
    const start = last;
    const observer = new MutationObserver(() => { last = performance.now(); });
    observer.observe(root, { childList: true, subtree: true });
    await frame();
    while (performance.now() - last < quiet && performance.now() - start < maxMs) await sleep(8);
    observer.disconnect();
  }

  async function untilVisible(signal) {
    while (document.hidden && !signal.aborted) await sleep(300);
  }

  /**
   * Walk the whole conversation from the newest to the oldest message.
   * @param {object} o
   * @param {Function} o.axis      returns the current ScrollAxis
   * @param {Function} o.ingest    indexes the page; returns {messages, connected}
   * @param {Function} o.progress  called with 0..1
   * @param {boolean}  o.leap      the page keeps what it has loaded, so go
   *                               straight to the top instead of step by step
   * @returns {Promise<'complete'|'stopped'|'stalled'>}
   */
  PN.walkToStart = async ({ axis: getAxis, ingest, progress, signal, topWaitMs, rearmTop, leap }) => {
    let axis = getAxis();
    PN.announce(axis.el);
    axis.set(axis.range);
    await settle(axis.el);
    ingest();
    let stuck = 0;
    let backsteps = 0;
    let rearms = 0;
    const deadline = Date.now() + 5 * 60 * 1000;

    while (!signal.aborted) {
      if (Date.now() > deadline || stuck > 12) return 'stalled';
      // Hidden tabs do not render, so nothing would load. Wait it out.
      await untilVisible(signal);
      axis = getAxis();

      const { messages, connected } = ingest();
      const from = axis.distance;
      const H = axis.height;
      progress(axis.range ? 1 - from / axis.range : 1);
      PN.announce(messages[0] ? messages[0].node : axis.el);

      // Jumped past something: go back down until the windows overlap again.
      if (!connected && backsteps < 4) {
        backsteps++;
        axis.set(from + H * 0.5);
        await settle(axis.el);
        continue;
      }
      if (connected) backsteps = 0;

      if (from <= 1) {
        // Older messages may only start loading once the top is reached.
        const firstKey = messages[0] && messages[0].key;
        const until = Date.now() + (rearms ? Math.min(topWaitMs, 900) : topWaitMs);
        let grew = false;
        while (!grew && Date.now() < until && !signal.aborted) {
          await sleep(80);
          const now = ingest().messages;
          grew = axis.distance > 1 || (now[0] && now[0].key !== firstKey);
        }
        if (signal.aborted) break;
        if (grew) { rearms = 0; continue; }
        if (rearmTop && rearms < 2 && axis.range > 0) {
          // Gemini loads on the edge of crossing the top, so cross it again.
          rearms++;
          axis.set(Math.min(axis.range, H * 2));
          await settle(axis.el);
          axis.set(0);
          await settle(axis.el);
          continue;
        }
        return document.hidden ? 'stalled' : 'complete';
      }

      // Bring the oldest mounted message near the bottom of the view. It stays
      // mounted, so windows always overlap, and tall answers cost one step.
      const first = messages[0] ? axis.offsetOf(messages[0].node) : 0;
      const step = leap ? from : Math.max(H * 0.3, H * 0.8 - first);
      axis.set(from - step);
      await settle(axis.el);
      stuck = Math.abs(axis.distance - from) < 2 ? stuck + 1 : 0;
    }
    return 'stopped';
  };

  /**
   * Scroll until the message with `key` is in the page; returns it or null.
   * Goes to where the message was last seen, then closes the remaining gap in
   * steps sized by how many messages still lie in between.
   */
  PN.seek = async ({ axis: getAxis, ingest, store, key, signal }) => {
    let { messages } = ingest();
    let hit = messages.find((m) => m.key === key);
    if (hit) return hit;
    const want = store.order.indexOf(key);
    if (want < 0) return null;
    let axis = getAxis();
    PN.announce(messages[0] ? messages[0].node : axis.el);
    const target = store.map.get(key);
    if (target.pos != null) {
      axis.set(target.pos * axis.range - axis.height * 0.3);
      await settle(axis.el);
    }

    let flips = 0;
    let lastDir = 0;
    let waits = 0;
    let stuck = 0;
    for (let i = 0; i < 150 && !signal.aborted; i++) {
      ({ messages } = ingest());
      hit = messages.find((m) => m.key === key);
      if (hit) return hit;
      axis = getAxis();
      const H = axis.height;
      const from = axis.distance;
      if (!messages.length) {
        // The page has not drawn this part yet.
        await settle(axis.el, 500, 60);
        if (++waits > 4) { waits = 0; axis.set(from - H * 0.4); }
        continue;
      }
      const firstNode = messages[0].node;
      const lastNode = messages[messages.length - 1].node;
      const first = store.order.indexOf(messages[0].key);
      const last = store.order.indexOf(messages[messages.length - 1].key);
      const dir = want < first ? -1 : 1;
      if (lastDir && dir !== lastDir) flips++;
      lastDir = dir;

      const top = axis.offsetOf(firstNode);
      const bottom = axis.offsetOf(lastNode) + lastNode.getBoundingClientRect().height;
      const perMessage = Math.max(40, (bottom - top) / messages.length);
      const gap = dir < 0 ? first - want : want - last;
      let delta;
      if (flips > 3) {
        // Estimates keep overshooting: move one screen at a time instead.
        delta = dir < 0 ? Math.min(-H * 0.3, top - H * 0.8) : Math.max(H * 0.3, bottom - H * 0.2);
      } else {
        const estimate = dir < 0 ? top - gap * perMessage : bottom + (gap - 1) * perMessage;
        delta = estimate - H * 0.3;
        if (Math.abs(delta) < H * 0.5 && waits < 3) {
          // It should be on screen: give the page a moment to draw it.
          waits++;
          await settle(axis.el, 250, 60);
          continue;
        }
        if (Math.abs(delta) < H * 0.3) delta = dir * H * 0.3;
        delta /= 1 + flips * 0.5;
      }
      waits = 0;
      PN.announce(firstNode);
      axis.set(from + delta);
      await settle(axis.el);
      if (axis.distance <= 1 && dir < 0) await sleep(200); // an older page may load
      stuck = Math.abs(axis.distance - from) < 2 ? stuck + 1 : 0;
      if (stuck > 5) return null;
    }
    return null;
  };

  // Where a message should sit: centred when short, otherwise near the top.
  const restingOffset = (axis, node) => {
    const h = node.getBoundingClientRect().height;
    if (h > axis.height * 0.6) return 88; // below the site's own header
    return Math.min((axis.height - h) / 2, Math.max(88, axis.height * 0.22));
  };

  /** Put a mounted message in view at once. */
  PN.place = (getAxis, node) => {
    const axis = getAxis(node);
    if (axis.holds(node)) {
      const want = Math.max(8, restingOffset(axis, node));
      axis.set(axis.distance + axis.offsetOf(node) - want);
      const off = Math.abs(axis.offsetOf(node) - want);
      const atLimit = axis.distance <= 1 || axis.distance >= axis.range - 1;
      if (off < 12 || atLimit) return;
    }
    // The scroller did not obey (or is not the one we think): let the browser do it.
    node.scrollIntoView({ block: node.getBoundingClientRect().height < innerHeight * 0.6 ? 'center' : 'start', behavior: 'instant' });
  };

  /**
   * After a jump, keep the message where it was put while the page finishes
   * laying out, loads images, or tries to return to the newest message.
   * Ends as soon as the reader scrolls, clicks or types.
   */
  PN.keepInView = async ({ axis: getAxis, resolve, signal, ms = 2400 }) => {
    let reader = false;
    const onInput = (e) => { if (e.isTrusted) reader = true; };
    const types = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    types.forEach((t) => addEventListener(t, onInput, { capture: true, passive: true }));
    let node = resolve();
    let want = node ? getAxis(node).offsetOf(node) : 0;
    const home = getAxis(node).distance;
    const end = performance.now() + ms;
    let fixes = 0;
    while (!signal.aborted && !reader && performance.now() < end && fixes < 8) {
      await sleep(60);
      if (signal.aborted || reader) break;
      if (!node || !node.isConnected) node = resolve();
      if (!node) {
        // The page moved away far enough to unload the message: go back.
        const back = getAxis();
        PN.announce(back.el);
        back.set(home);
        fixes++;
        continue;
      }
      const axis = getAxis(node);
      if (Math.abs(axis.offsetOf(node) - want) < 24) continue;
      PN.announce(node);
      PN.place(getAxis, node);
      want = axis.offsetOf(node);
      fixes++;
    }
    types.forEach((t) => removeEventListener(t, onInput, { capture: true }));
    return !reader;
  };

  PN.settle = settle;
})();
