# ForestShield AI - Hardware Documentation & Schematics

## 1. System Overview
ForestShield AI hardware deployed at forest-village boundaries consists of autonomous **Smart Wildlife Surveillance Nodes**. Each node is designed to operate continuously in remote environments, leveraging solar power, PIR motion sensing, GPS location tracking, cellular (GSM/4G) communication, high-decibel acoustic deterrents (sirens), and camera capture capabilities.

---

## 2. Bill of Materials (BOM) & Component Specifications

| Item | Component Name | Description / Specification | Qty | Approx. Cost (INR) |
|---|---|---|---|---|
| 1 | **ESP32-CAM Board** | AI-Thinker ESP32-CAM with OV2640 2MP Camera Module & MicroSD Slot | 1 | ₹650 |
| 2 | **NEO-6M GPS Module** | GPS Receiver with Ceramic Antenna, UART Interface | 1 | ₹350 |
| 3 | **SIM800L GSM/GPRS Module** | Quad-band GSM module with micro SIM slot for SMS & GPRS HTTP | 1 | ₹400 |
| 4 | **PIR Motion Sensor** | HC-SR501 Pyroelectric Infrared Sensor (Adjustable sensitivity/delay) | 1 | ₹90 |
| 5 | **5V Active Buzzer / Relay Module** | 5V 1-Channel Relay to drive 110dB High-Decibel Siren / Strobe Light | 1 | ₹80 |
| 6 | **TP4056 Battery Charging Module** | 1S 3.7V Li-Po Charger with protection circuits | 1 | ₹45 |
| 7 | **18650 Li-Ion Battery** | 3.7V 2600mAh Rechargeable Cell | 2 | ₹360 |
| 8 | **Solar Panel** | 5V 2W Monocrystalline Solar Panel for field power | 1 | ₹250 |
| 9 | **LM2596 DC-DC Buck Converter** | Voltage regulator for stable 5V / 3.3V power rails | 1 | ₹95 |
| 10 | **Weatherproof Enclosure** | IP66 Rated Outdoor Junction Box with clear camera acrylic window | 1 | ₹300 |
| **Total** | | **Complete Hardware Edge Node Cost** | | **~ ₹2,620** |

---

## 3. GPIO Pin Connections & Wiring Mapping

### ESP32-CAM Pinout Table

| ESP32-CAM Pin | Connected Peripheral | Peripheral Pin | Function / Notes |
|---|---|---|---|
| **5V** | Buck Converter / TP4056 | VOUT+ (5V) | Main Power Supply |
| **GND** | Power Ground | GND | Common Ground Rail |
| **GPIO 13** | PIR Sensor (HC-SR501) | OUT | Motion Detection Interrupt Signal |
| **GPIO 12** | 5V Relay Module | IN | Siren & Strobe Deterrent Trigger (Active HIGH) |
| **GPIO 14** | SIM800L GSM Module | TXD | SoftwareSerial RX to receive GSM responses |
| **GPIO 15** | SIM800L GSM Module | RXD | SoftwareSerial TX to send GSM AT commands |
| **GPIO 3 (U0RX)**| NEO-6M GPS Module | TX | Hardware RX (UART0) for NMEA GPS parsing |
| **GPIO 1 (U0TX)**| NEO-6M GPS Module | RX | Hardware TX (UART0) for NMEA GPS configuration |
| **GPIO 4** | Onboard Flash LED | - | Night Vision Fill Light / Strobe Flash |

> [!WARNING]
> - SIM800L GSM module requires high peak currents (up to 2A during transmission). Use a 1000µF electrolytic capacitor across VCC (3.8V-4.2V) and GND of SIM800L.
> - Disconnect GPIO 1 / GPIO 3 during code flashing if using UART programming tool.

---

## 4. Circuit Diagram Schematic Description

```
       +-------------------------------------------------------------+
       |                        SOLAR PANEL 5V 2W                    |
       +------------------------------+------------------------------+
                                      |
                                      v
                        +----------------------------+
                        | TP4056 CHARGING & BATTERY  |
                        |   2x 18650 Li-Ion (3.7V)   |
                        +--------------+-------------+
                                       |
                                       v
                        +----------------------------+
                        | LM2596 BUCK CONVERTER (5V) |
                        +--------------+-------------+
                                       |
                   +-------------------+-------------------+
                   | (5V Rail)                             | (GND Rail)
                   v                                       v
        +----------------------+                +----------------------+
        |      ESP32-CAM       |                |     COMMON GND       |
        |                      |                +----------------------+
        |  GPIO 13 <-----------+--- PIR Motion Sensor (HC-SR501 OUT)
        |  GPIO 12 ----------->+--- 5V Relay Module (IN) ----> 110dB Audio Siren
        |  GPIO 14 (RX) <------+--- SIM800L GSM (TXD)
        |  GPIO 15 (TX) ------>+--- SIM800L GSM (RXD)
        |  GPIO 3  (RX) <------+--- NEO-6M GPS (TX)
        |  GPIO 4  ----------->+--- Onboard Strobe Flash LED
        +----------------------+
```

---

## 5. Sequence of Operation (Edge Node Workflow)

1. **Low Power Standby Mode**: The node remains in low-power sleep mode with the PIR Motion Sensor actively scanning the 120° coverage sector up to 10 meters.
2. **Motion Trigger**: When a wild animal approaches the boundary, the PIR sensor pulls `GPIO 13` HIGH, waking the ESP32-CAM.
3. **GPS Acquisition**: The NEO-6M module parses the exact NMEA sentence (`$GPRMC`) to lock Latitude and Longitude coordinates.
4. **Image Capture**: The OV2640 camera captures a high-resolution 1600x1200 JPEG snapshot frame.
5. **Deterrent Trigger**: `GPIO 12` activates the relay, triggering an acoustic siren and high-intensity strobe light to deter the animal back into the forest.
6. **Central Server Telemetry & Cellular Dispatch**:
   - SIM800L executes HTTP POST to ForestShield AI Server with image payload, node ID, battery voltage, and GPS Lat/Lng.
   - SIM800L sends immediate direct SMS to the nearest Forest Guard Range Officer:
     `"FORESTSHIELD ALERT: Wild Animal Breach at Zone 1 (Farm Perimeter). GPS: 11.6052, 76.5341. Time: 09:48:12"`
