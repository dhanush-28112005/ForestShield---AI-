import time
import random

def parse_incoming_telemetry(data_payload):
    """
    Parses and sanitizes incoming HTTP JSON or UART NMEA telemetry sent by hardware nodes (ESP32-CAM / RPi).
    """
    node_id = data_payload.get('node_id', 'NODE-HW-UNKNOWN')
    zone = data_payload.get('zone_name', 'Forest Boundary Perimeter')
    gps_info = data_payload.get('gps', {})
    lat = gps_info.get('latitude', 11.60521)
    lng = gps_info.get('longitude', 76.53412)
    battery = data_payload.get('battery_voltage', 3.95)
    rssi = data_payload.get('rssi_dbm', -64)
    species = data_payload.get('detected_species', 'Elephant')
    confidence = data_payload.get('confidence', 0.95)

    return {
        "node_id": node_id,
        "zone_name": zone,
        "latitude": float(lat),
        "longitude": float(lng),
        "battery_voltage": float(battery),
        "battery_percentage": min(100, int(((float(battery) - 3.2) / (4.2 - 3.2)) * 100)),
        "rssi_dbm": int(rssi),
        "species": species,
        "confidence": float(confidence),
        "received_at": time.strftime("%Y-%m-%d %H:%M:%S")
    }
