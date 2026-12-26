// text.js - turns message DOM into readable plain text (light Markdown), for
// previews, search and copying.
// Never uses innerHTML: some supported sites enforce Trusted Types.
(() => {
  const PN = (globalThis.PN = globalThis.PN || {});

  const SKIP = [
    'script', 'style', 'noscript', 'template', 'svg', 'textarea',
    '.sr-only', '.cdk-visually-hidden', '.visually-hidden',
    '[data-testid="message-actions"]', '[data-cds="MessageActions"]', '[data-cds="TurnStatus"]',
    '[role="toolbar"]', '.citation', '[data-pplx-citation-url]', 'source-footnote',
    'sources-carousel-inline', 'model-thoughts',
    '[data-assistant-reasoning-summary]', '[data-cot]', '[data-message-actions]', '[data-message-attribution]'
  ].join(',');
  const BLOCK = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'BLOCKQUOTE', 'UL', 'OL', 'TABLE', 'FIGURE', 'HR', 'DETAILS']);
  const INLINE_PARENT = 'p, li, td, th, h1, h2, h3, h4, h5, h6';

  function codeBlock(pre) {
    const code = pre.querySelector('code, .cm-content') || pre;
    const lang = (String(code.className).match(/language-([\w+#-]+)/) || [])[1] || '';
    return `\n\n\`\`\`${lang}\n${code.textContent.replace(/\n+$/, '')}\n\`\`\`\n\n`;
  }

  function children(el, keepNewlines) {
    let out = '';
    for (const child of el.childNodes) out += render(child, keepNewlines);
    return out;
  }

  function render(node, keepNewlines) {
    if (node.nodeType === Node.TEXT_NODE) {
      return keepNewlines ? node.data : node.data.replace(/\s+/g, ' ');
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(SKIP)) return '';
    const tag = node.tagName.toUpperCase();
    if (tag === 'BUTTON' && !node.closest(INLINE_PARENT)) return '';
    if (tag === 'BR') return '\n';
    if (tag === 'PRE') return codeBlock(node);
    if (tag === 'CODE') return `\`${node.textContent}\``;
    if (node.classList.contains('katex')) {
      const tex = node.querySelector('annotation[encoding="application/x-tex"]');
      return tex ? `$${tex.textContent.trim()}$` : node.textContent;
    }
    if (/^H[1-6]$/.test(tag)) return `\n\n${'#'.repeat(+tag[1])} ${children(node, keepNewlines).trim()}\n\n`;
    if (tag === 'LI') {
      const list = node.parentElement;
      const ordered = list && list.tagName === 'OL';
      const n = ordered ? (list.start || 1) + [...list.children].indexOf(node) : 0;
      const body = children(node, keepNewlines).trim().replace(/\n+/g, '\n  ');
      return `\n${ordered ? `${n}.` : '-'} ${body}`;
    }
    if (tag === 'TR') return `\n| ${[...node.children].map((c) => children(c, false).trim()).join(' | ')} |`;
    const inner = children(node, keepNewlines);
    return BLOCK.has(tag) ? `\n${inner}\n${tag === 'P' ? '\n' : ''}` : inner;
  }

  const tidy = (s) => s
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Rendering a long answer is the expensive part, so it is cached until the
  // element's raw text changes (which it does on every streamed token).
  const cache = new WeakMap();

  PN.toText = (el, { keepNewlines = false } = {}) => {
    const raw = el.textContent;
    const hit = cache.get(el);
    if (hit && hit.raw === raw) return hit.text;
    // Read the children so a SKIP class on the root itself cannot blank it.
    const text = tidy(el.tagName === 'PRE' ? codeBlock(el) : children(el, keepNewlines));
    cache.set(el, { raw, text });
    return text;
  };

  PN.toPreview = (text) => text
    .replace(/```\w*\n?/g, ' ')
    .replace(/^\s*(#{1,6}|[-*]|\|)\s+/gm, '')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);

  PN.hash = (s) => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  };
})();
