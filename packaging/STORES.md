# Publishing the browser extension

Build the uploads with `python3 scripts/build-extension.py` (output in `dist/`).

| Store | Reaches | Fee | Upload |
|---|---|---|---|
| [Chrome Web Store](https://chrome.google.com/webstore/devconsole) | Chrome, **Brave**, Vivaldi and other Chromium browsers | one-time US$5 | chromium zip |
| [Microsoft Edge Add-ons](https://partner.microsoft.com/dashboard/microsoftedge) | Edge | free | chromium zip |
| [Firefox Add-ons](https://addons.mozilla.org/developers/) | Firefox, Zen, LibreWolf | free | firefox zip |
| [Opera Add-ons](https://addons.opera.com/developer/) | Opera | free to my knowledge, check when signing up | chromium zip |

Brave has no store of its own: it installs from the Chrome Web Store.

## What every store will ask for

- **Name:** Nudgepet: agent approval watcher
- **Summary:** Tells your desktop pet when Claude, ChatGPT or Gemini is waiting for your approval.
- **Single purpose:** Notify the user's own desktop app when a supported AI site is waiting for approval.
- **Description:** Companion to the free Nudgepet desktop app, which is required. On claude.ai,
  chatgpt.com and gemini.google.com it checks whether an Allow/Deny prompt is showing and tells
  the app running on the same computer. No page text is read out, stored or sent.
- **Why `storage`:** keeps the pairing code and which tabs are waiting.
- **Why `http://127.0.0.1/*`:** the desktop app listens on this computer only.
- **Why the three sites:** the only places it looks for approval prompts.
- **Data collection:** none.
- **Privacy policy URL:** https://aayusharyaiam.github.io/Nudgepet/privacy.html
- **Screenshots:** 1280x800, in `packaging/store/`.

## Before you submit

Try it signed in on all three sites. It has only been tested against a stand-in page,
so the button wording on the real sites may need adding to `extension/detect.js`.
Reviews take from a day to a few weeks.
