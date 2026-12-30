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

Use a Raspberry Pi that meets the [collector requirements](pi/README.md). You do not need the original Model B. Examples with built-in Wi-Fi include the [Zero 2 W](https://www.raspberrypi.com/products/raspberry-pi-zero-2-w/), [Pi 4 Model B](https://www.raspberrypi.com/products/raspberry-pi-4-model-b/) and [Pi 5](https://www.raspberrypi.com/products/raspberry-pi-5/). These models have not been tested in this project.

### Parts and shopping links

The AliExpress links open searches, not verified listings. Check the model, connectors and 3.3 V compatibility before buying. Choose sensor modules, not bare chips.

| Component | Purpose | AliExpress |
|---|---|---|
| ESP32 Feather V2-compatible board (XU-5400) | Reads both sensors and sends data over Wi-Fi | [View ESP32 boards](https://www.aliexpress.com/wholesale?SearchText=XU-5400+ESP32+Feather+V2) |
| VL53L4CX time-of-flight sensor | Measures the distance to the starter surface to track rise and fall | [View VL53L4CX modules](https://www.aliexpress.com/wholesale?SearchText=VL53L4CX+sensor+module) |
| SCD41 sensor module | Measures CO2, temperature and relative humidity | [View SCD41 modules](https://www.aliexpress.com/wholesale?SearchText=SCD41+CO2+sensor+module) |
| JST-SH 1.0 mm 4-pin Qwiic cable | Connects the ESP32 to the VL53L4CX | [View Qwiic cables](https://www.aliexpress.com/wholesale?SearchText=JST+SH+1.0+4+pin+Qwiic+cable) |
| Female-to-female Dupont jumper wires | Connect the SCD41 to the same I2C bus | [View jumper wires](https://www.aliexpress.com/wholesale?SearchText=Dupont+female+to+female+jumper+wires) |
| USB-A to USB-C data cable | Programs and powers the ESP32 | [View USB data cables](https://www.aliexpress.com/wholesale?SearchText=USB+A+to+USB+C+data+cable) |

Compare the parts with the [Adafruit ESP32 Feather V2](https://www.adafruit.com/product/5400), [CircuitPython board target](https://circuitpython.org/board/adafruit_feather_esp32_v2/), [ST VL53L4CX specifications](https://www.st.com/en/imaging-and-photonics-solutions/vl53l4cx.html) and [Adafruit SCD41 breakout](https://www.adafruit.com/product/5190).

### Cable checklist

| Quantity | Cable | Connection |
|---|---|---|
| 1 | [STEMMA QT / Qwiic cable](https://www.adafruit.com/product/4210), 4-pin JST-SH at both ends | ESP32 to VL53L4CX. |
| 4 | Female-to-female Dupont jumper wires | Use male headers on both ends of the connection. With power off, connect the SCD41 to the shared bus: 3.3 V supply, GND, SDA and SCL. Check the pin labels, not the wire colors. |
| 1 | USB-A to USB-C data and power cable | Computer to ESP32 for setup. Match the plugs to your computer and board. A charge-only cable cannot install firmware. Reuse the cable with a USB wall charger after setup. |
| 1 | Pi power supply with matching cable | Choose one: [Micro-USB for Zero 2 W or Pi 3 Model B/B+](https://www.raspberrypi.com/products/micro-usb-power-supply/), [15 W USB-C for Pi 4](https://www.raspberrypi.com/products/type-c-power-supply/) or [27 W USB-C for Pi 5](https://www.raspberrypi.com/products/27w-power-supply/). No separate cable is needed if the supply has one attached. |
| 1 optional | Ethernet patch cable (RJ45) | Pi Ethernet port to router or switch, only for a wired connection. |

If the VL53L4CX has a spare Qwiic socket and the SCD41 has a matching socket, use a second Qwiic cable instead of the four jumper wires. No cable connects the Pi to the ESP32. They communicate over the local network.

### Other requirements

- A vented jar, a stable sensor mount and independent power for the ESP32 and Pi. Keep electronics away from food, moisture and condensation. Do not seal the jar.
- Raspberry Pi with an SD card, compatible power supply and Ethernet or Wi-Fi. No Pi GPIO, camera or Bluetooth connection is needed.
- A trusted local network with 2.4 GHz Wi-Fi for the ESP32. The Pi needs access to the ESP32 on TCP 8080 and outbound HTTPS/WebSocket access on TCP 443.
- A Fabric workspace with active capacity and permission to create an Eventhouse, Eventstream and Real-Time Dashboard. Capacity usage can incur charges.

## What does Fabric cost?

If you have access to an active Fabric capacity with enough spare capacity, you can use it without buying a separate one. For a short demo, check whether you qualify for a [free Fabric trial](https://learn.microsoft.com/fabric/fundamentals/fabric-trial).

For comparison, a dedicated pay-as-you-go F4 in East US costs **USD 0.72 per hour**, or **USD 5.76 for 8 hours** and **USD 518.40 for 30 days** of continuous operation, before storage and taxes. This is an example, not a required size or a measured bill. See [Fabric costs](fabric/README.md#fabric-costs) for assumptions and regional pricing.

## Build in this order

1. [Install the ESP32 firmware](firmware/README.md). Verify the JSON and both counters before you configure Fabric.
2. [Create the Fabric items](fabric/README.md). Keep the Event Hub connection string private.
3. [Set up the Pi](pi/README.md). Test one event, then enable automatic startup.
4. [Import the dashboard and verify the stream](fabric/README.md#dashboard). Check that readings continue after a Pi reboot without logging in. Then turn off the laptop and check for gaps from another device.

## Planned: Fabric Activator

Activator is not configured. The dashboard does not send alerts. Wait for a real starter run with a fixed mount and a recorded feeding time before choosing a threshold. Compare the rise, peak and fall with direct observations. A sensor restart is not a new feeding. Test missing data, retries and restarts before enabling one notification per batch. See the [Fabric guide](fabric/README.md).

## What was tested

The original setup used an ESP32 Feather V2-compatible board with CircuitPython 10.1.4 and a Raspberry Pi Model B Rev 2 (ARMv6, 32-bit Raspbian 13.6, Python 3.13.5) with Micro-USB power and a Realtek RTL8188ETV USB Wi-Fi adapter. The original Pi resumed sending after a reboot. The portable installer and other Pi models need their own hardware tests. The dashboard includes experimental peak detection. This monitor does not determine food safety or baking readiness.

The firmware adapts [Fermentoscope by Michal Brennek](https://github.com/michalbrennek/fermentoscope/tree/cd506ca0c4ea4dfe4ed0d6e0e2209af3dc7c25e9). See the [firmware license](firmware/LICENSE) and the driver attribution in [vl53l4cx.py](firmware/lib/vl53l4cx.py). This version adds HTTP handling and measurement counters. The Pi bridge and Fabric configuration are separate from the upstream Pi application.