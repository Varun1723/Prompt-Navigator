// chatgpt.com
//
// Three layouts are in use, newest first:
//  1. (2026-12) one <li data-message-role> per message; the document scrolls.
//  2. (2026-09) one div[data-turn-key] per prompt and answer, a few mounted at
//     a time, inside a reversed scroller.
//  3. (earlier) one element per message with data-message-author-role.
(() => {
  const PN = globalThis.PN;
  const IMAGES = '[data-testid="generated-image-preview"] img, [class*="imagegen-image"] img';

  class ChatGPTAdapter extends PN.BaseAdapter {
    id = 'chatgpt';
    label = 'ChatGPT';
    hosts = ['chatgpt.com'];
    scrollers = ['[data-app-action-timeline-scroll]', 'main [data-scroll-root]'];
    busy = '[data-testid="stop-button"], [data-assistant-markdown-root] [aria-busy="true"]';
    topWaitMs = 1000;

    conversationId() {
      return (location.pathname.match(/\/(?:c|share)\/([\w-]+)/) || [])[1] || null;
    }

    collect() {
      const listed = document.querySelectorAll('[data-conversation-transcript] > [data-message-role]');
      if (listed.length) return [...listed].map((li) => this.listed(li)).filter(Boolean);
      const pairs = document.querySelectorAll('div[data-turn-key]');
      const found = pairs.length ? [...pairs].flatMap((t) => this.pair(t)) : this.singles();
      return found.filter(Boolean);
    }

    listed(li) {
      const role = li.getAttribute('data-message-role');
      if (role !== 'user' && role !== 'assistant') return null;
      const isUser = role === 'user';
      const els = this.queryFirst(isUser
        ? ['[data-user-message-copy]', '[data-user-message-bubble]']
        : ['[data-assistant-markdown-root]', '[data-assistant-markdown]'], li);
      const text = this.textOf(els, { keepNewlines: isUser });
      let attachments = isUser ? this.attachments(li, els) : this.hasGeneratedImage(li, IMAGES);
      if (isUser && !attachments.length && li.querySelector('[data-user-file-attachments] [role="listitem"]')) attachments = ['document'];
      return this.message({
        key: li.id || PN.hash(text.slice(0, 400)),
        role,
        node: (isUser && li.querySelector('[data-user-message-bubble]')) || els[0] || li,
        text,
        attachments,
        streaming: !isUser && !!li.querySelector('[aria-busy="true"]')
      });
    }

    pair(turn) {
      const key = turn.getAttribute('data-turn-key') || PN.hash(turn.textContent);
      const bubble = turn.querySelector('[data-user-message-bubble]');
      const marker = turn.querySelector('[data-conversation-role="assistant"]');
      const out = [];

      if (bubble) {
        const textEls = this.queryFirst(['.whitespace-pre-wrap'], bubble);
        const els = textEls.length ? textEls : [bubble];
        const scope = bubble.closest('[data-chatgpt-search-unit-key]') || bubble.parentElement;
        out.push(this.message({
          key, role: 'user', node: bubble,
          text: this.textOf(els, { keepNewlines: true }),
          attachments: this.attachments(scope, els)
        }));
      }
      const blocks = this.queryFirst(['[data-markdown-text-style="assistant-message"]'], turn);
      const unit = marker ? marker.parentElement : blocks[0];
      if (unit) {
        out.push(this.message({
          key, role: 'assistant', node: blocks[0] || unit,
          text: this.textOf(blocks),
          attachments: this.hasGeneratedImage(turn, IMAGES)
        }));
      }
      return out;
    }

    singles() {
      const turns = this.queryFirst([
        '[data-testid^="conversation-turn-"]', 'section[data-turn-id]', '[data-message-author-role]'
      ]);
      return turns.map((turn) => {
        const author = turn.matches('[data-message-author-role]') ? turn : turn.querySelector('[data-message-author-role]');
        const role = turn.getAttribute('data-turn') || (author && author.getAttribute('data-message-author-role'));
        if (role !== 'user' && role !== 'assistant') return null;
        const isUser = role === 'user';
        const textEls = this.queryFirst(
          isUser ? ['[data-message-author-role="user"] .whitespace-pre-wrap', '.whitespace-pre-wrap'] : ['.markdown'], turn);
        const els = textEls.length ? textEls : author ? [author] : [];
        const row = (turn.getAttribute('data-testid') || '').match(/conversation-turn-(\d+)$/);
        const text = this.textOf(els, { keepNewlines: isUser });
        const idEl = turn.closest('[data-message-id]') || turn.querySelector('[data-message-id]');
        return this.message({
          key: turn.getAttribute('data-turn-id') || (idEl && idEl.getAttribute('data-message-id')) || PN.hash(text.slice(0, 400)),
          role, node: els[0] || turn, text,
          index: row ? +row[1] : null,
          attachments: isUser ? this.attachments(turn, els) : this.hasGeneratedImage(turn, IMAGES)
        });
      });
    }
  }

  PN.adapters.push(new ChatGPTAdapter());
})();
