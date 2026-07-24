import os
import json
import random
import time
import threading
import math
from datetime import datetime
from flask import Flask, jsonify, request, send_from_directory, Response, render_template_string
from werkzeug.utils import secure_filename


from backend.database import (
    init_db, fetch_incidents, add_incident, fetch_cameras,
    fetch_personnel, log_alert_dispatch, fetch_alert_logs
)
from backend.cv_engine import cv_engine_instance
from backend.alert_system import dispatch_early_warning_alerts
from backend.hardware_telemetry import parse_incoming_telemetry

app = Flask(__name__, static_folder='static', template_folder='static')

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), 'data', 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024 # 50MB Limit

# Simulated Training Status State
training_lock = threading.Lock()
training_state = {
    "status": "IDLE", # IDLE, TRAINING, COMPLETED, ERROR
    "dataset": "Standard Base Dataset",
    "epochs": 0,
    "current_epoch": 0,
    "batch_size": 16,
    "learning_rate": 0.01,
    "current_loss": 0.0,
    "current_map50": 0.0,
    "logs": [],
    "start_time": None
}


# Initialize DB on startup
init_db()

@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

@app.route('/static/<path:path>')
def serve_static(path):
    return send_from_directory('static', path)

@app.route('/uploads/<filename>')
def serve_upload(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/api/video/upload', methods=['POST'])
def upload_video():
    if 'video' not in request.files:
        return jsonify({"status": "error", "message": "No video file provided"}), 400
        
    file = request.files['video']
    if file.filename == '':
        return jsonify({"status": "error", "message": "No file selected"}), 400
        
    if file:
        filename = secure_filename(file.filename)
        dest_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(dest_path)
        
        # Determine threat parameters based on filename context (simulation fallback)
        detected_species = "Elephant"
        for kw in ["leopard", "panther", "cat"]:
            if kw in filename.lower(): detected_species = "Leopard"
        for kw in ["boar", "pig", "sow"]:
            if kw in filename.lower(): detected_species = "Wild Boar"
        for kw in ["tiger", "sher"]:
            if kw in filename.lower(): detected_species = "Tiger"
        for kw in ["bear", "bhalu"]:
            if kw in filename.lower(): detected_species = "Bear"
            
        return jsonify({
            "status": "success",
            "message": "Video uploaded successfully",
            "filename": filename,
            "url": f"/uploads/{filename}",
            "simulated_species": detected_species
        })

# ==========================================
# REST API ENDPOINTS
# ==========================================

@app.route('/api/cameras', methods=['GET'])
def get_cameras():
    cameras = fetch_cameras()
    return jsonify({"status": "success", "count": len(cameras), "cameras": cameras})

@app.route('/api/incidents', methods=['GET'])
def get_incidents():
    incidents = fetch_incidents()
    return jsonify({"status": "success", "count": len(incidents), "incidents": incidents})

@app.route('/api/personnel', methods=['GET'])
def get_personnel():
    staff = fetch_personnel()
    return jsonify({"status": "success", "count": len(staff), "personnel": staff})

@app.route('/api/alerts/logs', methods=['GET'])
def get_alert_logs():
    logs = fetch_alert_logs()
    return jsonify({"status": "success", "logs": logs})

@app.route('/api/alerts/trigger', methods=['POST'])
def trigger_alert():
    """
    Triggers an instant AI boundary intrusion alert from dashboard or camera detector.
    """
    data = request.json or {}
    camera_id = data.get('camera_id', 'CAM-01')
    species = data.get('species', None)

    # 1. Run CV Engine Evaluation
    eval_res = cv_engine_instance.evaluate_frame_telemetry(camera_id, forced_species=species)

    # 2. Get Camera Details
    cameras = fetch_cameras()
    cam_info = next((c for c in cameras if c['id'] == camera_id), cameras[0])

    inc_id = f"INC-{int(time.time()*1000)%1000000}-{random.randint(100, 999)}"
    snapshot_file = f"/static/images/snapshot_{eval_res['species'].lower().replace(' ', '_')}.jpg"

    incident_record = {
        "id": inc_id,
        "camera_id": camera_id,
        "camera_name": cam_info['name'],
        "zone_name": cam_info['zone_name'],
        "species": eval_res['species'],
        "risk_level": eval_res['risk_level'],
        "confidence": eval_res['confidence'],
        "latitude": cam_info['latitude'] + (random.uniform(-0.0003, 0.0003)),
        "longitude": cam_info['longitude'] + (random.uniform(-0.0003, 0.0003)),
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": "ACTIVE_ALERT",
        "snapshot_url": snapshot_file,
        "action_taken": eval_res['recommended_protocol']
    }

    # Save to Database
    add_incident(incident_record)

    # 3. Dispatch Multi-Channel Notifications
    staff = fetch_personnel()
    dispatches = dispatch_early_warning_alerts(incident_record, staff)
    for log in dispatches:
        log_alert_dispatch(inc_id, log['channel'], log['recipient'], log['message'], log['status'])

    return jsonify({
        "status": "success",
        "alert_triggered": True,
        "incident": incident_record,
        "cv_evaluation": eval_res,
        "dispatch_count": len(dispatches),
        "dispatches": dispatches
    })

@app.route('/api/node/telemetry', methods=['POST'])
def receive_node_telemetry():
    """
    API endpoint for hardware edge nodes (ESP32-CAM / Raspberry Pi) to post telemetry.
    """
    raw_data = request.json or {}
    parsed = parse_incoming_telemetry(raw_data)

    inc_id = f"INC-HW-{random.randint(1000, 9999)}"
    snapshot_file = f"/static/images/snapshot_{parsed['species'].lower().replace(' ', '_')}.jpg"

    incident_record = {
        "id": inc_id,
        "camera_id": parsed['node_id'],
        "camera_name": f"Hardware Edge Node ({parsed['node_id']})",
        "zone_name": parsed['zone_name'],
        "species": parsed['species'],
        "risk_level": "CRITICAL" if parsed['species'] in ["Elephant", "Tiger"] else "HIGH",
        "confidence": parsed['confidence'],
        "latitude": parsed['latitude'],
        "longitude": parsed['longitude'],
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": "ACTIVE_HARDWARE_ALERT",
        "snapshot_url": snapshot_file,
        "action_taken": "PIR Hardware Pin Triggered + Siren Relay Fired"
    }

    add_incident(incident_record)
    staff = fetch_personnel()
    dispatches = dispatch_early_warning_alerts(incident_record, staff)

    return jsonify({
        "status": "success",
        "message": f"Hardware Telemetry Processed from {parsed['node_id']}",
        "incident": incident_record,
        "node_status": {
            "battery_voltage": parsed['battery_voltage'],
            "battery_pct": parsed['battery_percentage'],
            "rssi_dbm": parsed['rssi_dbm']
        }
    }), 201

@app.route('/api/node/simulate_pir', methods=['POST'])
def simulate_pir_trip():
    """
    Simulates hardware PIR sensor pin interrupt from web control testbench.
    """
    data = request.json or {}
    node_id = data.get('node_id', 'NODE-HW-01')
    species = data.get('species', 'Elephant')

    # Trigger alert logic
    return trigger_alert()

@app.route('/api/node/trigger_alarm', methods=['POST'])
def trigger_remote_node_alarm():
    data = request.json or {}
    node_id = data.get('node_id', 'CAM-01')
    duration = data.get('duration_sec', 3)

    return jsonify({
        "status": "success",
        "message": f"Remote Relay Command Sent: 110dB Siren Activated on {node_id} for {duration} seconds.",
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    })

@app.route('/api/stats', methods=['GET'])
def get_analytics_stats():
    incidents = fetch_incidents()
    total = len(incidents)

    critical_count = sum(1 for i in incidents if i['risk_level'] == 'CRITICAL')
    high_count = sum(1 for i in incidents if i['risk_level'] == 'HIGH')

    species_distribution = {}
    for i in incidents:
        sp = i['species']
        species_distribution[sp] = species_distribution.get(sp, 0) + 1

    hourly_distribution = [random.randint(1, 8) for _ in range(24)]

    return jsonify({
        "status": "success",
        "summary": {
            "total_incidents": total,
            "critical_breaches": critical_count,
            "high_threats": high_count,
            "avg_response_time_sec": 42.5,
            "system_uptime_pct": 99.8,
            "active_hardware_nodes": 4
        },
        "species_breakdown": species_distribution,
        "hourly_distribution": hourly_distribution
    })

@app.route('/api/export_report', methods=['GET'])
def export_incident_report():
    incidents = fetch_incidents()

    report_lines = [
        "================================================================================",
        "          FORESTSHIELD AI - OFFICIAL HUMAN-WILDLIFE CONFLICT (HWC) REPORT",
        "================================================================================",
        f"Generated On: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        f"Total Recorded Intrusion Incidents: {len(incidents)}",
        "--------------------------------------------------------------------------------\n",
        "INCIDENT LOG SUMMARY:\n"
    ]

    for inc in incidents:
        line = f"[{inc['timestamp']}] ID: {inc['id']} | Species: {inc['species']} | Risk: {inc['risk_level']} | Zone: {inc['zone_name']} | GPS: {inc['latitude']}, {inc['longitude']} | Status: {inc['status']}"
        report_lines.append(line)
        report_lines.append(f"  -> Action Executed: {inc['action_taken']}\n")

    report_content = "\n".join(report_lines)

    return Response(
        report_content,
        mimetype="text/plain",
        headers={"Content-disposition": "attachment; filename=ForestShield_HWC_Incident_Report.txt"}
    )

def run_simulated_training(dataset, epochs, batch_size, learning_rate):
    global training_state
    
    with training_lock:
        training_state.update({
            "status": "TRAINING",
            "dataset": dataset,
            "epochs": epochs,
            "current_epoch": 0,
            "batch_size": batch_size,
            "learning_rate": learning_rate,
            "current_loss": 2.50,
            "current_map50": cv_engine_instance.accuracy_map50,
            "logs": [f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Starting training pipeline for {dataset}..."],
            "start_time": time.time()
        })
    
    dataset_multipliers = {
        "Standard Base Dataset": {"images": 2450, "target_map": 0.924, "min_c": 0.912, "max_c": 0.989},
        "Nagarhole Forest Expansion (+3,200 images)": {"images": 5650, "target_map": 0.968, "min_c": 0.951, "max_c": 0.994},
        "Bandipur Corridor Thermal Pack (+1,800 images)": {"images": 4250, "target_map": 0.952, "min_c": 0.940, "max_c": 0.990},
        "Full Buffer Zone Integrated Pack (+5,000 images)": {"images": 7450, "target_map": 0.985, "min_c": 0.972, "max_c": 0.999}
    }
    
    config = dataset_multipliers.get(dataset, dataset_multipliers["Standard Base Dataset"])
    total_images = config["images"]
    target_map = config["target_map"]
    min_c = config["min_c"]
    max_c = config["max_c"]
    
    # Pre-training logs
    time.sleep(1.0)
    training_state["logs"].append(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Loaded dataset successfully. Total images: {total_images}")
    training_state["logs"].append(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Initialization: YOLOv8 backbone loaded from cache.")
    training_state["logs"].append(f"[{datetime.now().strftime('%H:%M:%S')}] [INFO] Learning rate scheduler: CosineAnnealingLR initialized.")
    time.sleep(1.0)
    
    base_map = cv_engine_instance.accuracy_map50
    
    for epoch in range(1, epochs + 1):
        progress_ratio = epoch / epochs
        
        # Simulated loss decay
        loss = 2.4 * math.exp(-3.0 * progress_ratio) + random.uniform(0.02, 0.08)
        loss = max(0.08, round(loss, 4))
        
        # Simulated mAP increase
        map_val = base_map + (target_map - base_map) * (1 - math.exp(-3.5 * progress_ratio)) + random.uniform(-0.003, 0.003)
        map_val = min(target_map, round(map_val, 4))
        
        with training_lock:
            training_state["current_epoch"] = epoch
            training_state["current_loss"] = loss
            training_state["current_map50"] = map_val
            
            precision = round(map_val * 0.985, 4)
            recall = round(map_val * 0.965, 4)
            log_line = f"Epoch {epoch}/{epochs}: loss={loss:.4f}, val_loss={loss*1.12:.4f}, mAP50={map_val:.4f}, precision={precision:.4f}, recall={recall:.4f}"
            training_state["logs"].append(f"[{datetime.now().strftime('%H:%M:%S')}] {log_line}")
        
        # Slept durations to keep simulated training speed quick (total ~15 seconds)
        sleep_dur = 12.0 / epochs
        time.sleep(max(0.1, sleep_dur))
        
    # Complete training and update the active model
    retrained_version = "YOLOv8x-Wildlife-HWC-v5-Retrained"
    cv_engine_instance.upgrade_model(retrained_version, total_images, target_map, min_c, max_c)
    
    with training_lock:
        training_state["status"] = "COMPLETED"
        training_state["logs"].append(f"[{datetime.now().strftime('%H:%M:%S')}] [SUCCESS] Model training completed successfully!")
        training_state["logs"].append(f"[{datetime.now().strftime('%H:%M:%S')}] [SUCCESS] Active model upgraded to {retrained_version}")
        training_state["logs"].append(f"[{datetime.now().strftime('%H:%M:%S')}] [SUCCESS] New validation mAP@0.5 accuracy: {target_map * 100:.1f}%")

@app.route('/api/model/status', methods=['GET'])
def get_model_status():
    return jsonify({
        "status": "success",
        "model_version": cv_engine_instance.model_version,
        "trained_images": cv_engine_instance.trained_images,
        "accuracy_map50": cv_engine_instance.accuracy_map50,
        "min_confidence": cv_engine_instance.min_confidence,
        "max_confidence": cv_engine_instance.max_confidence,
        "training_state": training_state["status"]
    })

@app.route('/api/model/train', methods=['POST'])
def start_model_train():
    global training_state
    
    with training_lock:
        if training_state["status"] == "TRAINING":
            return jsonify({"status": "error", "message": "Training is already in progress"}), 400
            
    data = request.json or {}
    dataset = data.get('dataset', 'Standard Base Dataset')
    epochs = int(data.get('epochs', 30))
    batch_size = int(data.get('batch_size', 16))
    learning_rate = float(data.get('learning_rate', 0.01))
    
    threading.Thread(
        target=run_simulated_training,
        args=(dataset, epochs, batch_size, learning_rate),
        daemon=True
    ).start()
    
    return jsonify({
        "status": "success",
        "message": "Training pipeline initiated",
        "model_version": cv_engine_instance.model_version
    })

@app.route('/api/model/train/status', methods=['GET'])
def get_train_status():
    with training_lock:
        return jsonify({
            "status": "success",
            "training_state": training_state["status"],
            "dataset": training_state["dataset"],
            "epochs": training_state["epochs"],
            "current_epoch": training_state["current_epoch"],
            "batch_size": training_state["batch_size"],
            "learning_rate": training_state["learning_rate"],
            "current_loss": training_state["current_loss"],
            "current_map50": training_state["current_map50"],
            "logs": training_state["logs"]
        })

if __name__ == '__main__':
    print("[ForestShield AI] Starting Command Center Server on http://localhost:5005")
    app.run(host='0.0.0.0', port=5005, debug=False)


