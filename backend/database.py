import os
import json
import sqlite3
from datetime import datetime, timedelta

DB_FILE = os.path.join(os.path.dirname(__file__), '..', 'data', 'forestshield.db')
DATA_DIR = os.path.join(os.path.dirname(__file__), '..', 'data')

def init_db():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_FILE, timeout=10.0)
    conn.execute("PRAGMA journal_mode=WAL;")
    cursor = conn.cursor()

    # Incidents Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS incidents (
            id TEXT PRIMARY KEY,
            camera_id TEXT,
            camera_name TEXT,
            zone_name TEXT,
            species TEXT,
            risk_level TEXT,
            confidence REAL,
            latitude REAL,
            longitude REAL,
            timestamp TEXT,
            status TEXT,
            snapshot_url TEXT,
            action_taken TEXT
        )
    ''')

    # Hardware Cameras/Nodes Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS camera_nodes (
            id TEXT PRIMARY KEY,
            name TEXT,
            zone_name TEXT,
            latitude REAL,
            longitude REAL,
            status TEXT,
            type TEXT,
            battery_pct INTEGER,
            rssi INTEGER,
            last_ping TEXT,
            pir_active INTEGER
        )
    ''')

    # Personnel Directory Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS personnel (
            id TEXT PRIMARY KEY,
            name TEXT,
            role TEXT,
            zone TEXT,
            phone TEXT,
            email TEXT,
            status TEXT
        )
    ''')

    # Alert Logs Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS alert_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            incident_id TEXT,
            channel TEXT,
            recipient TEXT,
            message TEXT,
            timestamp TEXT,
            status TEXT
        )
    ''')

    conn.commit()

    # Pre-seed initial data if empty
    cursor.execute("SELECT COUNT(*) FROM camera_nodes")
    if cursor.fetchone()[0] == 0:
        seed_data(cursor)
        conn.commit()

    conn.close()

def seed_data(cursor):
    # Initial Camera Nodes
    nodes = [
        ("CAM-01", "North Perimeter Camera", "Zone 1 - Farm Border", 11.60521, 76.53412, "ONLINE", "ESP32-CAM (Hardware Node)", 92, -62, datetime.now().isoformat(), 0),
        ("CAM-02", "River Crossing Watchtower", "Zone 2 - Village Stream", 11.61245, 76.54128, "ONLINE", "Raspberry Pi Edge", 88, -58, datetime.now().isoformat(), 0),
        ("CAM-03", "South Forest Boundary", "Zone 3 - Plantation Trail", 11.59830, 76.52980, "ONLINE", "Thermal PTZ CCTV", 100, -50, datetime.now().isoformat(), 0),
        ("CAM-04", "East Sanctuary Gate", "Zone 4 - Buffer Corridor", 11.61890, 76.55010, "ONLINE", "ESP32-CAM (Hardware Node)", 76, -71, datetime.now().isoformat(), 0)
    ]
    cursor.executemany("INSERT INTO camera_nodes VALUES (?,?,?,?,?,?,?,?,?,?,?)", nodes)

    # Initial Personnel Roster
    staff = [
        ("OFF-01", "K. Rajesh Kumar", "Range Forest Officer (RFO)", "Zone 1 & 2", "+91 98451 23401", "rajesh.rfo@forest.gov.in", "ON_DUTY"),
        ("OFF-02", "Dr. S. Meenakshi", "Wildlife Veterinarian / QRT Lead", "All Zones", "+91 98451 23402", "meenakshi.vet@forest.gov.in", "ON_DUTY"),
        ("OFF-03", "M. Suresh Naidu", "Sarpanch - Bandipur Village", "Zone 1 Settlement", "+91 94432 10982", "sarpanch.bandipur@gov.in", "ON_CALL"),
        ("OFF-04", "R. Thangavelu", "Quick Response Team (QRT) Patrol", "Zone 3 & 4", "+91 98451 23405", "qrt.alpha@forest.gov.in", "ON_DUTY")
    ]
    cursor.executemany("INSERT INTO personnel VALUES (?,?,?,?,?,?,?)", staff)

    # Historical Incidents
    now = datetime.now()
    incidents = [
        ("INC-8901", "CAM-01", "North Perimeter Camera", "Zone 1 - Farm Border", "Elephant", "CRITICAL", 0.984, 11.60521, 76.53412, (now - timedelta(hours=2, minutes=15)).strftime("%Y-%m-%d %H:%M:%S"), "RESOLVED", "/static/images/snapshot_elephant.jpg", "QRT Deployed + Acoustic Deterrent Fired"),
        ("INC-8902", "CAM-02", "River Crossing Watchtower", "Zone 2 - Village Stream", "Leopard", "HIGH", 0.942, 11.61245, 76.54128, (now - timedelta(hours=5, minutes=40)).strftime("%Y-%m-%d %H:%M:%S"), "RESOLVED", "/static/images/snapshot_leopard.jpg", "SMS Alert Sent to RFO + Spotlight Deterrent"),
        ("INC-8903", "CAM-04", "East Sanctuary Gate", "Zone 4 - Buffer Corridor", "Wild Boar", "HIGH", 0.915, 11.61890, 76.55010, (now - timedelta(hours=14, minutes=10)).strftime("%Y-%m-%d %H:%M:%S"), "RESOLVED", "/static/images/snapshot_boar.jpg", "Auto Relay Siren Activated"),
        ("INC-8904", "CAM-03", "South Forest Boundary", "Zone 3 - Plantation Trail", "Tiger", "CRITICAL", 0.968, 11.59830, 76.52980, (now - timedelta(days=1, hours=3)).strftime("%Y-%m-%d %H:%M:%S"), "RESOLVED", "/static/images/snapshot_tiger.jpg", "High Warning Broadcast Issued")
    ]
    cursor.executemany("INSERT INTO incidents VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", incidents)

def get_db():
    conn = sqlite3.connect(DB_FILE, timeout=10.0)
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.row_factory = sqlite3.Row
    return conn

def add_incident(incident_data):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO incidents VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
    ''', (
        incident_data['id'],
        incident_data['camera_id'],
        incident_data['camera_name'],
        incident_data['zone_name'],
        incident_data['species'],
        incident_data['risk_level'],
        incident_data['confidence'],
        incident_data['latitude'],
        incident_data['longitude'],
        incident_data['timestamp'],
        incident_data['status'],
        incident_data['snapshot_url'],
        incident_data['action_taken']
    ))
    conn.commit()
    conn.close()

def fetch_incidents():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM incidents ORDER BY timestamp DESC")
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def fetch_cameras():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM camera_nodes")
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def fetch_personnel():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM personnel")
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def log_alert_dispatch(incident_id, channel, recipient, message, status="DISPATCHED"):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO alert_logs (incident_id, channel, recipient, message, timestamp, status)
        VALUES (?,?,?,?,?,?)
    ''', (incident_id, channel, recipient, message, datetime.now().strftime("%Y-%m-%d %H:%M:%S"), status))
    conn.commit()
    conn.close()

def fetch_alert_logs():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM alert_logs ORDER BY id DESC LIMIT 50")
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows
