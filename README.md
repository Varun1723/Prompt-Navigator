# 🧭 Prompt Navigator

**Index, search and jump through long AI chats. Private by design.**

![Version](https://img.shields.io/badge/version-4.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-blue?logo=googlechrome)](https://chromewebstore.google.com/detail/prompt-navigator-ai-chat/geeekdpdieebopgfjhhapjjfmgfgepgi?hl=en)

Prompt Navigator adds a sidebar to AI chat sites that lists every prompt and reply in the open conversation. Click one to jump to it.

| Site | Support |
|---|---|
| ChatGPT | On by default |
| Google Gemini | On by default |
| Perplexity | On by default |
| Claude | Turn on once from the toolbar popup |

## Features

- **Whole conversations.** One click on **Load all** lists every message, including older ones the site has not loaded or has removed from the page.
- **Jump to message.** Works for messages that are not currently in the page.
- **Search and filters.** Search the full text of the chat. Show only prompts, replies, or messages with files.
- **Live updates.** Replies appear while they are being written.
- **Attachments.** Marks messages with images, PDFs, documents and code files.
- **Settings in the sidebar.** Theme, history loading and API keys sit next to the list. No extra tab.
- **Light and dark themes.** Follows your system until you choose one.
- **AI titles (optional).** Short titles for long prompts, using your own OpenAI or Gemini API key.

## Install

**From the Chrome Web Store:** [Prompt Navigator](https://chromewebstore.google.com/detail/prompt-navigator-ai-chat/geeekdpdieebopgfjhhapjjfmgfgepgi?hl=en)

**From source:**

1. Clone this repository:
   ```bash
   git clone https://github.com/Varun1723/Prompt-Navigator.git
   ```
2. Open `chrome://extensions/` and turn on **Developer mode**.
3. Click **Load unpacked** and select the cloned folder.

Requires Chrome 111 or later, or another Chromium browser of the same age.

## Use

1. Open a chat and click the round compass button at the lower right, or press **Alt+Shift+P**.
2. The sidebar lists the messages the site has loaded, and adds more as you scroll up. To list the whole conversation, click **Load all**: the page scrolls up to the first message and back to where you were. Scroll at any time to stop it.
3. Click a message to jump to it. The clicked message stays marked in the list. Use the arrow keys to move through the list.
4. Point at a message to copy it or, for prompts, to generate a title.

**To use it on Claude:** click the extension's toolbar icon, then **Turn on** next to Claude, and accept Chrome's prompt.

**To load every chat without clicking:** open Settings in the sidebar (the sliders button) and switch on "Load the whole chat automatically". It is off by default.

**To generate titles:** add an API key in Settings. Your provider may charge you for each title.

## Privacy

- Chat messages are read in your browser, kept in memory, and never stored or sent anywhere.
- The only exception is the title feature: it sends the one prompt you picked directly to the provider you chose.
- No analytics, no accounts, no servers.

See the [Privacy Policy](Privacy_policy.md).

| Permission | Why |
|---|---|
| `storage` | Saves preferences, API keys and generated titles on your device |
| `scripting` | Starts the sidebar on Claude once you turn it on, and in tabs already open at install or update |
| `chatgpt.com`, `gemini.google.com`, `www.perplexity.ai` | Reads the open chat and shows the sidebar |
| `claude.ai` (optional) | The same, only after you turn it on |

## Troubleshooting

**The compass button is missing.** Reload the page. On Claude, check that you turned it on in the popup.

**The list says "so far".** Not every message is loaded yet. Click **Load all**, and keep the tab visible until it finishes: browsers do not load messages in hidden tabs.

**No messages are found.** The site may have changed its page. Please [open an issue](https://github.com/Varun1723/Prompt-Navigator/issues) with the site name and the date.

**A title fails.** The message shows the provider's reason, usually an invalid key or no remaining credit.

## How it works

ChatGPT and Claude keep only the messages near the viewport in the page, and Gemini loads older ones as you scroll up. Reading the page once therefore misses most of a long chat. Prompt Navigator merges each visible part into an index and walks the chat once to fill in the rest.

These sites also pin the view to the newest message and undo scrolling done by a script. ChatGPT snaps back about a second later. Before it scrolls, the extension sends the page the same signal a mouse wheel would, so a jump stays where you asked for it.

```
├── manifest.json
├── background.js          # Claude opt-in, title requests
├── content.js             # Connects adapter, index and sidebar
├── adapters/              # One file per site: finds messages in the page
│   ├── base.js
│   ├── chatgpt.js
│   ├── claude.js
│   ├── gemini.js
│   ├── perplexity.js
│   └── upcoming/          # Drafts, not loaded
├── lib/
│   ├── text.js            # Message to plain text
│   ├── store.js           # Merges partial views into one ordered index
│   └── scroll.js          # Walks the chat, seeks to a message
├── ui/
│   ├── panel.js           # Sidebar
│   ├── panel-styles.js
│   ├── popup.html / .js   # Toolbar popup
│   ├── options.html / .js # Settings, shown inside the sidebar
│   ├── theme.js           # Theme for popup and settings
│   └── pages.css
├── icons/
└── app/                   # Documentation website
```

**When a site changes its layout**, its adapter is normally the only file to edit. An adapter implements:

- `conversationId()`: the id of the open chat, from the address
- `collect()`: the messages currently in the page, oldest first, each with a stable key

## Contributing

Bug reports and pull requests are welcome. Please test on every site your change touches, with a chat long enough to scroll.

## License

MIT License. Copyright (c) 2025 Prompt Navigator

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

Prompt Navigator is not affiliated with OpenAI, Anthropic, Google or Perplexity.
