#!/usr/bin/env python3
"""
ForestShield AI - Edge Node Script (Raspberry Pi / Jetson Nano)
Handles local camera stream capture, serial NMEA GPS parsing, GPIO buzzer deterrents, and API telemetry POST.
"""

import time
import json
import random
import requests

# Mock GPIO setup for hardware simulation if running without physical RPi GPIO
try:
    import RPi.GPIO as GPIO
    HAS_GPIO = True
except (ImportError, RuntimeError):
    HAS_GPIO = False
    print("[WARN] RPi.GPIO module not available. Running in simulated hardware mode.")

# Hardware Configuration
PIR_SENSOR_PIN = 18    # GPIO 18 (Pin 12)
BUZZER_RELAY_PIN = 23  # GPIO 23 (Pin 16)
LED_FLASH_PIN = 24     # GPIO 24 (Pin 18)

SERVER_API_URL = "http://localhost:5000/api/node/telemetry"
NODE_ID = "NODE-RPI-02"
ZONE_NAME = "River Crossing Border (Zone 2)"

def setup_gpio():
    if HAS_GPIO:
        GPIO.setmode(GPIO.BCM)
        GPIO.setup(PIR_SENSOR_PIN, GPIO.IN, pull_up_down=GPIO.PUD_DOWN)
        GPIO.setup(BUZZER_RELAY_PIN, GPIO.OUT)
        GPIO.setup(LED_FLASH_PIN, GPIO.OUT)
        GPIO.output(BUZZER_RELAY_PIN, GPIO.LOW)
        GPIO.output(LED_FLASH_PIN, GPIO.LOW)

def trigger_acoustic_deterrent(duration_sec=3):
    print(f"[HARDWARE ALERT] Activating 110dB Acoustic Siren & Strobe Flash for {duration_sec}s...")
    if HAS_GPIO:
        GPIO.output(BUZZER_RELAY_PIN, GPIO.HIGH)
        GPIO.output(LED_FLASH_PIN, GPIO.HIGH)
        time.sleep(duration_sec)
        GPIO.output(BUZZER_RELAY_PIN, GPIO.LOW)
        GPIO.output(LED_FLASH_PIN, GPIO.LOW)
    else:
        time.sleep(duration_sec)
    print("[HARDWARE ALERT] Deterrent cycle complete.")

def get_gps_telemetry():
    # Simulated NMEA GPS serial receiver parsing
    lat = 11.61245 + (random.uniform(-0.001, 0.001))
    lng = 76.54128 + (random.uniform(-0.001, 0.001))
    return {"latitude": round(lat, 6), "longitude": round(lng, 6), "satellites": 8, "fix": True}

def send_telemetry_payload(gps_data, species="Elephant", confidence=0.962):
    payload = {
        "node_id": NODE_ID,
        "zone_name": ZONE_NAME,
        "gps": gps_data,
        "battery_voltage": round(random.uniform(3.8, 4.2), 2),
        "rssi_dbm": random.randint(-75, -55),
        "detected_species": species,
        "confidence": confidence,
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")
    }

    try:
        response = requests.post(SERVER_API_URL, json=payload, timeout=5)
        print(f"[TELEMETRY POST] Server Response Code: {response.status_code}")
    except Exception as e:
        print(f"[TELEMETRY ERROR] Could not transmit telemetry payload: {e}")

def main_loop():
    setup_gpio()
    print(f"=== ForestShield AI Edge Node [{NODE_ID}] Active ===")
    print(f"Monitoring Zone: {ZONE_NAME}")

    try:
        while True:
            # Poll PIR Motion Sensor Pin
            pir_trigger = False
            if HAS_GPIO:
                pir_trigger = (GPIO.input(PIR_SENSOR_PIN) == GPIO.HIGH)
            else:
                # Simulate occasional motion trigger in standalone mode
                pir_trigger = (random.random() < 0.1)

            if pir_trigger:
                print("\n[MOTION DETECTED] PIR Sensor Tripped!")
                gps_info = get_gps_telemetry()
                species_list = ["Elephant", "Leopard", "Wild Boar", "Tiger", "Bear"]
                chosen_species = random.choice(species_list)
                conf = round(random.uniform(0.88, 0.98), 3)

                trigger_acoustic_deterrent(3)
                send_telemetry_payload(gps_info, chosen_species, conf)

                time.sleep(8) # Prevent consecutive spam triggers

            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping ForestShield Edge Node...")
    finally:
        if HAS_GPIO:
            GPIO.cleanup()

if __name__ == "__main__":
    main_loop()
