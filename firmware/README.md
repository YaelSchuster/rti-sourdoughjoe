# ESP32 setup

Use the [Feather ESP32 V2 download page](https://circuitpython.org/board/adafruit_feather_esp32_v2/) and [board guide](https://learn.adafruit.com/adafruit-esp32-feather-v2/circuitpython). Check the board, pin aliases, flash size and serial port before writing. A different Pi does not require a different ESP32 image. A different microcontroller may require different firmware.

1. Disconnect power. Connect the SCD41 and VL53L4CX to the same STEMMA QT bus. Check breakout voltage and connector orientation. The firmware uses `board.SCL`, `board.SDA` and `board.VOLTAGE_MONITOR`. On the reference board these are GPIO20, GPIO22 and GPIO35. The sensor addresses are 0x62 and 0x29.
2. Back up existing files and flash before erasing. Keep backups private. For a verified 8 MB reference board, use the following commands on the setup computer with Python and esptool 5.7.0. Replace `PORT` with the serial port, such as `COM5` or `/dev/ttyUSB0`. Stop if verification fails. Skip flashing if the correct CircuitPython is already installed.

```text
python -m pip install esptool==5.7.0
python -m esptool --port PORT flash-id
python -m esptool --port PORT read-flash 0x0 0x800000 original.bin
python -m esptool --port PORT verify-flash 0x0 original.bin
```

3. The next commands erase the board. Use only the official **merged** CircuitPython 10.1.4 `.bin` for this board. Replace `IMAGE.bin` with the downloaded filename. If necessary, hold BOOT while tapping RESET to enter the bootloader.

```text
python -m esptool --port PORT erase-flash
python -m esptool --port PORT write-flash 0x0 IMAGE.bin
```

4. Reset. This ESP32 has USB serial, not a CIRCUITPY mass-storage drive. In Thonny, select the CircuitPython interpreter and the board's serial port. Stop the running program. Use the Files pane to create `/lib` and upload the files below. Back up existing files before replacing them. Upload `code.py` last.

| Local file | On the ESP32 |
|---|---|
| `lib/scd4x.py` | `/lib/scd4x.py` |
| `lib/vl53l4cx.py` | `/lib/vl53l4cx.py` |
| Private copy of `settings.example.toml` | `/settings.toml` |
| `code.py` | `/code.py` |

5. Set the Wi-Fi name and password in the private copy only. Keep `sourdough` and `8080` for compatibility with the supplied Pi and KQL defaults. Never put a Fabric key on the board. Keep HTTP on a trusted LAN. The firmware can also advertise readings over BLE on supported hardware.
6. Fix the distance sensor above the starting surface, pointing straight down. Leave the optical path clear. Reset the board. Startup measurements set the baseline, so do not move the mount. Check the IP in the serial output (115200 baud) or your router. Reserve that address if mDNS is unreliable.
7. Open `http://sourdough.local:8080/` on the same network or substitute the IPv4 address. Check twice at least 10 seconds apart. `scd_seq` and `tof_seq` must increase. If not, check power, cables, the two driver paths and serial errors. Wi-Fi may connect before HTTP starts.

The board reports `rise=max(0,base-dist)` in millimeters. A restart sets a new baseline. Check the measured distance against a ruler. Do not interpret a change in mount position as fermentation.