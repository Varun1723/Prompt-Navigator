// claude.js - claude.ai
//
// Since Oct 2026 the transcript is a virtual list: each message sits in a
// numbered [data-index] row and only the rows near the viewport exist.
(() => {
  const PN = globalThis.PN;
  const STATUS = '[data-cds="TurnStatus"]'; // thinking and tool activity rows

  class ClaudeAdapter extends PN.BaseAdapter {
    id = 'claude';
    label = 'Claude';
    hosts = ['claude.ai'];
    scrollers = ['[data-autoscroll-container]'];
    busy = '[data-is-streaming="true"]';

    conversationId() {
      return (location.pathname.match(/\/(?:chat|share)\/([\w-]+)/) || [])[1] || null;
    }

    collect() {
      const users = this.queryFirst(['[data-testid="user-message"]', '.font-user-message'])
        .map((node) => ({ role: 'user', node }));
      const answers = this.queryFirst([
        '[data-testid="assistant-message"]', '[data-cds="AssistantMessage"]',
        '[data-is-streaming]', '.font-claude-response', '.font-claude-message'
      ]).map((node) => ({ role: 'assistant', node }));
      return [...users, ...answers]
        .sort((a, b) => (a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map((m) => this.read(m))
        .filter(Boolean);
    }

    read({ role, node }) {
      const row = node.closest('[data-index]');
      const index = row ? Number(row.getAttribute('data-index')) : null;
      const turn = node.closest('[data-turn-key]');
      const isUser = role === 'user';
      let els = [node];
      if (!isUser) {
        const blocks = this.queryFirst(['.standard-markdown, .progressive-markdown'], node)
          .filter((el) => !el.closest(STATUS));
        if (blocks.length) els = blocks;
      }
      const text = this.textOf(els, { keepNewlines: isUser });
      const scope = node.closest('[data-user-scope]') || node.closest('[data-cds="UserMessage"]');
      return this.message({
        key: (turn && turn.getAttribute('data-turn-key')) || (index != null ? `row-${index}` : PN.hash(text.slice(0, 400))),
        role, node: els[0], text, index,
        attachments: isUser && scope ? this.attachments(scope, els) : [],
        streaming: !isUser && !!node.closest(this.busy)
      });
    }
  }

  PN.adapters.push(new ClaudeAdapter());
})();
