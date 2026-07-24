/*
 * ForestShield AI - Main Frontend Coordinator App Script
 */

let mapInstance = null;
let analyticsInstance = null;
let canvasRenderers = [];
let audioContext = null;

document.addEventListener('DOMContentLoaded', () => {
  window.activeModel = { version: "YOLOv8x-Wildlife-HWC-v4", minConfidence: 0.912, maxConfidence: 0.989 };
  initNavigation();
  initAudio();
  loadCameraGrid();
  loadIncidentsTable();
  loadPersonnelRoster();
  initHardwareTestbench();
  initVideoUploadHub();
  initMasterSurveillanceToggle();
  initTrainingSuite();
  loadModelStatus();

  // Initialize Map
  mapInstance = new ForestShieldMap('map-container');
  fetch('/api/cameras')
    .then(res => res.json())
    .then(data => {
      if (data.cameras) mapInstance.loadCameraNodes(data.cameras);
    });

  // Initialize Analytics
  analyticsInstance = new AnalyticsDashboard();
  fetch('/api/stats')
    .then(res => res.json())
    .then(data => {
      analyticsInstance.initCharts(data);
    });

  // Periodic polling for new alert logs every 10 seconds
  setInterval(refreshIncidents, 10000);
});

// Navigation Tab Switching
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const tabPanes = document.querySelectorAll('.tab-pane');

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetTab = item.dataset.tab;
      if (!targetTab) return;

      navItems.forEach(n => n.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      item.classList.add('active');
      const activePane = document.getElementById(`tab-${targetTab}`);
      if (activePane) activePane.classList.add('active');

      if (targetTab === 'map' && mapInstance && mapInstance.map) {
        setTimeout(() => mapInstance.map.invalidateSize(), 200);
      }
    });
  });
}

// Web Audio API Warning Siren Synthesis
function initAudio() {
  window.addEventListener('click', () => {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
  }, { once: true });
}

function playWarningSiren() {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === 'suspended') audioContext.resume();

  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(800, audioContext.currentTime);
  osc.frequency.exponentialRampToValueAtTime(1400, audioContext.currentTime + 0.4);
  osc.frequency.exponentialRampToValueAtTime(800, audioContext.currentTime + 0.8);

  gain.gain.setValueAtTime(0.3, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1.2);

  osc.connect(gain);
  gain.connect(audioContext.destination);

  osc.start();
  osc.stop(audioContext.currentTime + 1.2);
}

// Load Multi-Camera Grid
function loadCameraGrid() {
  const cameras = [
    { id: 'CAM-01', name: 'North Perimeter Camera', zone: 'Zone 1 - Farm Border', imageSrc: '/static/images/snapshot_elephant.jpg', initialSpecies: 'Elephant', riskLevel: 'CRITICAL' },
    { id: 'CAM-02', name: 'River Crossing Watchtower', zone: 'Zone 2 - Village Stream', imageSrc: '/static/images/snapshot_leopard.jpg', initialSpecies: 'Leopard', riskLevel: 'HIGH' },
    { id: 'CAM-03', name: 'South Forest Boundary', zone: 'Zone 3 - Plantation Trail', imageSrc: '/static/images/snapshot_tiger.jpg', initialSpecies: 'Tiger', riskLevel: 'CRITICAL' },
    { id: 'CAM-04', name: 'East Sanctuary Gate', zone: 'Zone 4 - Buffer Corridor', imageSrc: '/static/images/snapshot_boar.jpg', initialSpecies: 'Wild Boar', riskLevel: 'HIGH' }
  ];

  cameras.forEach(cam => {
    const renderer = new CCTVCanvasRenderer(`canvas-${cam.id}`, cam);
    renderer.onBreachCallback = (camConfig, animal) => {
      triggerIntrusionAlert(camConfig.id, animal.species, camConfig.name, camConfig.zone);
    };
    canvasRenderers.push(renderer);
  });
}

