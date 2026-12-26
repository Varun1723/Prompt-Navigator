// popup.js - shows what the extension sees in the current tab.
const $ = (id) => document.getElementById(id);
const CLAUDE = { origins: ['https://claude.ai/*'] };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

$('version').textContent = chrome.runtime.getManifest().version;

async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function showTab() {
  const tab = await currentTab();
  const status = tab && await chrome.tabs.sendMessage(tab.id, { type: 'PN_STATUS' }).catch(() => null);
  $('open').hidden = !status;
  $('here').classList.toggle('active', !!status);
  if (!status) {
    $('here-title').textContent = 'Not active in this tab';
    $('here-text').textContent = 'Open a chat on one of the sites below. If you already have, reload the page.';
    return;
  }
  $('here-title').textContent = `Active on ${status.label}`;
  $('here-text').textContent = `${plural(status.prompts, 'prompt', 'prompts')}, ${plural(status.replies, 'reply', 'replies')}${status.complete ? '' : ' so far'}`;
}

async function showClaude() {
  const on = await chrome.permissions.contains(CLAUDE);
  $('claude-on').hidden = !on;
  $('claude-enable').hidden = on;
}

$('open').addEventListener('click', async () => {
  const tab = await currentTab();
  await chrome.tabs.sendMessage(tab.id, { type: 'PN_TOGGLE', open: true }).catch(() => {});
  window.close();
});
// Chrome only shows its permission prompt straight from a click.
$('claude-enable').addEventListener('click', async () => {
  await chrome.permissions.request(CLAUDE);
  showClaude();
});

showTab();
showClaude();
