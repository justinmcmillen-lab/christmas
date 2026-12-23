# Installing on Terminus

Terminus is Justin's Debian home server, reached with `ssh terminus` or over Tailscale. It is headless and runs other services. The goal is the contents of `game/` served at `/red-cap/`, next to his other games.

**Look first, change nothing:**
- Is this session on Terminus or on the iMac? (`hostname`)
- What serves games now? Expected, but not confirmed: a Docker container named `games` (nginx) on port 8081, with `/DATA/games` mounted read-only at `/usr/share/nginx/html`, and Pond Drop at `/pond-drop/`. Check with `docker ps`, `docker inspect games` and `ss -tlnp`.
- Port 8081 was also planned for the Northstar website through Caddy. If something other than the games container holds it, leave that alone and use the port the games are really on, or a free one.

**Then install:**
- Keep a clone of this repo (`justinmcmillen-lab/christmas`) on Terminus, outside the web root (for example `~/christmas`). It is a private repo: use the GitHub sign-in already there, or a read-only deploy key made for this repo. Justin adds the key on GitHub himself.
- Copy `game/` to the games folder as `red-cap`, readable by the web server. Do not serve the clone itself, so `.git` is never exposed.
- Do not stop, replace or reconfigure other services, and do not make anything public (no Tailscale Funnel, no port forwarding), unless Justin asks.

**Check:** `curl -fs http://localhost:PORT/red-cap/` contains "Under the red cap", `red-cap/js/main.js` and `red-cap/lib/three.min.js` return 200, and Pond Drop still loads.

**Update later:** `git pull` in the clone, then copy `game/` over again. When editing files in `game/js`, `game/css` or `game/lib`, change the `?v=` number in `game/index.html` so browsers fetch the new version.
