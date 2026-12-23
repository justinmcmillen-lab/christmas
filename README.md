# Under the red cap

A 3D Christmas game by Justin McMillen. Ride and fly reindeer, meet the elves of Soppheim, win over the dark deer of the Black Wood.

- `game/` is the whole game: plain HTML, CSS and JavaScript, with its fonts and three.js included. Any web server can serve it. There is no build step.
- `install.sh [host] [port]` copies it from another computer to Terminus over SSH.
- `CLAUDE.md` tells Claude Code how to install and update it.

Saves live in each browser (localStorage, key `red-cap-night`), so updating the game does not touch them.