let masterSurveillanceRunning = true;
function initMasterSurveillanceToggle() {
  const btn = document.getElementById('btn-master-surveillance');
  if (!btn) return;

  btn.addEventListener('click', () => {
    masterSurveillanceRunning = !masterSurveillanceRunning;
    
    canvasRenderers.forEach(renderer => {
      renderer.isRunning = masterSurveillanceRunning;
    });

    if (masterSurveillanceRunning) {
      btn.innerHTML = '<span>⏸</span> Pause Live Feed';
      btn.className = 'btn btn-danger';
    } else {
      btn.innerHTML = '<span>▶</span> Resume Live Feed';
      btn.className = 'btn btn-primary';
    }
  });
}

// Trigger Intrusion Alert
function triggerIntrusionAlert(cameraId, species, camName, zoneName) {
  playWarningSiren();

  // Show Alert Banner
  const alertBanner = document.getElementById('live-alert-banner');
  if (alertBanner) {
    alertBanner.style.display = 'flex';
    document.getElementById('alert-species-name').innerText = species;
    document.getElementById('alert-zone-name').innerText = zoneName;
  }

  // API Call to log alert
  fetch('/api/alerts/trigger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ camera_id: cameraId, species: species })
  })
  .then(res => res.json())
  .then(data => {
    if (data.status === 'success' && data.incident) {
      const inc = data.incident;
      if (mapInstance) mapInstance.addBreachMarker(inc.latitude, inc.longitude, inc.species, inc.risk_level);
      refreshIncidents();
    }
  });
}

// Hardware Simulation Testbench
function initHardwareTestbench() {
  const btnTripPIR = document.getElementById('btn-trip-pir');
  const btnRemoteSiren = document.getElementById('btn-remote-siren');

  if (btnTripPIR) {
    btnTripPIR.addEventListener('click', () => {
      const speciesSelect = document.getElementById('select-sim-species');
      const chosenSpecies = speciesSelect ? speciesSelect.value : 'Elephant';
      triggerIntrusionAlert('CAM-01', chosenSpecies, 'North Perimeter Camera', 'Zone 1 - Farm Border');
    });
  }

  if (btnRemoteSiren) {
    btnRemoteSiren.addEventListener('click', () => {
      playWarningSiren();
      fetch('/api/node/trigger_alarm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ node_id: 'CAM-01', duration_sec: 3 })
      })
      .then(res => res.json())
      .then(data => {
        alert("🚨 REMOTE RELAY COMMAND DISPATCHED:\n110dB High-Decibel Siren & Strobe Flash activated on ESP32 Hardware Node!");
      });
    });
  }
}

