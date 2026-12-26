// base.js - shared behaviour for the site adapters.
//
// An adapter only answers "what is in the page right now?". Merging, scrolling
// and drawing live in lib/ and ui/. When a site changes its markup, its adapter
// is normally the only file that needs an edit.
(() => {
  const PN = (globalThis.PN = globalThis.PN || {});
  PN.adapters = PN.adapters || [];

  const FILE_NAME = /[^\s/\\<>:"|?*]+\.(pdf|docx?|pptx?|xlsx?|csv|tsv|txt|md|rtf|odt|epub|py|ipynb|jsx?|tsx?|html?|css|json|ya?ml|xml|sql|sh|c|cc|cpp|h|hpp|cs|java|kt|go|rs|rb|php|swift|png|jpe?g|gif|webp|heic|svg|zip)\b/i;
  const KINDS = [
    ['pdf', /^pdf$/], ['image', /^(png|jpe?g|gif|webp|heic|svg)$/],
    ['document', /^(docx?|pptx?|xlsx?|csv|tsv|txt|md|rtf|odt|epub|zip)$/]
  ];
  const kindOf = (ext) => (KINDS.find(([, re]) => re.test(ext.toLowerCase())) || ['code'])[0];

  PN.BaseAdapter = class BaseAdapter {
    id = 'unknown';
    label = 'Unknown';
    hosts = [];
    scrollers = [];          // thread scroller, most specific first
    busy = '';               // present while an answer is being written
    windowed = true;         // page unloads messages far from the viewport
    topWaitMs = 700;         // how long older messages may take to appear
    rearmTop = false;

    matches(host) { return this.hosts.some((h) => host === h || host.endsWith(`.${h}`)); }
    /** Stable id of the open chat, or null on a page without one. */
    conversationId() { return null; }
    /** Mounted messages, oldest first. See message(). */
    collect() { return []; }
    isBusy() { return !!this.busy && !!document.querySelector(this.busy); }
    /** Matches of the first selector that finds anything. */
    queryFirst(selectors, root = document) {
      for (const selector of selectors) {
        const found = [...root.querySelectorAll(selector)];
        if (!found.length) continue;
        // Document order puts nested matches right after their ancestor.
        let outer = null;
        return found.filter((el) => (outer && outer.contains(el) ? false : ((outer = el), true)));
      }
      return [];
    }

    textOf(els, options) {
      return els.map((el) => PN.toText(el, options)).filter(Boolean).join('\n\n');
    }

    /** Build a message, or null when there is nothing to show yet. */
    message({ key, role, node, text, index = null, attachments = [], streaming = false }) {
      if (!text && !attachments.length) return null;
      return { key: `${role}:${key}`, role, node, text, index, attachments, streaming };
    }

    /** Attachment kinds in `scope`, ignoring the message text itself. */
    attachments(scope, textEls) {
      const kinds = new Set();
      const inText = (el) => textEls.some((t) => t.contains(el));
      for (const img of scope.querySelectorAll('img')) {
        if (inText(img)) continue;
        const size = Math.max(img.naturalWidth, img.width);
        if (size && size < 40) continue;
        if (/avatar|profile|favicon/i.test(`${img.alt} ${img.src}`)) continue;
        kinds.add('image');
      }
      for (const el of scope.querySelectorAll('*')) {
        if (inText(el) || textEls.some((t) => el.contains(t))) continue;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' ');
        const label = `${own} ${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''}`;
        const match = label.match(FILE_NAME);
        if (match) kinds.add(kindOf(match[1]));
      }
      return [...kinds];
    }

    hasGeneratedImage(scope, selector) { return scope.querySelector(selector) ? ['image'] : []; }
  };

  PN.pickAdapter = (host) => PN.adapters.find((a) => a.matches(host)) || null;
})();
