import { getRoutes, getSamples, nearestRoad } from './roads.js';
import { LAKES, MOUNTAINS } from './terrain.js';
import { HALF_WORLD, WORLD_SIZE, GLA_CAMPUS_ORIGIN } from './config.js';
import CAMPUS_MAP from '../data/gla-campus.js';

const $ = (id) => document.getElementById(id);
const MAP_PX = 1000;                  // resolution of the full-world map
const PX_PER_M = MAP_PX / WORLD_SIZE; // 0.25 px per metre
const VIEW_M = 320;                   // metres shown in the minimap
const GLA_TARGET = {
  x: GLA_CAMPUS_ORIGIN.x + (CAMPUS_MAP.spawn.point_px[0] - CAMPUS_MAP.frame.origin_px[0]) * CAMPUS_MAP.frame.metres_per_px,
  z: GLA_CAMPUS_ORIGIN.z + (CAMPUS_MAP.spawn.point_px[1] - CAMPUS_MAP.frame.origin_px[1]) * CAMPUS_MAP.frame.metres_per_px
};

function formatDistance(metres) {
  return metres < 1000 ? `${Math.round(metres)} M` : `${(metres / 1000).toFixed(1)} KM`;
}

// Full-world map drawn once: terrain hints, lakes, mountains and roads
function buildMapBackground() {
  const c = document.createElement('canvas');
  c.width = MAP_PX;
  c.height = MAP_PX;
  const g = c.getContext('2d');
  const toPx = (x, z) => [(x + HALF_WORLD) * PX_PER_M, (z + HALF_WORLD) * PX_PER_M];

  g.fillStyle = '#2e5630';
  g.fillRect(0, 0, MAP_PX, MAP_PX);
  // Campus lawn + grounds so GLA reads as a place, not just road lines
  g.fillStyle = '#3d6e3a';
  {
    const [gx, gy] = toPx(GLA_CAMPUS_ORIGIN.x - 190, GLA_CAMPUS_ORIGIN.z - 430);
    g.fillRect(gx, gy, 1090 * PX_PER_M, 940 * PX_PER_M);
  }
  for (const area of CAMPUS_MAP.green_areas || []) {
    if (!area.center) continue;
    const [px, py] = toPx(GLA_CAMPUS_ORIGIN.x + area.center[0], GLA_CAMPUS_ORIGIN.z + area.center[1]);
    g.fillStyle = area.kind === 'court' ? '#8a6a4a' : '#57904a';
    g.beginPath();
    g.ellipse(px, py, (area.radius?.[0] || 30) * PX_PER_M, (area.radius?.[1] || 20) * PX_PER_M, 0, 0, Math.PI * 2);
    g.fill();
  }
  // City blocks
  g.fillStyle = '#5a6572';
  for (let gx = 0; gx < 5; gx++) {
    for (let gz = 0; gz < 3; gz++) {
      const [px, py] = toPx(-665 + gx * 52 - 16, 375 + gz * 42 - 14);
      g.fillRect(px, py, 32 * PX_PER_M, 28 * PX_PER_M);
    }
  }

  g.fillStyle = 'rgba(96, 112, 92, 0.55)';
  for (const m of MOUNTAINS) {
    const [px, py] = toPx(m.x, m.z);
    g.beginPath();
    g.arc(px, py, m.r * PX_PER_M, 0, Math.PI * 2);
    g.fill();
  }

  g.fillStyle = '#3cb5c8';
  for (const l of LAKES) {
    const [px, py] = toPx(l.x, l.z);
    g.beginPath();
    g.arc(px, py, l.r * PX_PER_M * 0.85, 0, Math.PI * 2);
    g.fill();
  }

  const samples = getSamples();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const r of getRoutes()) {
    g.beginPath();
    for (let k = 0; k < r.count; k++) {
      const s = samples[r.start + k];
      const [px, py] = toPx(s.x, s.z);
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    if (r.closed) g.closePath();

    // Dark casing under a pale centreline, like a real navigation map.
    const isDelhiRoad = r.name === 'DELHI ROAD';
    const isHighway = r.name.includes('HIGHWAY') || r.name.includes('BRIDGE');
    g.strokeStyle = 'rgba(12,18,24,0.85)';
    g.lineWidth = isDelhiRoad || isHighway ? 13 : 8;
    g.stroke();
    g.beginPath();
    for (let k = 0; k < r.count; k++) {
      const sm = samples[r.start + k];
      const [px, py] = toPx(sm.x, sm.z);
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    if (r.closed) g.closePath();
    g.strokeStyle = isDelhiRoad ? '#f4c95d' : isHighway ? '#ffb35c' : '#e8ecf0';
    g.lineWidth = isDelhiRoad || isHighway ? 9 : 5;
    g.stroke();
  }
  // Building footprints on top of roads
  for (const b of CAMPUS_MAP.buildings || []) {
    const [px, py] = toPx(GLA_CAMPUS_ORIGIN.x + b.center_px[0], GLA_CAMPUS_ORIGIN.z + b.center_px[1]);
    g.save();
    g.translate(px, py);
    g.rotate(b.yaw || 0);
    g.fillStyle = 'rgba(240,234,218,0.92)';
    g.strokeStyle = 'rgba(90,80,60,0.8)';
    g.lineWidth = 1;
    const w = b.width_m * PX_PER_M;
    const d = b.depth_m * PX_PER_M;
    g.fillRect(-w / 2, -d / 2, w, d);
    g.strokeRect(-w / 2, -d / 2, w, d);
    g.restore();
  }
  // Main Gate marker
  {
    const [px, py] = toPx(GLA_CAMPUS_ORIGIN.x, GLA_CAMPUS_ORIGIN.z);
    g.fillStyle = '#f2c230';
    g.strokeStyle = '#191104';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(px, py, 7, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  return c;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export class Hud {
  constructor() {
    this.speedEl = $('speed');
    this.gearEl = $('gear');
    this.rpmEl = $('rpm');
    this.rpmFill = $('rpmFill');
    this.timeEl = $('statTime');
    this.distEl = $('statDist');
    this.topEl = $('statTop');
    this.routeEl = $('routeName');
    this.nitroFill = $('nitroFill');
    this.nitroWrap = $('nitroWrap');
    this.driftEl = $('driftScore');
    this.cameraEl = $('cameraMode');
    this.mapRoadEl = $('mapRoadName');
    this.mapTargetEl = $('mapTargetDistance');
    this.canvas = $('minimap');
    this.ctx = this.canvas.getContext('2d');
    this.bg = buildMapBackground();
    this.frame = 0;
    this.lastRouteName = '';
  }

  setMinimap(on) {
    $('minimapWrap').classList.toggle('hidden', !on);
  }

  update(v, stats) {
    this.speedEl.textContent = String(Math.round(v.speed * 3.6)).padStart(3, '0');
    this.gearEl.textContent = v.gear === -1 ? 'R' : v.gear === 0 ? 'N' : String(v.gear);
    this.rpmEl.textContent = String(Math.round(v.rpm));
    const pct = Math.min(100, Math.max(0, ((v.rpm - 900) / 6100) * 100));
    this.rpmFill.style.width = `${pct}%`;
    this.rpmFill.classList.toggle('redline', v.rpm > 6700);

    if (this.nitroFill) {
      this.nitroFill.style.width = `${Math.round((v.nitro ?? 0) * 100)}%`;
      this.nitroWrap.classList.toggle('active', !!v.nitroActive);
    }
    if (this.driftEl) {
      const chain = Math.round(v.driftChain || 0);
      this.driftEl.textContent = v.drifting
        ? `DRIFT +${chain}  ×${(1 + (v.driftCombo || 0)).toFixed(1)}`
        : `DRIFT ${Math.round(v.driftScore || 0)}`;
      this.driftEl.classList.toggle('live', !!v.drifting);
    }
    if (this.cameraEl && stats.camera) this.cameraEl.textContent = stats.camera;

    this.timeEl.textContent = formatTime(stats.time);
    this.distEl.textContent = `${(stats.dist / 1000).toFixed(2)} km`;
    this.topEl.textContent = `${Math.round(stats.top)} km/h`;

    this.frame++;
    if (this.frame % 10 === 0) {
      let name = 'OFF-ROAD';
      if (v.onRoad) {
        const n = nearestRoad(v.x, v.z);
        if (n) name = getRoutes()[n.s.route].name;
      }
      if (name !== this.lastRouteName) {
        this.routeEl.textContent = name;
        this.mapRoadEl.textContent = name;
        this.lastRouteName = name;
      }
      const distanceToGla = Math.hypot(GLA_TARGET.x - v.x, GLA_TARGET.z - v.z);
      this.mapTargetEl.textContent = `GLA → ${formatDistance(distanceToGla)}`;
    }

    this.drawMap(v);
  }

  drawTargetDirection(v, width, height) {
    const g = this.ctx;
    const dx = GLA_TARGET.x - v.x;
    const dz = GLA_TARGET.z - v.z;
    const mapScale = width / VIEW_M;
    const offsetX = dx * mapScale;
    const offsetY = dz * mapScale;
    const limitX = width / 2 - 22;
    const limitY = height / 2 - 22;
    const scale = Math.min(
      1,
      limitX / Math.max(Math.abs(offsetX), 0.001),
      limitY / Math.max(Math.abs(offsetY), 0.001)
    );
    const markerX = width / 2 + offsetX * scale;
    const markerY = height / 2 + offsetY * scale;
    const angle = Math.atan2(offsetY, offsetX) + Math.PI / 2;

    // A gold arrow stays at the map edge while GLA is outside the visible 320 m window.
    g.save();
    g.translate(markerX, markerY);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(-7, 7);
    g.lineTo(0, 4);
    g.lineTo(7, 7);
    g.closePath();
    g.fillStyle = '#ffd166';
    g.strokeStyle = '#15202a';
    g.lineWidth = 2;
    g.fill();
    g.stroke();
    g.restore();

    const labelWidth = 30;
    const labelHeight = 17;
    const labelX = Math.max(3, Math.min(width - labelWidth - 3, markerX - labelWidth / 2));
    const labelY = Math.max(3, Math.min(height - labelHeight - 3, markerY + (offsetY >= 0 ? -24 : 8)));
    g.fillStyle = 'rgba(8, 14, 27, 0.9)';
    g.fillRect(labelX, labelY, labelWidth, labelHeight);
    g.strokeStyle = '#ffd166';
    g.lineWidth = 1;
    g.strokeRect(labelX, labelY, labelWidth, labelHeight);
    g.fillStyle = '#fff4cf';
    g.font = '800 10px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('GLA', labelX + labelWidth / 2, labelY + labelHeight / 2);
  }

  drawMap(v) {
    const c = this.canvas;
    const g = this.ctx;
    const W = c.width;
    const H = c.height;
    const src = VIEW_M * PX_PER_M;
    const cx = (v.x + HALF_WORLD) * PX_PER_M;
    const cy = (v.z + HALF_WORLD) * PX_PER_M;
    const sx = Math.min(Math.max(cx - src / 2, 0), MAP_PX - src);
    const sy = Math.min(Math.max(cy - src / 2, 0), MAP_PX - src);

    g.clearRect(0, 0, W, H);
    g.drawImage(this.bg, sx, sy, src, src, 0, 0, W, H);

    // Campus landmark labels when the minimap window is over GLA.
    g.font = '700 9px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    for (const label of CAMPUS_MAP.labels || []) {
      const lx = GLA_CAMPUS_ORIGIN.x + label.point[0];
      const lz = GLA_CAMPUS_ORIGIN.z + label.point[1];
      if (Math.abs(lx - v.x) > VIEW_M / 2 || Math.abs(lz - v.z) > VIEW_M / 2) continue;
      const mx = ((lx + HALF_WORLD) * PX_PER_M - sx) / src * W;
      const my = ((lz + HALF_WORLD) * PX_PER_M - sy) / src * H;
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.arc(mx, my, 2.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,244,207,0.92)';
      g.fillText(label.name.replace('Academic Block ', 'AB-'), mx, my - 5);
    }

    // GLA destination arrow and the player's position share the same north-up map.
    this.drawTargetDirection(v, W, H);

    const px = ((cx - sx) / src) * W;
    const py = ((cy - sy) / src) * H;
    g.save();
    g.translate(px, py);
    g.rotate(-v.yaw);
    g.beginPath();
    g.moveTo(0, 13);
    g.lineTo(-8, -9);
    g.lineTo(8, -9);
    g.closePath();
    g.fillStyle = '#54a8ff';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.restore();
  }
}