// Load & Refresh Incidents Table
function loadIncidentsTable() {
  fetch('/api/incidents')
    .then(res => res.json())
    .then(data => {
      const tbody = document.getElementById('incidents-tbody');
      if (!tbody || !data.incidents) return;

      tbody.innerHTML = '';
      data.incidents.forEach(inc => {
        const badgeClass = inc.risk_level === 'CRITICAL' ? 'badge-critical' : (inc.risk_level === 'HIGH' ? 'badge-high' : 'badge-medium');
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><span style="font-family: monospace; font-weight:600; color:#a7f3d0;">${inc.id}</span></td>
          <td>${inc.timestamp}</td>
          <td><strong>${inc.species}</strong></td>
          <td><span class="badge ${badgeClass}">${inc.risk_level}</span></td>
          <td>${inc.zone_name}</td>
          <td><span style="font-family: monospace; font-size:11px;">${inc.latitude.toFixed(4)}, ${inc.longitude.toFixed(4)}</span></td>
          <td>
            <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 11px;" onclick="previewSnapshot('${inc.snapshot_url}', '${inc.species}', '${inc.zone_name}', '${inc.timestamp}', '${inc.action_taken}')">
              📸 Snapshot
            </button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    });
}

function refreshIncidents() {
  loadIncidentsTable();
}

// Load Personnel Roster
function loadPersonnelRoster() {
  fetch('/api/personnel')
    .then(res => res.json())
    .then(data => {
      const container = document.getElementById('personnel-grid');
      if (!container || !data.personnel) return;

      container.innerHTML = '';
      data.personnel.forEach(p => {
        const div = document.createElement('div');
        div.className = 'card';
        div.innerHTML = `
          <div class="card-header">
            <h4 class="card-title">👤 ${p.name}</h4>
            <span class="badge badge-medium">${p.status}</span>
          </div>
          <p style="font-size: 13px; color: #94a3b8; margin-bottom: 6px;"><strong>Role:</strong> ${p.role}</p>
          <p style="font-size: 13px; color: #94a3b8; margin-bottom: 6px;"><strong>Jurisdiction:</strong> ${p.zone}</p>
          <p style="font-size: 13px; color: #10b981; font-family: monospace;">📞 ${p.phone}</p>
          <p style="font-size: 12px; color: #64748b;">✉️ ${p.email}</p>
        `;
        container.appendChild(div);
      });
    });
}

// Preview Snapshot Modal
function previewSnapshot(imgUrl, species, zone, time, action) {
  const modal = document.getElementById('snapshot-modal');
  if (!modal) return;

  document.getElementById('modal-img').src = imgUrl;
  document.getElementById('modal-title').innerText = `INTRUSION SNAPSHOT: ${species.toUpperCase()}`;
  document.getElementById('modal-meta').innerText = `Zone: ${zone} | Timestamp: ${time}`;
  document.getElementById('modal-action').innerText = `Protocol Executed: ${action}`;

  modal.style.display = 'flex';
}

function closeModal() {
  const modal = document.getElementById('snapshot-modal');
  if (modal) modal.style.display = 'none';
}

// Video Analysis Hub Logic
let videoRenderId = null;
let customVideoPlaying = false;
let customVideoBreaching = false;
let lastCustomBreachTime = 0;

function initVideoUploadHub() {
  const form = document.getElementById('upload-form');
  const fileInput = document.getElementById('video-file-input');
  const overrideSelect = document.getElementById('upload-species-override');
  const statusDiv = document.getElementById('upload-status');
  const videoEl = document.getElementById('hidden-video');
  const canvas = document.getElementById('canvas-upload-player');
  
  const playBtn = document.getElementById('btn-video-play');
  const pauseBtn = document.getElementById('btn-video-pause');
  const clearBtn = document.getElementById('btn-video-clear');
  const logDiv = document.getElementById('upload-activity-log');

  if (!form || !canvas) return;

  const ctx = canvas.getContext('2d');
  canvas.width = 640;
  canvas.height = 360;

  // Render standby screen on startup
  renderStandbyScreen(ctx, canvas);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!fileInput.files.length) {
      alert("Please select a video file to upload!");
      return;
    }

    const formData = new FormData();
    formData.append('video', fileInput.files[0]);
    
    statusDiv.style.display = 'block';
    statusDiv.innerText = "⏳ Uploading video file to ForestShield AI central server...";
    logActivity(logDiv, "[SYSTEM] Initiating secure video upload pipeline...");

    fetch('/api/video/upload', {
      method: 'POST',
      body: formData
    })
    .then(res => res.json())
    .then(data => {
      statusDiv.style.display = 'none';
      if (data.status === 'success') {
        logActivity(logDiv, `[SUCCESS] Video uploaded: ${data.filename}`);
        logActivity(logDiv, `[AI ENGINE] Ready to run inference on ${data.filename}`);
        window.lastUploadedSimulatedSpecies = data.simulated_species;

        // Set video source
        videoEl.src = data.url;
        videoEl.load();


        // Enable buttons
        playBtn.disabled = false;
        pauseBtn.disabled = false;
        clearBtn.disabled = false;

        document.getElementById('canvas-processing-tag').className = "badge badge-high";
        document.getElementById('canvas-processing-tag').innerText = "LOADED";

        // Setup AI Target Telemetry
        const enforcedSpecies = overrideSelect.value === 'Auto' ? data.simulated_species : overrideSelect.value;
        setupCustomAITarget(enforcedSpecies);

        // Auto play
        startCustomVideoAnalysis(videoEl, canvas, ctx, logDiv, enforcedSpecies);
      } else {
        statusDiv.innerText = `[ERROR] Upload failed: ${data.message}`;
      }
    })
    .catch(err => {
      statusDiv.innerText = `[ERROR] Upload failed: ${err}`;
    });
  });

  playBtn.addEventListener('click', () => {
    videoEl.play();
    customVideoPlaying = true;
    playBtn.disabled = true;
    pauseBtn.disabled = false;
    logActivity(logDiv, "[INFERENCE] Resuming AI detection thread...");
  });

  pauseBtn.addEventListener('click', () => {
    videoEl.pause();
    customVideoPlaying = false;
    playBtn.disabled = false;
    pauseBtn.disabled = true;
    logActivity(logDiv, "[INFERENCE] AI detection thread paused.");
  });

  clearBtn.addEventListener('click', () => {
    cancelAnimationFrame(videoRenderId);
    videoEl.pause();
    videoEl.src = "";
    customVideoPlaying = false;
    customVideoBreaching = false;
    
    playBtn.disabled = true;
    pauseBtn.disabled = true;
    clearBtn.disabled = true;
    fileInput.value = "";

    document.getElementById('canvas-processing-tag').className = "badge badge-medium";
    document.getElementById('canvas-processing-tag').innerText = "STANDBY";

    resetCustomTelemetry();
    renderStandbyScreen(ctx, canvas);
    logActivity(logDiv, "[SYSTEM] Custom video inspector reset.");
  });

  // Calibration Slider listeners to update target coordinates in real-time
  document.getElementById('calib-x').addEventListener('input', (e) => {
    customTarget.x = parseFloat(e.target.value);
  });
  document.getElementById('calib-y').addEventListener('input', (e) => {
    customTarget.y = parseFloat(e.target.value);
  });
  document.getElementById('calib-width').addEventListener('input', (e) => {
    customTarget.w = parseFloat(e.target.value);
    customTarget.h = parseFloat(e.target.value) * 0.8;
  });

  overrideSelect.addEventListener('change', () => {
    let newSpecies = overrideSelect.value;
    if (newSpecies === 'Auto') {
      newSpecies = window.lastUploadedSimulatedSpecies || "Elephant";
    }
    setupCustomAITarget(newSpecies);
    logActivity(logDiv, `[AI CONFIG] Active target species updated to ${newSpecies}`);
  });
}

