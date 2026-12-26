// panel-styles.js - sidebar styles, applied inside the shadow root so they
// cannot leak into the chat page and the page cannot restyle the sidebar.
// The colour tokens are shared with ui/pages.css (popup and settings).
(() => {
  const PN = (globalThis.PN = globalThis.PN || {});
  PN.styles = `
:host { all: initial; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }

.root {
  --bg: #f4f6f9; --head: #ffffff; --card: #ffffff; --line: #e3e7ee; --line-soft: #eef1f5;
  --text: #101828; --muted: #5d6779; --hover: #f1f4f9;
  --accent: #2459e0; --accent-soft: #e8efff; --on-accent: #ffffff;
  --shadow: 0 1px 2px rgb(16 24 40 / .06); --toast: #101828; --on-toast: #ffffff;
  font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--text);
}
.root.dark {
  --bg: #0d1015; --head: #12161d; --card: #171c24; --line: #272e3a; --line-soft: #1f252f;
  --text: #e7eaf0; --muted: #98a2b3; --hover: #1e242e;
  --accent: #7ba6ff; --accent-soft: #1b2944; --on-accent: #0b1220;
  --shadow: 0 1px 2px rgb(0 0 0 / .4); --toast: #e7eaf0; --on-toast: #101828;
  color-scheme: dark;
}
button, input { font: inherit; color: inherit; }
button { cursor: pointer; background: none; border: 0; padding: 0; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; display: block; flex: none; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* floating button */
.toggle {
  position: fixed; right: 20px; bottom: 96px; z-index: 2147483646;
  width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center;
  background: var(--card); border: 1px solid var(--line);
  box-shadow: 0 6px 18px rgb(16 24 40 / .18), 0 1px 3px rgb(16 24 40 / .12);
  transition: transform .15s ease, box-shadow .15s ease;
}
.toggle:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgb(16 24 40 / .24), 0 1px 3px rgb(16 24 40 / .12); }
.toggle img { width: 32px; height: 32px; display: block; }

/* panel */
.panel {
  position: fixed; inset: 0 0 0 auto; z-index: 2147483647; width: min(368px, 100vw);
  display: flex; flex-direction: column; background: var(--bg);
  border-left: 1px solid var(--line); box-shadow: -12px 0 32px rgb(16 24 40 / .12);
  transition: transform .18s ease, visibility .18s;
}
.dark .panel { box-shadow: -12px 0 32px rgb(0 0 0 / .45); }
.panel.closed { transform: translateX(104%); visibility: hidden; }

.head { display: flex; align-items: center; gap: 10px; padding: 12px 8px 12px 14px; background: var(--head); border-bottom: 1px solid var(--line); }
.head img { width: 28px; height: 28px; flex: none; }
.brand { flex: 1; min-width: 0; }
.brand h2 { margin: 0; font-size: 14px; line-height: 1.25; font-weight: 650; letter-spacing: -.005em; }
.sub { display: block; font-size: 11.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.icons { display: flex; }
.icon { width: 32px; height: 32px; border-radius: 8px; display: grid; place-items: center; color: var(--muted); transition: background .12s, color .12s; }
.icon:hover { background: var(--hover); color: var(--text); }

.view { flex: 1; min-height: 0; display: flex; flex-direction: column; }

/* search and filters */
.tools { padding: 12px 12px 10px; display: grid; gap: 8px; }
.search { display: flex; align-items: center; gap: 8px; padding: 0 6px 0 11px; height: 38px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); color: var(--muted); box-shadow: var(--shadow); transition: border-color .12s, box-shadow .12s; }
.search:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--text); }
.search input::placeholder { color: var(--muted); opacity: 1; }
.search input::-webkit-search-cancel-button { display: none; }
.search .icon { width: 26px; height: 26px; }
.search .icon svg { width: 14px; height: 14px; }
.tabs { display: flex; gap: 2px; background: var(--line-soft); border-radius: 10px; padding: 3px; }
.dark .tabs { background: #161b23; }
.tabs button { flex: 1 1 auto; height: 28px; padding: 0 8px; border-radius: 7px; color: var(--muted); font-size: 12.5px; white-space: nowrap; transition: background .12s, color .12s; }
.tabs button:hover { color: var(--text); }
.tabs button[aria-pressed="true"] { background: var(--card); color: var(--text); font-weight: 600; box-shadow: var(--shadow); }
.dark .tabs button[aria-pressed="true"] { background: #2a3240; }
.tabs i { font-style: normal; font-weight: 500; margin-left: 5px; opacity: .7; font-variant-numeric: tabular-nums; font-size: 11.5px; }

/* history banner */
.history { margin: 0 12px 10px; padding: 9px 9px 9px 12px; border-radius: 10px; background: var(--accent-soft); display: grid; gap: 8px; font-size: 12.5px; }
.history .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.pill { flex: none; height: 28px; padding: 0 12px; border-radius: 7px; background: var(--accent); color: var(--on-accent); font-weight: 600; font-size: 12px; }
.pill:hover { filter: brightness(1.08); }
.bar { height: 3px; border-radius: 2px; background: rgb(127 140 165 / .28); overflow: hidden; margin-right: 3px; }
.bar i { display: block; height: 100%; width: 100%; background: var(--accent); transform-origin: left; transform: scaleX(0); transition: transform .2s; }

/* message list: a prompt and its reply share one card */
.list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: 0; padding: 2px 12px 18px; list-style: none; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
.item { position: relative; background: var(--card); border: 1px solid var(--line); border-radius: 12px; margin-top: 8px; box-shadow: var(--shadow); content-visibility: auto; contain-intrinsic-size: auto 58px; transition: border-color .12s; }
.item:first-child { margin-top: 0; }
.item.user:has(+ .assistant) { border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
.item.user + .assistant { border-top-color: var(--line-soft); border-top-left-radius: 0; border-top-right-radius: 0; margin-top: -1px; }
.go { display: grid; grid-template-columns: 34px 1fr; width: 100%; text-align: left; padding: 10px 12px 10px 8px; border-radius: inherit; align-items: start; transition: background .12s; }
.go:focus-visible { outline-offset: -2px; }
.item:hover .go { background: var(--hover); }
.num { justify-self: center; min-width: 22px; height: 20px; padding: 0 5px; border-radius: 6px; display: grid; place-items: center; background: var(--accent-soft); color: var(--accent); font-weight: 650; font-size: 11.5px; font-variant-numeric: tabular-nums; }
.num:empty { background: none; }
.assistant .num { background: none; color: var(--muted); opacity: .75; }
.assistant .num svg { width: 14px; height: 14px; }
.body { min-width: 0; display: grid; gap: 3px; }
.preview { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
.user .preview { font-weight: 550; }
.assistant .preview { color: var(--muted); font-size: 12.5px; }
.user .title { font-weight: 650; }
.user .title + .preview { font-weight: 400; color: var(--muted); font-size: 12.5px; -webkit-line-clamp: 1; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.meta span { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px; border-radius: 6px; background: var(--line-soft); color: var(--muted); font-size: 11px; font-weight: 500; }
.meta svg { width: 12px; height: 12px; }
mark { background: #ffe08a; color: #14181f; border-radius: 3px; padding: 0 1px; }

.item.current { border-color: var(--accent); z-index: 1; }
.item.current .go { background: var(--accent-soft); }
.item.current .num { background: var(--accent); color: var(--on-accent); opacity: 1; }
.item.current::before { content: ""; position: absolute; left: -1px; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--accent); }

.acts { position: absolute; top: 6px; right: 6px; display: flex; border-radius: 8px; background: var(--card); border: 1px solid var(--line); box-shadow: var(--shadow); opacity: 0; pointer-events: none; transition: opacity .12s; }
.item:hover .acts, .item:focus-within .acts { opacity: 1; pointer-events: auto; }
.acts .icon { width: 28px; height: 28px; }
.acts svg { width: 15px; height: 15px; }

.empty { margin-top: 48px; padding: 0 28px; text-align: center; color: var(--muted); display: grid; gap: 4px; justify-items: center; }
.empty .ring { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: var(--accent-soft); color: var(--accent); margin-bottom: 8px; }
.empty .ring svg { width: 20px; height: 20px; }
.empty b { color: var(--text); font-size: 14px; }

/* settings view */
.subhead { display: flex; align-items: center; gap: 4px; padding: 8px 8px; border-bottom: 1px solid var(--line); background: var(--head); }
.subhead h3 { margin: 0; font-size: 13.5px; font-weight: 650; }
.frame { flex: 1; width: 100%; border: 0; background: var(--bg); color-scheme: normal; }

.toast { position: absolute; left: 14px; right: 14px; bottom: 16px; padding: 10px 14px; border-radius: 10px; background: var(--toast); color: var(--on-toast); font-weight: 500; box-shadow: 0 8px 24px rgb(0 0 0 / .28); z-index: 3; }
@media (prefers-reduced-motion: reduce) { *, .panel { transition: none !important; } }
@media print { .root { display: none; } }
`;
})();
