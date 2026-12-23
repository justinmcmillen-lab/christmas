#!/bin/bash
# Puts "Under the red cap" on Terminus, next to Pond Drop. Run it on the iMac.
# Running it again updates the game. Usage: install.sh [host] [port]
H="${1:-terminus}"; PORT="${2:-8081}"
cd "$(dirname "$0")" || exit 1
[ -f game/index.html ] || { echo "The game folder is missing next to install.sh."; exit 1; }
echo "1/2  Copying the game to $H"
COPYFILE_DISABLE=1 tar -czf - game | ssh "$H" 'rm -rf ~/.red-cap-new && mkdir ~/.red-cap-new && tar -xzf - -C ~/.red-cap-new' || { echo "Could not copy to $H. Does 'ssh $H' work?"; exit 1; }
echo "2/2  Putting it in place (Terminus may ask for your password)"
ssh -t "$H" "PORT=$PORT"'
G=/DATA/games
sudo mkdir -p $G && sudo rm -rf $G/.red-cap-old || exit 1
[ -d $G/red-cap ] && sudo mv $G/red-cap $G/.red-cap-old
sudo mv ~/.red-cap-new/game $G/red-cap && sudo chown -R root:root $G/red-cap && sudo chmod -R a+rX $G/red-cap && rmdir ~/.red-cap-new || exit 1
if ! sudo docker container inspect games >/dev/null 2>&1; then
  echo "Starting the games web server"
  sudo docker run -d --name games --restart unless-stopped -p $PORT:80 -v /DATA/games:/usr/share/nginx/html:ro nginx:alpine >/dev/null
else sudo docker start games >/dev/null; fi
for i in 1 2 3 4 5 6 7 8; do
  if curl -fs http://localhost:$PORT/red-cap/ | grep -q "Under the red cap"; then echo OK; sudo rm -rf $G/.red-cap-old; exit 0; fi; sleep 1
done
echo "The files are in place, but port $PORT is not serving them. This is what the web server says:"
sudo docker ps -a --filter name=games; sudo docker inspect -f "{{range .Mounts}}{{.Source}} -> {{.Destination}}{{end}}" games
exit 1' || { echo; echo "Something did not work. Paste everything above into the chat."; exit 1; }
echo; echo "Done. Play it at  http://$H:$PORT/red-cap/"
