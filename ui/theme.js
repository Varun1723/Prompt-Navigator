// theme.js - the popup and settings follow the theme chosen in the sidebar.
(() => {
  const apply = (dark) => {
    const root = document.documentElement;
    root.classList.toggle('dark', typeof dark === 'boolean' ? dark : matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.add('ready');
  };
  chrome.storage.local.get('darkMode').then((saved) => apply(saved.darkMode));
  chrome.storage.onChanged.addListener((changes) => { if (changes.darkMode) apply(changes.darkMode.newValue); });
})();
