import time
import random

def dispatch_early_warning_alerts(incident_data, personnel_list):
    """
    Simulates automated multi-channel early warning dispatch:
    1. Direct SMS to Forest Range Officers and Village Sarpanch
    2. Email Alert Digest with GPS link & snapshot metadata
    3. Hardware Relay Siren Trigger
    """
    dispatched_logs = []

    google_maps_url = f"https://maps.google.com/?q={incident_data['latitude']},{incident_data['longitude']}"

    sms_body = (
        f"🚨 FORESTSHIELD CRITICAL ALERT 🚨\n"
        f"Intrusion: {incident_data['species']} detected at {incident_data['zone_name']}!\n"
        f"Threat Level: {incident_data['risk_level']}\n"
        f"GPS: {incident_data['latitude']}, {incident_data['longitude']}\n"
        f"Map: {google_maps_url}\n"
        f"Action: {incident_data['action_taken']}"
    )

    for person in personnel_list:
        # Simulate SMS Dispatch
        sms_entry = {
            "channel": "SMS Gateway (GSM SIM800L / Twilio)",
            "recipient": f"{person['name']} ({person['phone']})",
            "message": sms_body,
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
            "status": "SENT / DELIVERED"
        }
        dispatched_logs.append(sms_entry)

        # Simulate Email Dispatch
        email_entry = {
            "channel": "SMTP Email Dispatch",
            "recipient": person['email'],
            "message": f"Subject: CRITICAL HWC ALERT - {incident_data['species']} at {incident_data['zone_name']}\n\n{sms_body}",
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
            "status": "DELIVERED"
        }
        dispatched_logs.append(email_entry)

    # Hardware Acoustic Siren Broadcast Entry
    siren_entry = {
        "channel": "Hardware Siren & Relay Trigger",
        "recipient": f"Boundary Node [{incident_data['camera_id']}] Acoustic Horn",
        "message": f"Activated 110dB Acoustic Siren & Strobe Light for {incident_data['species']} Deterrent.",
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "status": "SUCCESSFULLY EXECUTED"
    }
    dispatched_logs.append(siren_entry)

    return dispatched_logs
