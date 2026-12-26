// perplexity.js - www.perplexity.ai
//
// Perplexity gives messages no ids, so they are keyed by their question text.
// Layouts from before Sept 2026 are kept as fallbacks.
(() => {
  const PN = globalThis.PN;
  const ANSWER = '.prose';

  class PerplexityAdapter extends PN.BaseAdapter {
    id = 'perplexity';
    label = 'Perplexity';
    hosts = ['perplexity.ai'];
    scrollers = [];            // no stable hook; found from the messages instead
    busy = 'button[data-testid="stop-generating-response-button"]';

    conversationId() {
      return (location.pathname.match(/^\/(?:session|search|page)\/([^/]+)/) || [])[1] || null;
    }

    collect() {
      const questions = this.queryFirst([
        '[class*="group/user-bubble"] [data-renderer="lm"]',
        '.bg-subtle.rounded-2xl [data-renderer="lm"]',
        '[class~="group/query"]',
        'span.select-text'
      ]);
      const answers = [...document.querySelectorAll(ANSWER)].filter((el) =>
        !el.parentElement.closest(ANSWER) && !questions.some((q) => q.contains(el) || el.contains(q)));
      const parts = [...questions.map((node) => ({ user: true, node })), ...answers.map((node) => ({ node }))]
        .sort((a, b) => (a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

      const out = [];
      const seen = new Map();
      let question = 'start';
      let blocks = [];
      const flush = () => {
        if (blocks.length) {
          out.push(this.message({ key: question, role: 'assistant', node: blocks[0], text: this.textOf(blocks) }));
        }
        blocks = [];
      };
      for (const part of parts) {
        // An answer can be split into several blocks; they are one reply.
        if (!part.user) { blocks.push(part.node); continue; }
        flush();
        const text = PN.toText(part.node, { keepNewlines: true });
        const hash = PN.hash(text.slice(0, 400));
        const n = (seen.get(hash) || 0) + 1;
        seen.set(hash, n);
        question = n > 1 ? `${hash}#${n}` : hash;
        const bubble = part.node.closest('[class*="group/user-bubble"]');
        out.push(this.message({
          key: question, role: 'user', node: part.node, text,
          attachments: bubble ? this.attachments(bubble.parentElement, [bubble]) : []
        }));
      }
      flush();
      return out.filter(Boolean);
    }
  }

  PN.adapters.push(new PerplexityAdapter());
})();