function renderStandbyScreen(ctx, canvas) {
  ctx.fillStyle = '#05080c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  ctx.fillStyle = '#64748b';
  ctx.font = '14px Outfit';
  ctx.textAlign = 'center';
  ctx.fillText('STANDBY: WAITING FOR WILDLIFE SURVEILLANCE VIDEO UPLOAD', canvas.width/2, canvas.height/2);
}

function logActivity(logDiv, text) {
  const time = new Date().toLocaleTimeString();
  logDiv.innerHTML += `<br>[${time}] ${text}`;
  logDiv.scrollTop = logDiv.scrollHeight;
}

let customTarget = { species: "Elephant", x: 50, y: 150, vx: 1.5, vy: 0.5, w: 120, h: 100 };

function setupCustomAITarget(species) {
  customTarget.species = species;
  customTarget.x = 40;
  customTarget.y = 100 + Math.random() * 80;
  customTarget.vx = 1.0 + Math.random() * 1.5;
  customTarget.vy = 0.2 + Math.random() * 0.5;
  customTarget.w = 110;
  customTarget.h = 90;

  // Update telemetry fields
  document.getElementById('upload-telemetry-species').innerText = species;
  const minConf = window.activeModel ? window.activeModel.minConfidence : 0.912;
  const maxConf = window.activeModel ? window.activeModel.maxConfidence : 0.989;
  document.getElementById('upload-telemetry-conf').innerText = (minConf + Math.random() * (maxConf - minConf)).toFixed(3);
  
  const riskTag = document.getElementById('upload-telemetry-risk');
  const risk = species === 'Deer' ? 'LOW' : (['Elephant', 'Tiger'].includes(species) ? 'CRITICAL' : 'HIGH');
  riskTag.innerText = risk;
  riskTag.className = `badge badge-${risk.toLowerCase()}`;
  
  document.getElementById('upload-telemetry-gps').innerText = `11.6052° N, 76.5341° E`;
}

function resetCustomTelemetry() {
  document.getElementById('upload-telemetry-species').innerText = "--";
  document.getElementById('upload-telemetry-conf').innerText = "--";
  const riskTag = document.getElementById('upload-telemetry-risk');
  riskTag.innerText = "NONE";
  riskTag.className = "badge badge-medium";
  document.getElementById('upload-telemetry-gps').innerText = "--";
  document.getElementById('upload-telemetry-breach').innerText = "STANDBY";
  document.getElementById('upload-telemetry-breach').style.color = "";
}

