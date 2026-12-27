# retro-arcade-tests

Experimental builds of **MAC-PAN**, a small arcade game written for the browser. One yellow circle, a lot of dots, and a few ghosts who pay attention.

![status](https://img.shields.io/badge/status-early%20access-yellow) ![version](https://img.shields.io/badge/version-1.0.3-blue) ![license](https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey) ![support](https://img.shields.io/badge/support-not%20available-red)

## About

MAC-PAN is a loving tribute to a game you already know how to play. Everything you know will help you. Almost.

The game is a single static site: no install, no account, no launcher. Open it in a desktop browser with a keyboard.

## Links

- [Website](https://posibility860.github.io/retro-arcade-tests/)
- [Trailer](https://posibility860.github.io/retro-arcade-tests/trailer.html)
- [Store page](https://posibility860.github.io/retro-arcade-tests/store.html)
- [Patch notes](https://posibility860.github.io/retro-arcade-tests/patches.html)

## Status

Early access, invite only. Keys are issued individually and are nontransferable. If you do not have a key, you cannot play yet. Please do not ask for one.

Current build: **v1.0.3**

## Features

- Nine mazes, and then some
- Ghosts with opinions
- An in-game shop, for your convenience
- A battle pass with thirty tiers
- Retro CRT look, with scanlines
- Progress that follows you between sessions

## Controls

Keyboard only. You will figure it out.

## Tech

- Plain HTML5 canvas and vanilla JavaScript, no frameworks
- Hosted on GitHub Pages
- Cloud saves and live settings through Firebase (Realtime Database and Authentication)

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | Landing page and countdown |
| `play.html` | The game |
| `enter.html` | Early access key entry |
| `store.html` | Store page |
| `patches.html` | Patch notes |
| `trailer.html` | Trailer |
| `game.js`, `boss.js`, `shop.js`, `items.js`, `mazes.js` | Game code and data |
| `cloud.js`, `sync.js`, `firebase-config.js` | Saves and live settings |
| `panel/` | Developer tools (sign-in required) |

## Changelog

### v1.0.3
- Fixed a bug where fun was possible.
- Someone actually won somehow. That will not happen again.
- Found a glitch where enemies spawn in real life and take over the player's house. Decided it was funnier to leave in.
- Found a way to turn player mental breakdowns into milkshakes. Made the game 10x harder in response to how tasty the shakes are.
- Ghosts now pay closer attention.
- Added new ways to lose.
- The shop is now harder to close, for your convenience.

## Known issues

- The game is still hard to quit.

## Contributing

Not accepting contributions. Pull requests will be closed with a polite silence.

## License

Copyright (c) An indie developer. All rights reserved. No license is granted to copy, modify, or redistribute this code.

## Support

Support is not available.
