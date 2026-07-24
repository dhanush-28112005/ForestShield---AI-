/*
 * ForestShield AI - Leaflet Spatial Map & Intrusion GIS Renderer
 */

class ForestShieldMap {
  constructor(mapId) {
    this.mapId = mapId;
    this.map = null;
    this.markers = {};
    this.initMap();
  }

  initMap() {
    const mapElement = document.getElementById(this.mapId);
    if (!mapElement) return;

    // Center near Bandipur / Mudumalai Forest Border (11.6052, 76.5341)
    this.map = L.map(this.mapId).setView([11.6052, 76.5341], 13);

    // Dark Map Tile Layer
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; ForestShield AI GIS | OpenStreetMap',
      maxZoom: 18
    }).addTo(this.map);

    // Draw Forest Buffer Zone Polygon (Green Shade)
    const forestBuffer = [
      [11.6300, 76.5100],
      [11.6350, 76.5600],
      [11.6050, 76.5700],
      [11.5850, 76.5400],
      [11.5900, 76.5100]
    ];
    L.polygon(forestBuffer, {
      color: '#10b981',
      fillColor: '#10b981',
      fillOpacity: 0.12,
      weight: 2,
      dashArray: '5, 5'
    }).addTo(this.map).bindTooltip("Protected Forest Buffer Corridor", { permanent: true, direction: "center", className: "map-label" });

    // Draw Village Settlement Zone Polygon (Amber Border)
    const villageZone = [
      [11.6080, 76.5300],
      [11.6150, 76.5450],
      [11.6020, 76.5520],
      [11.5950, 76.5350]
    ];
    L.polygon(villageZone, {
      color: '#f59e0b',
      fillColor: '#f59e0b',
      fillOpacity: 0.18,
      weight: 2
    }).addTo(this.map).bindTooltip("Bandipur Human Settlement (High Risk Area)", { permanent: true, direction: "center", className: "map-label-village" });
  }

  loadCameraNodes(cameras) {
    if (!this.map) return;

    cameras.forEach(cam => {
      const isOnline = cam.status === 'ONLINE';
      const markerColor = isOnline ? '#10b981' : '#ef4444';

      const customIcon = L.divIcon({
        className: 'custom-map-pin',
        html: `<div style="
          width: 18px;
          height: 18px;
          background: ${markerColor};
          border: 3px solid #0f172a;
          border-radius: 50%;
          box-shadow: 0 0 12px ${markerColor};
        "></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });

      const marker = L.marker([cam.latitude, cam.longitude], { icon: customIcon }).addTo(this.map);

      const popupContent = `
        <div style="font-family: Outfit, sans-serif; color: #0f172a; padding: 4px;">
          <h4 style="margin: 0 0 4px 0; font-size: 14px; font-weight: 700;">${cam.name}</h4>
          <p style="margin: 0 0 4px 0; font-size: 12px; color: #475569;">Zone: ${cam.zone_name}</p>
          <p style="margin: 0 0 4px 0; font-size: 11px; font-family: monospace;">GPS: ${cam.latitude.toFixed(5)}, ${cam.longitude.toFixed(5)}</p>
          <span style="font-size: 11px; background: #d1fae5; color: #065f46; padding: 2px 8px; border-radius: 10px; font-weight: 600;">
            ${cam.type} | Battery ${cam.battery_pct}%
          </span>
        </div>
      `;
      marker.bindPopup(popupContent);
      this.markers[cam.id] = marker;
    });
  }

  addBreachMarker(lat, lng, species, riskLevel) {
    if (!this.map) return;

    const breachIcon = L.divIcon({
      className: 'breach-pin',
      html: `<div style="
        width: 26px;
        height: 26px;
        background: #ef4444;
        border: 3px solid #ffffff;
        border-radius: 50%;
        box-shadow: 0 0 20px #ef4444;
        animation: pulsePin 1.2s infinite;
      "></div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const breachMarker = L.marker([lat, lng], { icon: breachIcon }).addTo(this.map);
    breachMarker.bindPopup(`
      <div style="font-family: Outfit, sans-serif; color: #991b1b; padding: 4px;">
        <h4 style="margin: 0; font-size: 14px; font-weight: 700;">🚨 ACTIVE BREACH: ${species}</h4>
        <p style="margin: 4px 0; font-size: 12px;">Threat Level: ${riskLevel}</p>
        <p style="margin: 0; font-size: 11px; font-family: monospace;">GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}</p>
      </div>
    `).openPopup();

    this.map.panTo([lat, lng]);
  }
}