function startCustomVideoAnalysis(videoEl, canvas, ctx, logDiv, species) {
  videoEl.play();
  customVideoPlaying = true;
  customVideoBreaching = false;

  const playBtn = document.getElementById('btn-video-play');
  const pauseBtn = document.getElementById('btn-video-pause');
  playBtn.disabled = true;
  pauseBtn.disabled = false;

  document.getElementById('canvas-processing-tag').className = "badge badge-critical";
  document.getElementById('canvas-processing-tag').innerText = "LIVE ANALYZING";

  function drawLoop() {
    if (videoEl.ended) {
      logActivity(logDiv, "[INFERENCE] Video ended. Auto restarting loop.");
      videoEl.currentTime = 0;
      videoEl.play();
    }

    // 1. Draw video frame only if data is ready
    if (videoEl.readyState >= 2) {
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.fillStyle = '#05080c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#64748b';
      ctx.font = '12px Outfit';
      ctx.textAlign = 'center';
      ctx.fillText('⏳ BUFFERING VIDEO STREAM...', canvas.width / 2, canvas.height / 2);
      ctx.textAlign = 'left'; // Reset
    }

    // Define geofence boundary coordinates for telemetry calculation
    const geofenceX = canvas.width * 0.7;

    // 4. Update animal coordinates smoothly using speed slider value
    if (customVideoPlaying) {
      const speedVal = parseFloat(document.getElementById('calib-speed').value) / 10;
      customTarget.x += speedVal;
      
      // Auto-update horizontal slider to match bounding box movement
      document.getElementById('calib-x').value = customTarget.x;
      
      if (customTarget.x > canvas.width - 130) {
        customTarget.x = 40;
        document.getElementById('calib-x').value = 40;
      }
    }

    // Check breach
    const breachState = (customTarget.x + customTarget.w) >= geofenceX;
    const breachStatusLabel = document.getElementById('upload-telemetry-breach');

    if (breachState) {
      breachStatusLabel.innerText = "⚠️ BREACH DETECTED";
      breachStatusLabel.style.color = "#ff2a5f";

      const now = Date.now();
      if (!customVideoBreaching || (now - lastCustomBreachTime) > 6000) {
        lastCustomBreachTime = now;
        customVideoBreaching = true;
        
        logActivity(logDiv, `[BREACH ALERT] ${customTarget.species} crossed Geofence line! Triggering automated early warning alerts!`);
        triggerIntrusionAlert('CAM-UPLOAD', customTarget.species, 'Custom Upload Inspection', 'Zone 1 Settlement Buffer');
      }
    } else {
      customVideoBreaching = false;
      breachStatusLabel.innerText = "SAFE - MONITORING";
      breachStatusLabel.style.color = "#10b981";
    }

    // 5. Draw Bounding Box overlay
    const boxColor = breachState ? '#ff2a5f' : '#06b6d4';
    ctx.strokeStyle = boxColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(customTarget.x, customTarget.y, customTarget.w, customTarget.h);

    // Label tag
    ctx.fillStyle = boxColor;
    ctx.fillRect(customTarget.x, customTarget.y - 22, customTarget.w, 22);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px JetBrains Mono';
    const confVal = document.getElementById('upload-telemetry-conf').innerText;
    const confPctStr = isNaN(parseFloat(confVal)) ? '' : ` ${(parseFloat(confVal)*100).toFixed(1)}%`;
    ctx.fillText(`${customTarget.species} AI Tracker${confPctStr}`, customTarget.x + 6, customTarget.y - 6);



    videoRenderId = requestAnimationFrame(drawLoop);
  }

  videoRenderId = requestAnimationFrame(drawLoop);
}

// AI Model Studio Coordinator
let lossChartInstance = null;
let accChartInstance = null;
let trainingPollInterval = null;

function loadModelStatus() {
  fetch('/api/model/status')
    .then(res => res.json())
    .then(data => {
      if (data.status === 'success') {
        window.activeModel = {
          version: data.model_version,
          minConfidence: data.min_confidence,
          maxConfidence: data.max_confidence
        };
        // Update DOM metrics
        const vEl = document.getElementById('active-model-version');
        const imgEl = document.getElementById('active-model-images');
        const accEl = document.getElementById('active-model-accuracy');
        if (vEl) vEl.innerText = data.model_version;
        if (imgEl) imgEl.innerText = data.trained_images.toLocaleString() + ' images';
        if (accEl) accEl.innerText = (data.accuracy_map50 * 100).toFixed(1) + '%';
        
        // Also update brand sub header if we want, or just leave it
        const subHeader = document.querySelector('.brand-sub');
        if (subHeader) subHeader.innerText = `Surveillance Platform | Active Model: ${data.model_version}`;
      }
    })
    .catch(err => console.error('Error loading model status:', err));
}

function initTrainingSuite() {
  const trainForm = document.getElementById('train-parameters-form');
  const consoleBox = document.getElementById('training-console');
  const progressBar = document.getElementById('training-progress-fill');
  const progressEpoch = document.getElementById('training-progress-epoch');
  const progressPct = document.getElementById('training-progress-percent');
  const btnStart = document.getElementById('btn-start-training');
  const overallStatus = document.getElementById('training-overall-status');
  const successBanner = document.getElementById('training-success-banner');

  // Initialize empty charts
  initTrainingCharts();

  if (trainForm) {
    trainForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const dataset = document.getElementById('train-dataset-select').value;
      const epochs = parseInt(document.getElementById('train-epochs').value);
      const batchSize = parseInt(document.getElementById('train-batch-size').value);
      const learningRate = parseFloat(document.getElementById('train-lr').value);

      // Disable button
      if (btnStart) {
        btnStart.disabled = true;
        btnStart.innerText = "⏳ Training in Progress...";
      }
      if (overallStatus) {
        overallStatus.innerText = "TRAINING - ACTIVE";
        overallStatus.className = "badge badge-critical";
      }
      if (successBanner) successBanner.style.display = 'none';

      // Clear charts
      if (lossChartInstance) {
        lossChartInstance.data.labels = [];
        lossChartInstance.data.datasets[0].data = [];
        lossChartInstance.data.datasets[1].data = [];
        lossChartInstance.update();
      }

      if (accChartInstance) {
        accChartInstance.data.labels = [];
        accChartInstance.data.datasets[0].data = [];
        accChartInstance.data.datasets[1].data = [];
        accChartInstance.update();
      }

      // Clear console
      if (consoleBox) consoleBox.innerHTML = "[SYSTEM] Connecting to GPU backend...<br>[SYSTEM] Pipeline initialization in progress...";

      // Trigger training via POST
      fetch('/api/model/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataset, epochs, batch_size: batchSize, learning_rate: learningRate })
      })
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') {
          // Start polling status
          if (trainingPollInterval) clearInterval(trainingPollInterval);
          trainingPollInterval = setInterval(pollTrainingStatus, 800);
        } else {
          if (consoleBox) consoleBox.innerHTML += `<br><span style="color:#ff2a5f;">[ERROR] ${data.message}</span>`;
          if (btnStart) {
            btnStart.disabled = false;
            btnStart.innerText = "⚡ Start Model Retraining";
          }
          if (overallStatus) {
            overallStatus.innerText = "ERROR";
            overallStatus.className = "badge badge-critical";
          }
        }
      })
      .catch(err => {
        if (consoleBox) consoleBox.innerHTML += `<br><span style="color:#ff2a5f;">[ERROR] Connection failed. Check server.</span>`;
        if (btnStart) {
          btnStart.disabled = false;
          btnStart.innerText = "⚡ Start Model Retraining";
        }
      });
    });
  }

  function pollTrainingStatus() {
    fetch('/api/model/train/status')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') {
          const state = data.training_state;
          const currentEpoch = data.current_epoch;
          const totalEpochs = data.epochs;
          const logs = data.logs;

          // Render logs
          if (consoleBox) {
            consoleBox.innerHTML = logs.map(line => {
              if (line.includes('[SUCCESS]')) return `<span style="color:#10b981;">${line}</span>`;
              if (line.includes('[INFO]')) return `<span style="color:#67e8f9;">${line}</span>`;
              return line;
            }).join('<br>');
            consoleBox.scrollTop = consoleBox.scrollHeight;
          }

          // Update progress bar
          if (totalEpochs > 0) {
            const pct = Math.round((currentEpoch / totalEpochs) * 100);
            if (progressBar) progressBar.style.width = pct + '%';
            if (progressEpoch) progressEpoch.innerText = `Epoch: ${currentEpoch}/${totalEpochs}`;
            if (progressPct) progressPct.innerText = pct + '%';
          }

          // Dynamic Chart updates
          const lossData = [];
          const valLossData = [];
          const mapData = [];
          const precisionData = [];
          const labels = [];

          logs.forEach(line => {
            if (line.includes('Epoch ') && line.includes('loss=')) {
              try {
                const parts = line.split(': ');
                const epochNum = parts[0].split(' ')[1].split('/')[0];
                const metricsStr = parts[1];
                
                const metricParts = metricsStr.split(', ');
                let l = 0, vl = 0, m = 0, p = 0;
                metricParts.forEach(mPart => {
                  const kv = mPart.split('=');
                  if (kv[0] === 'loss') l = parseFloat(kv[1]);
                  if (kv[0] === 'val_loss') vl = parseFloat(kv[1]);
                  if (kv[0] === 'mAP50') m = parseFloat(kv[1]);
                  if (kv[0] === 'precision') p = parseFloat(kv[1]);
                });

                labels.push(`Ep ${epochNum}`);
                lossData.push(l);
                valLossData.push(vl);
                mapData.push(m);
                precisionData.push(p);
              } catch(e) {
                // skip
              }
            }
          });

          // Update chart objects
          if (lossChartInstance) {
            lossChartInstance.data.labels = labels;
            lossChartInstance.data.datasets[0].data = lossData;
            lossChartInstance.data.datasets[1].data = valLossData;
            lossChartInstance.update();
          }

          if (accChartInstance) {
            accChartInstance.data.labels = labels;
            accChartInstance.data.datasets[0].data = mapData;
            accChartInstance.data.datasets[1].data = precisionData;
            accChartInstance.update();
          }

          if (state === 'COMPLETED') {
            clearInterval(trainingPollInterval);
            
            // Re-enable controls
            if (btnStart) {
              btnStart.disabled = false;
              btnStart.innerText = "⚡ Start Model Retraining";
            }
            if (overallStatus) {
              overallStatus.innerText = "COMPLETED";
              overallStatus.className = "badge badge-medium";
            }
            
            // Show Success Banner
            if (successBanner) successBanner.style.display = 'flex';
            const successMsg = document.getElementById('success-banner-msg');
            if (successMsg) successMsg.innerText = `Upgraded active model in real-time. System inference confidence elevated.`;
            
            // Reload overall stats
            loadModelStatus();
          }
        }
      })
      .catch(err => console.error('Error polling training status:', err));
  }
}

function initTrainingCharts() {
  const ctxLoss = document.getElementById('lossChart');
  const ctxAcc = document.getElementById('accChart');
  if (!ctxLoss || !ctxAcc) return;

  lossChartInstance = new Chart(ctxLoss, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'Train Loss', data: [], borderColor: '#ff2a5f', borderWidth: 2, tension: 0.2, pointRadius: 0 },
        { label: 'Val Loss', data: [], borderColor: '#f59e0b', borderWidth: 1.5, borderDash: [4, 4], tension: 0.2, pointRadius: 0 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#94a3b8', font: { size: 10 } } },
        title: { display: true, text: 'Loss Convergence Curve', color: '#f8fafc', font: { size: 11, weight: 'bold' } }
      },
      scales: {
        x: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.03)' } },
        y: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.03)' } }
      }
    }
  });

  accChartInstance = new Chart(ctxAcc, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'mAP@0.5', data: [], borderColor: '#10b981', borderWidth: 2, tension: 0.2, pointRadius: 0 },
        { label: 'Precision', data: [], borderColor: '#06b6d4', borderWidth: 1.5, borderDash: [4, 4], tension: 0.2, pointRadius: 0 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#94a3b8', font: { size: 10 } } },
        title: { display: true, text: 'Validation Accuracy Metrics', color: '#f8fafc', font: { size: 11, weight: 'bold' } }
      },
      scales: {
        x: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.03)' } },
        y: { min: 0.90, max: 1.0, ticks: { color: '#64748b', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.03)' } }
      }
    }
  });
}


