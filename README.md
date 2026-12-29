# RTI in Real Life: SourdoughJoe

Measure the rise and fall of sourdough and view the readings in Microsoft Fabric Real-Time Intelligence. An ESP32 reads the sensors. A Raspberry Pi polls the ESP32 every 10 seconds and sends JSON to Fabric. After setup, the laptop is not part of the data path.

```mermaid
flowchart LR
    SCD41 -->|I2C| ESP32
    VL53L4CX -->|I2C| ESP32
    ESP32 -->|Local HTTP| Pi[Raspberry Pi]
    Pi -->|AMQP over secure WebSocket| Stream[Fabric Eventstream]
    Stream --> House[Eventhouse / KQL database]
    House --> Dashboard[Real-Time Dashboard]
```

## What you need

- ESP32 Feather V2 with a USB data cable, compatible 3.3 V STEMMA QT breakouts for SCD41 and VL53L4CX, and two compatible I2C cables.
- A vented jar, a stable sensor mount and independent power for the ESP32 and Pi. Keep electronics away from food, moisture and condensation. Do not seal the jar.
- Raspberry Pi with an SD card, compatible power supply and Ethernet or Wi-Fi. No Pi GPIO, camera or Bluetooth connection is needed.
- A trusted local network with 2.4 GHz Wi-Fi for the ESP32. The Pi needs access to the ESP32 on TCP 8080 and outbound HTTPS/WebSocket access on TCP 443.
- A Fabric workspace with active capacity and permission to create an Eventhouse, Eventstream and Real-Time Dashboard. Capacity usage can incur charges.

## Build in this order

1. [Install the ESP32 firmware](firmware/README.md). Verify the JSON and both counters before you configure Fabric.
2. [Create the Fabric items](fabric/README.md). Keep the Event Hub connection string private.
3. [Set up the Pi](pi/README.md). Test one event, then enable automatic startup.
4. [Import the dashboard and verify the stream](fabric/README.md#dashboard). Check that readings continue after a Pi reboot without logging in. Then turn off the laptop and check for gaps from another device.

## Planned: Fabric Activator

Activator is not configured. The dashboard does not send alerts. Wait for a real starter run with a fixed mount and a recorded feeding time before choosing a threshold. Compare the rise, peak and fall with direct observations. A sensor restart is not a new feeding. Test missing data, retries and restarts before enabling one notification per batch. See the [Fabric guide](fabric/README.md).

## What was tested

The original setup used an ESP32 Feather V2-compatible board with CircuitPython 10.1.4 and a Raspberry Pi Model B Rev 2 (ARMv6, 32-bit Raspbian 13.6, Python 3.13.5). The original Pi resumed sending after a reboot. The portable installer and other Pi models need their own hardware tests. The dashboard includes experimental peak detection. This monitor does not determine food safety or baking readiness.

The firmware adapts [Fermentoscope by Michal Brennek](https://github.com/michalbrennek/fermentoscope/tree/cd506ca0c4ea4dfe4ed0d6e0e2209af3dc7c25e9). See the [firmware license](firmware/LICENSE) and the driver attribution in [vl53l4cx.py](firmware/lib/vl53l4cx.py). This version adds HTTP handling and measurement counters. The Pi bridge and Fabric configuration are separate from the upstream Pi application.