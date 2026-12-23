<p align="center"><img src="brand/logo.svg" width="128" alt="Nudgepet logo"></p>

# Nudgepet

A desktop pet that speaks up when an AI agent needs your permission, and tells
you, a little sarcastically, how long it waited while you were gone.

<p align="center">
  <a href="https://aayusharyaiam.github.io/Nudgepet/media/nudgepet-promo.mp4"><img src="docs/media/nudgepet-preview.webp" width="320" alt="Preview of the Nudgepet video: a cat asks you to allow or deny a Claude Code command"></a><br>
  <a href="https://aayusharyaiam.github.io/Nudgepet/media/nudgepet-promo.mp4"><b>▶ Watch the video with sound (47 seconds)</b></a>
</p>

- Works with Claude Code, Codex CLI, OpenCode, Cursor, Antigravity and, through a
  browser extension, Claude, ChatGPT and Gemini on the web
- Pets that watch your mouse, change expression and can be dragged anywhere
- Natural female or male voice, generated on your computer
- Linux (including Hyprland) and Windows

**[Website and beginner's guide](https://aayusharyaiam.github.io/Nudgepet/)** ·
**[Downloads](https://github.com/aayusharyaiam/Nudgepet/releases)** ·
**[Setup details and limits](NUDGEPET.md)**

## Support

<p>
  <a href="https://ko-fi.com/M7W22C5JNI"><img src="https://img.shields.io/badge/Ko--fi-FF5E5B?style=for-the-badge&logo=kofi&logoColor=white" alt="Support me on Ko-fi" height="36"></a>
  <a href="https://buymeacoffee.com/aayusharyaiam"><img src="https://img.shields.io/badge/Buy_Me_a_Coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy me a coffee" height="36"></a>
  <a href="https://github.com/sponsors/aayusharyaiam"><img src="https://img.shields.io/badge/Sponsor-24292F?style=for-the-badge&logo=githubsponsors&logoColor=EA4AAA" alt="Sponsor on GitHub" height="36"></a>
</p>

## Run from source

    git clone https://github.com/aayusharyaiam/Nudgepet.git && cd Nudgepet
    npm ci && node node_modules/electron/install.js
    npm start

## Licence and credit

AGPL-3.0-only. Nudgepet is a modified version of
[Clawd on Desk](https://github.com/rullerzhou-afk/clawd-on-desk) by rullerzhou-afk
and contributors, which does the hard work of talking to the agents. See
[NOTICE.md](NOTICE.md). All artwork and sounds here are Nudgepet's own.

The male voice (RyanSpeech, downloaded only if you pick it) is CC BY-NC-SA 4.0:
non-commercial use only.
