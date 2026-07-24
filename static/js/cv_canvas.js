/*
 * ForestShield AI - HTML5 Canvas Computer Vision Renderer
 * Simulates real-time multi-camera CCTV streams, AI object detection bounding boxes,
 * tracking IDs, species labels, speed telemetry, and geofence breach triggers.
 */

class CCTVCanvasRenderer {
  constructor(canvasId, cameraConfig) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.config = cameraConfig;

    // Load background image snapshot
    this.bgImage = new Image();
    this.bgImage.src = cameraConfig.imageSrc;

    // Animal tracking simulation state
    const minConf = window.activeModel ? window.activeModel.minConfidence : 0.912;
    const maxConf = window.activeModel ? window.activeModel.maxConfidence : 0.989;
    this.animal = {
      species: cameraConfig.initialSpecies || "Elephant",
      x: 60,
      y: 120,
      vx: 1.2,
      vy: 0.4,
      width: 140,
      height: 110,
      confidence: Number((minConf + Math.random() * (maxConf - minConf)).toFixed(3)),
      trackId: "TRK-" + cameraConfig.id + "-04",
      riskLevel: cameraConfig.riskLevel || "CRITICAL"
    };

    this.isBreaching = false;
    this.onBreachCallback = null;
    this.isRunning = true;

    this.init();
  }

  init() {
    this.canvas.width = 640;
    this.canvas.height = 360;
    this.animate();
  }

  setSpecies(species, riskLevel = "CRITICAL") {
    this.animal.species = species;
    this.animal.riskLevel = riskLevel;
    const minConf = window.activeModel ? window.activeModel.minConfidence : 0.912;
    const maxConf = window.activeModel ? window.activeModel.maxConfidence : 0.989;
    this.animal.confidence = (minConf + Math.random() * (maxConf - minConf)).toFixed(3);
    this.animal.x = 40;
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const w = this.canvas.width;
    const h = this.canvas.height;

    if (!this.isRunning) {
      // Keep drawing background image but with a pause overlay
      if (this.bgImage.complete && this.bgImage.naturalWidth !== 0) {
        this.ctx.drawImage(this.bgImage, 0, 0, w, h);
      }
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      this.ctx.fillRect(0, 0, w, h);
      this.ctx.fillStyle = '#ff2a5f';
      this.ctx.font = 'bold 16px Outfit';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('⏸ SURVEILLANCE FEED PAUSED', w / 2, h / 2);
      return;
    }

    // Reset textAlign for normal HUD rendering
    this.ctx.textAlign = 'left';

    // 1. Draw Background Stream Frame
    if (this.bgImage.complete && this.bgImage.naturalWidth !== 0) {
      this.ctx.drawImage(this.bgImage, 0, 0, w, h);
    } else {
      // Dark night vision fallback gradient
      const grad = this.ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0a140d');
      grad.addColorStop(1, '#030805');
      this.ctx.fillStyle = grad;
      this.ctx.fillRect(0, 0, w, h);
    }

    // 2. Draw Digital Infrared Scanlines
    this.ctx.fillStyle = 'rgba(16, 185, 129, 0.04)';
    for (let i = 0; i < h; i += 4) {
      this.ctx.fillRect(0, i, w, 1);
    }

    // 3. Draw Virtual Red Perimeter Geofence Line
    const geofenceX = w * 0.72;
    this.ctx.strokeStyle = '#ef4444';
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([8, 6]);
    this.ctx.beginPath();
    this.ctx.moveTo(geofenceX, 0);
    this.ctx.lineTo(geofenceX, h);
    this.ctx.stroke();
    this.ctx.setLineDash([]);

    // Geofence Label
    this.ctx.fillStyle = '#ef4444';
    this.ctx.font = '600 11px Outfit';
    this.ctx.fillText('VILLAGE BOUNDARY GEOFENCE [RED LINE]', geofenceX - 220, 24);

    // 4. Update Animal Motion Trajectory
    this.animal.x += this.animal.vx;
    this.animal.y += this.animal.vy;

    // Bounce bounds
    if (this.animal.x > w - 160 || this.animal.x < 30) this.animal.vx *= -1;
    if (this.animal.y > h - 140 || this.animal.y < 80) this.animal.vy *= -1;

    // Check Geofence Intersection with 5-second Cooldown
    const animalRight = this.animal.x + this.animal.width;
    const now = Date.now();
    if (animalRight >= geofenceX) {
      this.isBreaching = true;
      if (!this.lastBreachTime || (now - this.lastBreachTime) > 5000) {
        this.lastBreachTime = now;
        if (this.onBreachCallback) {
          this.onBreachCallback(this.config, this.animal);
        }
      }
    } else {
      this.isBreaching = false;
    }

    // 5. Render YOLO AI Bounding Box & Metadata
    const boxColor = this.isBreaching ? '#ef4444' : '#10b981';

    this.ctx.strokeStyle = boxColor;
    this.ctx.lineWidth = 2.5;
    this.ctx.strokeRect(this.animal.x, this.animal.y, this.animal.width, this.animal.height);

    // Bounding box corner ticks
    const tickLen = 10;
    this.ctx.lineWidth = 4;
    // Top-Left
    this.ctx.beginPath();
    this.ctx.moveTo(this.animal.x, this.animal.y + tickLen);
    this.ctx.lineTo(this.animal.x, this.animal.y);
    this.ctx.lineTo(this.animal.x + tickLen, this.animal.y);
    this.ctx.stroke();

    // Bounding Box Label Tag
    this.ctx.fillStyle = boxColor;
    this.ctx.fillRect(this.animal.x, this.animal.y - 24, this.animal.width, 24);

    this.ctx.fillStyle = '#ffffff';
    this.ctx.font = 'bold 12px JetBrains Mono';
    const tagText = `${this.animal.species} ${(this.animal.confidence * 100).toFixed(1)}%`;
    this.ctx.fillText(tagText, this.animal.x + 8, this.animal.y - 7);

    // Tracking ID Sub-tag
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    this.ctx.fillRect(this.animal.x, this.animal.y + this.animal.height + 4, 130, 20);
    this.ctx.fillStyle = '#a7f3d0';
    this.ctx.font = '10px JetBrains Mono';
    this.ctx.fillText(`ID: ${this.animal.trackId} | 14.2 km/h`, this.animal.x + 6, this.animal.y + this.animal.height + 18);

    // 6. Camera OSD Overlay (Timestamp & Node Name)
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    this.ctx.fillRect(10, h - 32, 450, 24);
    this.ctx.fillStyle = '#10b981';
    this.ctx.font = '11px JetBrains Mono';
    const nowStr = new Date().toLocaleTimeString();
    const modelName = window.activeModel ? window.activeModel.version : "YOLOv8x-Wildlife-HWC-v4";
    this.ctx.fillText(`● REC [${this.config.id}] ${this.config.name} | ${modelName} | ${nowStr}`, 16, h - 16);
  }
}
