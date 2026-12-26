// gemini.google.com
//
// Three forms are in use (all measured on live pages, 2026-12-25):
//  1. App: <user-query> and <model-response> elements per turn.
//  2. Shared chats: <user-query> with the reply in <response-container>.
//  3. Newer design, served on some loads: <section data-test-id="user-query">
//     and <section data-test-id="model-response">.
// Older turns load when the top is reached and then stay in the page.
(() => {
  const PN = globalThis.PN;
  const IMAGES = 'generated-image img, single-image img';
  const USERS = ['user-query', 'section[data-test-id="user-query"]'];
  const REPLIES = ['model-response', 'section[data-test-id="model-response"]', 'response-container'];

  class GeminiAdapter extends PN.BaseAdapter {
    id = 'gemini';
    label = 'Gemini';
    hosts = ['gemini.google.com'];
    scrollers = ['[data-test-id="chat-history-container"]', 'infinite-scroller.chat-history', '[data-chat-scrollport]'];
    busy = 'model-response [aria-busy="true"], section[data-test-id="model-response"][data-turn-status]:not([data-turn-status="settled"])';
    windowed = false;
    topWaitMs = 1500;
    rearmTop = true;

    conversationId() {
      const path = location.pathname;
      const match = path.match(/\/gem\/[^/]+\/([\w-]+)/) || path.match(/\/app\/([\w-]+)/) || path.match(/\/share\/([\w-]+)/);
      return match ? match[1] : null;
    }

    collect() {
      const users = this.queryFirst(USERS);
      const userSelector = USERS.join(',');
      const parts = [
        ...users.map((node) => ({ user: true, node })),
        ...this.queryFirst(REPLIES).map((node) => ({ node }))
      ].sort((a, b) => (a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

      const seen = new Map();
      const unique = (key) => {
        const n = (seen.get(key) || 0) + 1;
        seen.set(key, n);
        return n > 1 ? `${key}#${n}` : key;
      };
      let fromQuery = 'start';
      return parts.map(({ user, node }) => {
        const els = user ? this.queryEls(node) : this.answerEls(node);
        const text = user
          ? els.map((el) => PN.toText(el, { keepNewlines: true })).join('\n').trim()
          : this.textOf(els);
        if (user) fromQuery = PN.hash(text.slice(0, 400));
        return this.message({
          key: unique(`${user ? 'u' : 'a'}-${this.turnId(node, userSelector) || fromQuery}`),
          role: user ? 'user' : 'assistant',
          node: els[0] || node,
          text,
          attachments: user ? this.attachments(node, els) : this.hasGeneratedImage(node, IMAGES)
        });
      }).filter(Boolean);
    }

    // The id of the element that wraps exactly this one turn, when there is one.
    turnId(node, userSelector) {
      const turn = node.closest('.conversation-container') || node.parentElement.closest('[id]');
      return turn && turn.id && turn.querySelectorAll(userSelector).length === 1 ? turn.id : null;
    }

    queryEls(node) {
      const els = this.queryFirst(['.query-text-line', '.query-text', '[data-testid="user-prompt-content"]', '.user-query-bubble-with-background'], node);
      return els.length ? els : [node];
    }

    answerEls(node) {
      const els = this.queryFirst([
        '.markdown-main-panel', 'message-content .markdown', '.model-response-text', 'message-content',
        '[data-highlight-to-ask-host]', '[data-inline-copy-host]'
      ], node).filter((el) => !el.closest('model-thoughts'));
      return els.length ? els : [node];
    }
  }

  PN.adapters.push(new GeminiAdapter());
})();
