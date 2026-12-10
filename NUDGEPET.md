# Nudgepet: setup, supported agents and limits

A desktop pet that tells you when an AI agent needs you, and how long it waited.
A fork of [Clawd on Desk](https://github.com/rullerzhou-afk/clawd-on-desk), AGPL-3.0.

## Run it

    npm ci && node node_modules/electron/install.js
    npm start

Linux (Wayland) also needs `swayidle`; `speech-dispatcher` and `espeak-ng` are
the fallback voice. Open **My Pet** from the pet's right-click menu.

## Which agents it hears

| Agent | How | Notes |
|---|---|---|
| Claude Code | hook | On by default |
| Codex CLI | hook | On by default. In "auto" mode you answer in Codex; the pet still announces it |
| OpenCode | plugin | Press Connect in My Pet, then restart OpenCode |
| Cursor | hook | Press Connect. Guesses "might be waiting" after 60s |
| Antigravity CLI | hook | State only, no permission signal |
| Antigravity app and other desktop apps | notifications | Only if the app posts one |
| Claude, ChatGPT, Gemini in a browser | `extension/` | See below |

## Browser extension

Chrome or Edge: `chrome://extensions`, enable Developer mode, **Load unpacked**,
choose `extension/`. Firefox: `about:debugging`, **Load Temporary Add-on**,
choose `extension/manifest.json`, and allow it on the three sites. Then paste
the pairing code from My Pet into the extension.

## Privacy

Your profile stays on this computer. From notifications, only approval requests
from agent apps are used. The extension sends the site name and whether it is
waiting. The only download is the voice you choose.

## Not verified yet

- Windows, including its notification reader.
- The browser extension against the live sites.
- Go to Terminal inside tmux, or with several windows from one terminal process.

## Voices

Female: LJSpeech (public domain). Male: RyanSpeech, CC BY-NC-SA 4.0
(non-commercial). Both run through sherpa-onnx and Piper models.

