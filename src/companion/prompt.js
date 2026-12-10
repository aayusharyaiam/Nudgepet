"use strict";

// The text the user pastes into their AI agent to get pet-profile.md.
module.exports = `Create a file called pet-profile.md so my desktop pet can tease me.
Use only what you already know from our conversations and memory. If you don't
know something, leave it blank instead of guessing. Leave out passwords, keys,
addresses, contact details, health, money and anything about other people.
Use exactly these headings:

# Pet Profile
## Call me
(one name or nickname)
## About me
(up to 5 short bullets: work, current projects)
## Habits to tease
(up to 5 short bullets, harmless ones only)
## Off limits
(topics never to joke about)
## Roast level
(mild, medium or spicy)
## My lines
(10 sarcastic one-liners, under 20 words, about leaving an AI agent waiting
for permission. Use {app} for the app name and {waited} for the time.)

Show me the file so I can review it before I save it.
`;
