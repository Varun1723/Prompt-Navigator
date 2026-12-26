# Privacy Policy - Prompt Navigator

**Last Updated:** 2026-12-26

## 1. Introduction
Prompt Navigator ("the Extension") is **local-first**. Your AI conversations are read in your own browser to build a navigation list and **never leave your device**, unless you ask the Extension to generate a title for a specific prompt using your own API key.

## 2. Data Collection
We do **not** collect, store, or transmit any personal data to the developer or to any server managed by the developer.

- **Chat content.** The Extension reads the chat that is open on a supported site (ChatGPT, Gemini, Perplexity and, if you turn it on, Claude) to build the list and search it. When you ask it to list a whole chat, it scrolls the page up to the first message and back. Messages are kept in memory only and are gone when the tab is closed or reloaded.
- **Personal information.** We do not collect names, email addresses, IP addresses, or browsing history. There are no analytics.

## 3. Data Storage
The following is stored on your device with `chrome.storage.local`. It is not synced to other devices.

- **API keys** you enter for OpenAI or Google Gemini.
- **Generated titles**, together with the identifier of the chat and message they belong to (the 500 most recent).
- **Preferences**: theme, whether the sidebar is open, whether whole chats load automatically, and the chosen title provider.

Chat messages are never written to storage.

## 4. Third-Party Services (AI Providers)
The optional **"Generate a title"** feature uses an AI provider you choose.

- **What is sent.** When you click the title button on a prompt, the text of **that prompt only** (up to 4,000 characters) is sent directly from your browser to the selected provider, with your API key.
- **Provider policies.** These requests are governed by the provider's own policy:
  - OpenAI: https://openai.com/policies/privacy
  - Google: https://policies.google.com/privacy
- We do **not** log, intercept, or view these requests.

## 5. Justification of Permissions
- **`storage`**: saves the items listed in section 3 on your device.
- **`scripting`**: starts the sidebar on Claude after you turn it on, and in supported tabs that are already open when the Extension is installed or updated.
- **Access to `chatgpt.com`, `gemini.google.com` and `www.perplexity.ai`**: needed to read the open chat and show the sidebar.
- **Optional access to `claude.ai`**: requested only when you click "Turn on" next to Claude. You can withdraw it at any time on Chrome's extension details page.

The Extension does **not** request access to all websites.

## 6. Security
Settings open inside the sidebar, in a frame that shows the Extension's own page. The chat site cannot read that frame, so it cannot observe an API key being typed. Because there is no central database, there is no central store of user data that could be breached.

## 7. User Controls & Data Deletion
- **Settings > Delete all stored data** removes everything listed in section 3.
- Uninstalling the Extension also removes all of its stored data from that device.

## 8. Changes to This Policy
We may update this policy to reflect functional changes or legal requirements. The **Last Updated** date shows when it last changed.

## 9. Contact
Questions or concerns: please open an issue on [GitHub](https://github.com/Varun1723/Prompt-Navigator/issues).
