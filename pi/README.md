# Raspberry Pi setup

Use a Linux Raspberry Pi with Python 3.10 or later, SQLite, TLS, systemd user services and a persistent home directory. A Pico or Pico W is a microcontroller and cannot run this Linux collector.

| Model | Suggested setup | Evidence |
|---|---|---|
| Zero 2 W, Pi 3, 4 or 5 | Select a supported Lite image for the exact board in Imager; 64-bit where supported | Not hardware tested |
| Pi 2 | Compatible 32-bit Lite image and Ethernet or USB Wi-Fi | Not hardware tested |
| Pi 1, Zero or Zero W | Compatible ARMv6 32-bit image; check network adapter | Not hardware tested |

See the [cable checklist](../README.md#cable-checklist) for power and network connections. The original bridge ran on a Model B Rev 2 (ARMv6). That model is not required.

In Raspberry Pi Imager, select your board and OS. Set a username, hostname, network, country and SSH authentication. Prefer an SSH key. Boot the Pi and use `ssh USER@PI_ADDRESS` with your own values. Verify the host key. Run the following as your regular Pi user, not root.

```sh
uname -m
python3 --version
sudo apt update
sudo apt install -y git python3-venv ca-certificates curl
curl --max-time 8 http://sourdough.local:8080/
git clone https://github.com/YaelSchuster/rti-sourdoughjoe.git
cd rti-sourdoughjoe
sh pi/install.sh
```

For a private repository, use an authorized GitHub account or transfer an extracted source archive to the Pi. If `.local` fails, use the ESP32 IPv4 address in both the dry run and configuration. Use a DHCP reservation. The Pi IP is not the sensor IP.

## Check before starting

```sh
app="$HOME/.local/share/sourdough"
"$app/.venv/bin/python" -m unittest discover -s pi
"$app/.venv/bin/python" "$app/forwarder.py" --dry-run sourdough.local
"$app/.venv/bin/python" "$app/configure.py"
"$app/.venv/bin/python" "$app/forwarder.py" --once
```

The dry run validates one snapshot without sending it. The configuration prompts for the ESP32 address, Event Hub name and hidden connection string from [Fabric](../fabric/README.md). The credential is stored unencrypted in `~/.local/state/sourdough/endpoint.json` with mode 0600. Protect the SD card. Never put secrets in commands, screenshots or Git. Repeat configuration and restart the service after key rotation.

Find the exact `pi-test-` reading ID in Eventhouse before starting the service. A send acknowledgement alone does not confirm table ingestion. Check system time and outbound TCP 443 if TLS fails. On older boards, allow several minutes for startup and package installation.

## Start automatically

```sh
sudo loginctl enable-linger "$(id -un)"
loginctl show-user "$(id -un)" -p Linger
systemctl --user enable --now sourdough.service
systemctl --user is-active sourdough.service
journalctl --user -u sourdough.service -n 15 --no-pager
```

Expect `Linger=yes` and `active`. Lingering starts the user service manager at boot, including other enabled user services. Verify several distinct `pi-` readings. Run `sudo reboot` and check Eventhouse before logging in again. Keep only one continuous collector for each sensor. This installer is for a new Pi; it uses the same service name as the prototype.

The collector skips old and repeated snapshots. SQLite keeps up to 60 pending readings, with up to 10 sent together during recovery. A long outage can cause dropped readings. A lost acknowledgement can cause duplicates. Deduplicate by `reading_id`. The queue cannot recover samples never collected while power or the local network was down.

To update, repeat the install and run `systemctl --user restart sourdough`. To stop, run `systemctl --user disable --now sourdough`. This retains configuration and data. Use `sudo poweroff` and wait for shutdown before disconnecting power.