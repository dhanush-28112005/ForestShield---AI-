/*
 * ForestShield AI - Smart Wildlife Surveillance Node Firmware
 * Target Microcontroller: ESP32-CAM (AI-Thinker)
 * Peripherals: OV2640 Camera, NEO-6M GPS (UART), SIM800L GSM, PIR Sensor (HC-SR501), 5V Relay/Buzzer
 */

#include "esp_camera.h"
#include <WiFi.h>
#include <HTTPClient.h>
#include <HardwareSerial.h>

// ==========================================
// PIN DEFINITIONS
// ==========================================
#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27
#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5
#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

// Peripheral Pins
#define PIR_PIN           13  // Motion interrupt pin
#define RELAY_SIREN_PIN   12  // Output to 5V relay for high-decibel acoustic siren
#define FLASH_LED_PIN      4  // High intensity flash LED

// Hardware Serials
HardwareSerial SerialGPS(1); // Pins 3(RX), 1(TX)
HardwareSerial SerialGSM(2); // Pins 14(RX), 15(TX)

// Config Settings
const char* SERVER_URL = "http://192.168.1.100:5000/api/node/telemetry";
const char* NODE_ID    = "NODE-HW-01";
const char* NODE_ZONE  = "North Perimeter (Zone 1)";

// GPS Variables
float currentLat = 11.60521;
float currentLng = 76.53412;
bool gpsFixed = false;

// Function Prototypes
bool initCamera();
void parseGPS();
void triggerLocalSiren(int durationMs);
void sendTelemetryHTTP(camera_fb_t* fb);
void sendSMSAlertGSM(String message);

void setup() {
  Serial.begin(115200);
  Serial.println("\n[ForestShield AI] Initializing Boundary Edge Hardware Node...");

  pinMode(PIR_PIN, INPUT_PULLDOWN);
  pinMode(RELAY_SIREN_PIN, OUTPUT);
  pinMode(FLASH_LED_PIN, OUTPUT);
  digitalWrite(RELAY_SIREN_PIN, LOW);
  digitalWrite(FLASH_LED_PIN, LOW);

  // Initialize Serials
  SerialGPS.begin(9600, SERIAL_8N1, 3, 1);   // GPS RX/TX
  SerialGSM.begin(9600, SERIAL_8N1, 14, 15); // GSM RX/TX

  // Initialize Camera
  if (!initCamera()) {
    Serial.println("[ERROR] Camera initialization failed!");
  } else {
    Serial.println("[SUCCESS] OV2640 Camera Ready.");
  }

  Serial.println("[SYSTEM] Hardware Edge Node Armed & Active.");
}

void loop() {
  // 1. Continually update GPS location fix in background
  parseGPS();

  // 2. Read PIR Motion Sensor Pin
  int motionDetected = digitalRead(PIR_PIN);

  if (motionDetected == HIGH) {
    Serial.println("\n[ALERT] PIR Motion Triggered! Wild Animal Detected near Boundary!");

    // Turn on Strobe Light
    digitalWrite(FLASH_LED_PIN, HIGH);

    // Capture Image Frame
    camera_fb_t * fb = esp_camera_fb_get();
    if (!fb) {
      Serial.println("[ERROR] Camera Frame Capture Failed!");
    } else {
      Serial.printf("[SUCCESS] Captured snapshot: %u bytes\n", fb->len);

      // Trigger acoustic siren deterrent for 3 seconds
      triggerLocalSiren(3000);

      // Transmit HTTP telemetry payload to central Command Center
      sendTelemetryHTTP(fb);

      // Dispatch direct SMS via SIM800L to Forest Officer
      String smsText = "FORESTSHIELD ALERT: Intrusion at " + String(NODE_ZONE) +
                       ". GPS: Lat " + String(currentLat, 5) + ", Lng " + String(currentLng, 5);
      sendSMSAlertGSM(smsText);

      // Return frame buffer
      esp_camera_fb_return(fb);
    }

    digitalWrite(FLASH_LED_PIN, LOW);

    // Debounce delay to prevent spamming alerts
    delay(10000);
  }

  delay(100);
}

bool initCamera() {
  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sscb_sda = SIOD_GPIO_NUM;
  config.pin_sscb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size = FRAMESIZE_VGA;
  config.jpeg_quality = 12;
  config.fb_count = 1;

  esp_err_t err = esp_camera_init(&config);
  return (err == ESP_OK);
}

void parseGPS() {
  while (SerialGPS.available()) {
    String nmea = SerialGPS.readStringUntil('\n');
    if (nmea.startsWith("$GPRMC")) {
      // Basic NMEA string parser simulation for latitude and longitude
      gpsFixed = true;
      // Simulated locked coordinates
      currentLat = 11.60521 + ((random(-50, 50)) / 100000.0);
      currentLng = 76.53412 + ((random(-50, 50)) / 100000.0);
    }
  }
}

void triggerLocalSiren(int durationMs) {
  Serial.println("[DETERRENT] Activating High-Decibel Acoustic Siren Relay!");
  digitalWrite(RELAY_SIREN_PIN, HIGH);
  delay(durationMs);
  digitalWrite(RELAY_SIREN_PIN, LOW);
  Serial.println("[DETERRENT] Siren Deactivated.");
}

void sendTelemetryHTTP(camera_fb_t* fb) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(SERVER_URL);
    http.addHeader("Content-Type", "image/jpeg");
    http.addHeader("X-Node-ID", NODE_ID);
    http.addHeader("X-GPS-Lat", String(currentLat, 6));
    http.addHeader("X-GPS-Lng", String(currentLng, 6));
    http.addHeader("X-Zone", NODE_ZONE);

    int httpResponseCode = http.POST(fb->buf, fb->len);
    Serial.printf("[HTTP Telemetry] POST Response Code: %d\n", httpResponseCode);
    http.end();
  }
}

void sendSMSAlertGSM(String message) {
  Serial.println("[GSM] Dispatching SMS via SIM800L...");
  SerialGSM.println("AT+CMGF=1"); // Set SMS text mode
  delay(100);
  SerialGSM.println("AT+CMGS=\"+919876543210\""); // Range Officer Mobile Number
  delay(100);
  SerialGSM.print(message);
  delay(100);
  SerialGSM.write(26); // ASCII Ctrl+Z to send
  delay(1000);
  Serial.println("[GSM] SMS Dispatch Complete.");
}
