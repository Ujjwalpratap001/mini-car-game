import { getRoutes, getSamples, nearestRoad } from './roads.js';
import { LAKES, MOUNTAINS } from './terrain.js';
import { HALF_WORLD, WORLD_SIZE } from './config.js';

const $ = (id) => document.getElementById(id);
const MAP_PX = 1000;                  // resolution of the full-world map
const PX_PER_M = MAP_PX / WORLD_SIZE; // 0.5 px per metre
const VIEW_M = 320;                   // metres shown in the minimap

// Full-world map drawn once: terrain hints, lakes, mountains and roads
function buildMapBackground() {
  const c = document.createElement('canvas');
  c.width = MAP_PX;
  c.height = MAP_PX;
  const g = c.getContext('2d');
  const toPx = (x, z) => [(x + HALF_WORLD) * PX_PER_M, (z + HALF_WORLD) * PX_PER_M];

  g.fillStyle = '#3f6e3b';
  g.fillRect(0, 0, MAP_PX, MAP_PX);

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
  g.strokeStyle = '#d6dae0';
  g.lineWidth = 6;
  g.lineJoin = 'round';
  for (const r of getRoutes()) {
    g.beginPath();
    for (let k = 0; k < r.count; k++) {
      const s = samples[r.start + k];
      const [px, py] = toPx(s.x, s.z);
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    if (r.closed) g.closePath();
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
        this.lastRouteName = name;
      }
    }

    this.drawMap(v);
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

    // Player arrow at the car's position on the map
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
