#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
app="$HOME/.local/share/sourdough"
units="$HOME/.config/systemd/user"
mkdir -p "$app" "$units"
python3 -m venv "$app/.venv"
"$app/.venv/bin/python" -m pip install -r requirements.txt
install -m 600 bridge.py forwarder.py configure.py "$app/"
install -m 600 sourdough.service "$units/"
systemctl --user daemon-reload
echo 'Installed. Configure the endpoint and test before enabling the service.'