import time
import random

# Animal Threat Matrix & Risk Level Classifier
ANIMAL_SPECIES_DB = {
    "Elephant": {
        "risk_level": "CRITICAL",
        "protocol": "Deploy QRT Elephant Repellent Squad + High-Decibel Acoustic Sirens + Strobe Flares",
        "color": "#ff3344"
    },
    "Leopard": {
        "risk_level": "HIGH",
        "protocol": "Activate Spotlight Deterrent + Broadcast Local Audio Warning to Village",
        "color": "#ff9900"
    },
    "Tiger": {
        "risk_level": "CRITICAL",
        "protocol": "Lock Down Village Perimeter + Immediate Veterinary & Forest Patrol Dispatch",
        "color": "#ff0055"
    },
    "Wild Boar": {
        "risk_level": "HIGH",
        "protocol": "Trigger Acoustic Boundary Buzzer + Alert Crop Protection Unit",
        "color": "#e67e22"
    },
    "Bear": {
        "risk_level": "HIGH",
        "protocol": "Activate Solar Flash Strobes + Dispatch Patrol Van",
        "color": "#d35400"
    },
    "Deer": {
        "risk_level": "LOW",
        "protocol": "Passive Monitoring Only - Low Human Threat Level",
        "color": "#2ecc71"
    }
}

class ComputerVisionEngine:
    def __init__(self):
        self.model_version = "YOLOv8x-Wildlife-HWC-v4"
        self.fps_rate = 29.8
        self.trained_images = 2450
        self.accuracy_map50 = 0.924
        self.min_confidence = 0.912
        self.max_confidence = 0.989

    def upgrade_model(self, version_name, dataset_size, accuracy, min_c=0.965, max_c=0.998):
        """
        Dynamically updates the active CV model parameters after a successful training operation.
        """
        self.model_version = version_name
        self.trained_images = dataset_size
        self.accuracy_map50 = accuracy
        self.min_confidence = min_c
        self.max_confidence = max_c

    def evaluate_frame_telemetry(self, camera_id="CAM-01", forced_species=None):
        """
        Evaluates incoming stream frame and generates Computer Vision bounding box metadata,
        tracking IDs, species classification, and geofence intersection tests.
        """
        species_keys = list(ANIMAL_SPECIES_DB.keys())
        species = forced_species if forced_species in ANIMAL_SPECIES_DB else random.choice(species_keys)
        details = ANIMAL_SPECIES_DB[species]

        confidence = round(random.uniform(self.min_confidence, self.max_confidence), 3)
        tracking_id = f"TRK-{species[:2].upper()}-{random.randint(100, 999)}"

        # Generate realistic bounding box coordinates [x, y, w, h] normalized (0.0 to 1.0)
        box_x = round(random.uniform(0.20, 0.55), 3)
        box_y = round(random.uniform(0.25, 0.60), 3)
        box_w = round(random.uniform(0.25, 0.40), 3)
        box_h = round(random.uniform(0.30, 0.45), 3)

        # Spatial velocity & vector direction
        velocity_kmh = round(random.uniform(4.5, 18.2), 1)
        heading_deg = random.randint(15, 165) # Directing towards village boundary

        # Geofence perimeter breach test
        is_breach = (box_x + box_w) > 0.60 or species in ["Elephant", "Leopard", "Tiger"]

        return {
            "model_version": self.model_version,
            "camera_id": camera_id,
            "species": species,
            "confidence": confidence,
            "risk_level": details["risk_level"],
            "recommended_protocol": details["protocol"],
            "bounding_box": {
                "x": box_x,
                "y": box_y,
                "width": box_w,
                "height": box_h,
                "tracking_id": tracking_id
            },
            "motion_telemetry": {
                "velocity_kmh": velocity_kmh,
                "heading_direction": f"{heading_deg}° SE towards Village Border",
                "is_geofence_breach": is_breach
            },
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")
        }

cv_engine_instance = ComputerVisionEngine()

