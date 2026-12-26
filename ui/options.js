// options.js - settings. This page is shown in a frame inside the sidebar, in
// the popup, and in Chrome's own options dialog. Because it is the extension's
// page, the chat site cannot read it or see what is typed into it.
//
// The supported chat sites are able to frame this page, so nothing here acts on
// a single click that a hidden frame could trick someone into: deleting takes
// two clicks, and browsers do not show confirm() dialogs from such frames.
const $ = (id) => document.getElementById(id);
const PROVIDERS = {
  gemini: { label: 'Gemini API key', url: 'https://aistudio.google.com/app/apikey' },
  openai: { label: 'OpenAI API key', url: 'https://platform.openai.com/api-keys' }
};

if (new URLSearchParams(location.search).get('from') === 'popup') {
  $('back').hidden = false;
  document.documentElement.classList.add('in-popup');
}

async function load() {
  const saved = await chrome.storage.local.get(['pn_autoload', 'pn_provider', 'pn_key_gemini', 'pn_key_openai', 'darkMode']);
  const provider = saved.pn_provider === 'openai' ? 'openai' : 'gemini';
  $('autoload').checked = saved.pn_autoload === true;
  $('provider').value = provider;
  $('key-label').textContent = PROVIDERS[provider].label;
  $('get-key').href = PROVIDERS[provider].url;
  $('key').value = saved[`pn_key_${provider}`] || '';
  $('remove').hidden = !$('key').value;
  const theme = saved.darkMode === true ? 'dark' : saved.darkMode === false ? 'light' : 'system';
  for (const b of $('theme').children) b.setAttribute('aria-pressed', String(b.dataset.theme === theme));
}

function say(id, text) {
  $(id).textContent = text;
  setTimeout(() => { $(id).textContent = ''; }, 3000);
}

$('autoload').addEventListener('change', () => chrome.storage.local.set({ pn_autoload: $('autoload').checked }));
$('theme').addEventListener('click', async (e) => {
  const theme = e.target.dataset.theme;
  if (!theme) return;
  if (theme === 'system') await chrome.storage.local.remove('darkMode');
  else await chrome.storage.local.set({ darkMode: theme === 'dark' });
  load();
});
$('provider').addEventListener('change', async () => {
  await chrome.storage.local.set({ pn_provider: $('provider').value });
  load();
});
$('save').addEventListener('click', async () => {
  const key = $('key').value.trim();
  if (!key) return say('key-msg', 'Paste a key first.');
  await chrome.storage.local.set({ pn_provider: $('provider').value, [`pn_key_${$('provider').value}`]: key });
  await load();
  say('key-msg', 'Key saved on this device.');
});
$('remove').addEventListener('click', async () => {
  await chrome.storage.local.remove(`pn_key_${$('provider').value}`);
  await load();
  say('key-msg', 'Key removed.');
});

let armed = 0;
$('clear').addEventListener('click', async () => {
  const button = $('clear');
  if (!button.classList.contains('armed')) {
    button.classList.add('armed');
    button.textContent = 'Click again to delete';
    armed = setTimeout(() => { button.classList.remove('armed'); button.textContent = 'Delete all stored data'; }, 4000);
    return;
  }
  clearTimeout(armed);
  button.classList.remove('armed');
  button.textContent = 'Delete all stored data';
  await chrome.storage.local.clear();
  await load();
  say('clear-msg', 'Deleted.');
});

chrome.storage.onChanged.addListener(load);
load();
