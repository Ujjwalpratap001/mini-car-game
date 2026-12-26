import * as THREE from 'three';

// Procedural canvas textures: zero download, original art. Colour maps are
// sRGB; roughness/bump maps stay linear. Tiles are designed in world metres
// (asphalt tile = 8 m, concrete = 4 m, grass = 6 m) and road ribbons emit
// distance-based UVs so scale never drifts with road width.

const _texCache = new Map();
function memoTex(key, make) {
  if (!_texCache.has(key)) _texCache.set(key, make());
  return _texCache.get(key);
}
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTex(size, draw, { srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

function speckle(ctx, size, rand, count, colors, rMin, rMax, alpha = 1) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.35 + rand() * 0.65);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const r = rMin + rand() * (rMax - rMin);
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function blotches(ctx, size, rand, count, color, alpha, rMin, rMax) {
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rMin + rand() * (rMax - rMin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha * (0.5 + rand() * 0.5);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------- Asphalt (8 m tile) ----------------
function _asphaltMaps() {
  const rand = rng(7101);
  const map = canvasTex(1024, (ctx, S) => {
    ctx.fillStyle = '#484e57';
    ctx.fillRect(0, 0, S, S);
    // Large tonal variation: patches, repairs, oil darkening
    blotches(ctx, S, rand, 20, '#3a4048', 0.4, 90, 320);
    blotches(ctx, S, rand, 18, '#454b53', 0.4, 70, 240);
    blotches(ctx, S, rand, 8, '#2c3138', 0.35, 40, 130);
    // Aggregate speckle
    speckle(ctx, S, rand, 8250, ['#4a5058', '#525963', '#343942', '#454c55'], 0.6, 1.6, 0.55);
    speckle(ctx, S, rand, 1210, ['#6d757f', '#7d858f'], 0.5, 1.1, 0.32);
    // Tar seams / cracks
    ctx.strokeStyle = 'rgba(18,20,24,0.28)';
    for (let i = 0; i < 8; i++) {
      ctx.lineWidth = 1 + rand() * 2.5;
      ctx.beginPath();
      let x = rand() * S;
      let y = rand() * S;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rand() - 0.5) * 220;
        y += (rand() - 0.5) * 220;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Faint dust at tile edges reads as road-edge wear when tiled across width
    const edge = ctx.createLinearGradient(0, 0, S, 0);
    edge.addColorStop(0, 'rgba(146,132,104,0.20)');
    edge.addColorStop(0.12, 'rgba(146,132,104,0)');
    edge.addColorStop(0.88, 'rgba(146,132,104,0)');
    edge.addColorStop(1, 'rgba(146,132,104,0.20)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, S, S);
  });
  const rough = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, S, S);
    blotches(ctx, S, rand, 30, '#b9b9b9', 0.6, 50, 200);
    speckle(ctx, S, rand, 4950, ['#cfcfcf', '#f4f4f4', '#a8a8a8'], 0.6, 2, 0.8);
  }, { srgb: false });
  return { map, roughnessMap: rough, bumpMap: rough };
}

// ---------------- Concrete / paving (4 m tile) ----------------
function _concreteMaps(base = '#b8b2a4', joint = 'rgba(70,66,58,0.55)') {
  const rand = rng(4202);
  const map = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    blotches(ctx, S, rand, 20, '#9d9687', 0.4, 50, 190);
    blotches(ctx, S, rand, 12, '#cbc4b2', 0.4, 40, 150);
    speckle(ctx, S, rand, 6050, ['#a39c8c', '#c4bda9', '#8f8878', '#d4cdbb'], 0.5, 1.6, 0.8);
    // Expansion joints (1 m slabs)
    ctx.strokeStyle = joint;
    ctx.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo((S / 4) * i, 0); ctx.lineTo((S / 4) * i, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (S / 4) * i); ctx.lineTo(S, (S / 4) * i); ctx.stroke();
    }
  });
  return { map };
}

// ---------------- Grass (6 m tile) ----------------
function _grassMaps({ stripes = false, base = '#5a7f3e' } = {}) {
  const rand = rng(stripes ? 9907 : 3303);
  const map = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    if (stripes) {
      for (let i = 0; i < 6; i += 2) {
        ctx.fillStyle = 'rgba(255,255,220,0.10)';
        ctx.fillRect((S / 6) * i, 0, S / 6, S);
      }
    }
    blotches(ctx, S, rand, 20, '#4a6e34', 0.4, 50, 200);
    blotches(ctx, S, rand, 16, '#6d9448', 0.38, 40, 170);
    blotches(ctx, S, rand, 8, '#7a8a44', 0.35, 30, 110); // dry patches
    // Blade strokes
    for (let i = 0; i < 8000; i++) {
      const x = rand() * S;
      const y = rand() * S;
      ctx.strokeStyle = ['#54863c', '#679c46', '#3f7030', '#77aa50'][Math.floor(rand() * 4)];
      ctx.globalAlpha = 0.5 + rand() * 0.5;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 3, y - 2 - rand() * 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  return { map };
}

// Light neutral detail map multiplied over terrain vertex colours.
function _terrainDetailMap() {
  const rand = rng(5150);
  const map = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = '#d9dcd2';
    ctx.fillRect(0, 0, S, S);
    blotches(ctx, S, rand, 30, '#b9bfae', 0.5, 50, 210);
    blotches(ctx, S, rand, 20, '#eef0e6', 0.5, 40, 170);
    speckle(ctx, S, rand, 8800, ['#c2c8b6', '#e4e7da', '#aeb69e', '#f2f3ea'], 0.6, 2.2, 0.8);
  });
  map.repeat.set(260, 260);
  return map;
}

// ---------------- Dirt / gravel shoulder (4 m tile) ----------------
function _dirtMaps() {
  const rand = rng(6104);
  const map = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = '#8a7a5e';
    ctx.fillRect(0, 0, S, S);
    blotches(ctx, S, rand, 22, '#74644c', 0.5, 50, 200);
    blotches(ctx, S, rand, 14, '#9c8a68', 0.45, 40, 160);
    speckle(ctx, S, rand, 7700, ['#77684f', '#9a8767', '#66573f', '#ab9878', '#5d5040'], 0.7, 2.6, 0.9);
    speckle(ctx, S, rand, 495, ['#b3a284', '#c2b294'], 1.5, 4, 0.8); // stones
  });
  return { map };
}

// ---------------- Roof membrane (6 m tile) ----------------
function _roofMaps() {
  const rand = rng(2205);
  const map = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = '#6d7276';
    ctx.fillRect(0, 0, S, S);
    blotches(ctx, S, rand, 18, '#595f63', 0.5, 50, 200);
    blotches(ctx, S, rand, 10, '#7e8488', 0.4, 40, 150);
    speckle(ctx, S, rand, 4950, ['#62686c', '#7a8084', '#52585c'], 0.6, 1.8, 0.8);
    ctx.strokeStyle = 'rgba(40,44,48,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, (S / 4) * i); ctx.lineTo(S, (S / 4) * i); ctx.stroke();
    }
  });
  return { map };
}

// ---------------- Boundary wall (brick/stone courses) ----------------
function _wallMaps() {
  const rand = rng(8806);
  const map = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = '#cbbfa4';
    ctx.fillRect(0, 0, S, S);
    const rowH = 32;
    const colW = 96;
    for (let row = 0; row < S / rowH; row++) {
      const off = row % 2 ? colW / 2 : 0;
      for (let col = -1; col < S / colW + 1; col++) {
        const tone = 0.9 + rand() * 0.2;
        ctx.fillStyle = `rgb(${Math.round(203 * tone)},${Math.round(191 * tone)},${Math.round(164 * tone)})`;
        ctx.fillRect(col * colW + off + 2, row * rowH + 2, colW - 4, rowH - 4);
      }
    }
    speckle(ctx, S, rand, 3850, ['#b7a888', '#ddd0b4', '#a89878'], 0.6, 1.8, 0.7);
    blotches(ctx, S, rand, 10, '#8a7c60', 0.35, 40, 140);
  });
  return { map };
}

// ---------------- Facades ----------------
// One module = 4 floors x 4 window bays (~14 m x 14.4 m). Variants differ in
// wall tone, window size/rhythm, balcony slabs and ground-floor glazing.
function _facadeTexture(variant = 'academic') {
  const rand = rng({ academic: 101, hostel: 202, mess: 303, city: 404, residence: 505 }[variant] || 101);
  const palettes = {
    academic: { wall: '#e7dfcf', band: '#c9bda6', frame: '#b3a78f', glass: '#2c4a5e' },
    hostel: { wall: '#e3d5bd', band: '#b98a63', frame: '#a89a80', glass: '#33424e' },
    mess: { wall: '#eee6d6', band: '#a8b39a', frame: '#b3a78f', glass: '#2e4c55' },
    residence: { wall: '#e9e0d2', band: '#c4b49c', frame: '#b0a28a', glass: '#31485a' },
    city: { wall: '#9aa6b2', band: '#78848f', frame: '#5d6873', glass: '#1d3145' }
  };
  const p = palettes[variant] || palettes.academic;
  return canvasTex(512, (ctx, S) => {
    ctx.fillStyle = p.wall;
    ctx.fillRect(0, 0, S, S);
    // Weathering streaks + noise so walls are never flat
    speckle(ctx, S, rand, 3300, ['rgba(120,110,90,0.5)', 'rgba(255,252,244,0.6)'], 0.6, 2, 0.35);
    blotches(ctx, S, rand, 10, 'rgba(110,100,80,0.55)', 0.25, 40, 150);
    const floors = 4;
    const bays = 4;
    const fh = S / floors;
    const bw = S / bays;
    for (let row = 0; row < floors; row++) {
      const y = row * fh;
      // Slab band between floors
      ctx.fillStyle = p.band;
      ctx.fillRect(0, y + fh - 10, S, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, y + fh, S, 3);
      for (let col = 0; col < bays; col++) {
        const x = col * bw;
        const isGround = row === floors - 1;
        let wx = x + bw * 0.2;
        let wy = y + fh * 0.18;
        let ww = bw * 0.6;
        let wh = fh * 0.58;
        if (variant === 'hostel') { ww = bw * 0.46; wx = x + bw * 0.27; }
        if (variant === 'city') { ww = bw * 0.72; wh = fh * 0.68; wx = x + bw * 0.14; }
        if ((variant === 'mess') && isGround) { ww = bw * 0.8; wh = fh * 0.74; wx = x + bw * 0.1; wy = y + fh * 0.12; }
        // Frame + recess shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        ctx.fillStyle = p.frame;
        ctx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
        // Glass with sky reflection gradient + per-window variation
        const lit = rand();
        const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        if (variant === 'city' && lit > 0.78) {
          g.addColorStop(0, '#ffe2a0');
          g.addColorStop(1, '#c98f3d');
        } else {
          g.addColorStop(0, '#b9d6e4');
          g.addColorStop(0.35, '#5d8299');
          g.addColorStop(1, p.glass);
        }
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        // Mullions
        ctx.fillStyle = 'rgba(240,238,230,0.85)';
        ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
        // Curtain / blind variation
        if (rand() > 0.55) {
          ctx.fillStyle = `rgba(238,234,222,${0.25 + rand() * 0.4})`;
          ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * (0.25 + rand() * 0.4));
        }
        // AC unit under some windows
        if ((variant === 'hostel' || variant === 'academic') && rand() > 0.45) {
          ctx.fillStyle = '#c9cdd0';
          ctx.fillRect(wx + ww * 0.55, wy + wh + 6, ww * 0.4, 12);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(wx + ww * 0.55, wy + wh + 14, ww * 0.4, 3);
        }
        // Balcony slab + railing rhythm for hostels/residences
        if (variant === 'hostel' || variant === 'residence') {
          ctx.fillStyle = 'rgba(0,0,0,0.30)';
          ctx.fillRect(x + 8, y + fh - 26, bw - 16, 4);
          ctx.strokeStyle = 'rgba(70,72,70,0.8)';
          ctx.lineWidth = 2;
          for (let b = 0; b < 7; b++) {
            const bx = x + 12 + b * ((bw - 24) / 6);
            ctx.beginPath();
            ctx.moveTo(bx, y + fh - 52);
            ctx.lineTo(bx, y + fh - 26);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(x + 8, y + fh - 52);
          ctx.lineTo(x + bw - 8, y + fh - 52);
          ctx.stroke();
        }
      }
    }
    // Dirt / splash band at the base of the module (grounds the building)
    const dirt = ctx.createLinearGradient(0, S - 46, 0, S);
    dirt.addColorStop(0, 'rgba(90,80,60,0)');
    dirt.addColorStop(1, 'rgba(90,80,60,0.45)');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, S - 46, S, 46);
  }, { aniso: 4 });
}

// ---------------- Court surface ----------------
function _courtMaps(color = '#3e6e8e') {
  const rand = rng(7707);
  const map = canvasTex(512, (ctx, S) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, S, S);
    blotches(ctx, S, rand, 16, 'rgba(0,0,0,0.5)', 0.25, 50, 190);
    speckle(ctx, S, rand, 4950, ['rgba(255,255,255,0.5)', 'rgba(0,0,0,0.5)'], 0.6, 1.8, 0.3);
  });
  return { map };
}

// Radial gradient blob used for contact shadows (multiply-style dark decal).
let _blobTex = null;
export function contactShadowTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(10,14,8,0.55)');
  g.addColorStop(0.65, 'rgba(10,14,8,0.32)');
  g.addColorStop(1, 'rgba(10,14,8,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _blobTex = new THREE.CanvasTexture(c);
  return _blobTex;
}

export function contactShadowMaterial(opacity = 1) {
  return new THREE.MeshBasicMaterial({
    map: contactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3
  });
}

export function asphaltMaps(...args) { return memoTex('asphaltMaps:' + JSON.stringify(args), () => _asphaltMaps(...args)); }

export function concreteMaps(...args) { return memoTex('concreteMaps:' + JSON.stringify(args), () => _concreteMaps(...args)); }

export function grassMaps(...args) { return memoTex('grassMaps:' + JSON.stringify(args), () => _grassMaps(...args)); }

export function terrainDetailMap(...args) { return memoTex('terrainDetailMap:' + JSON.stringify(args), () => _terrainDetailMap(...args)); }

export function dirtMaps(...args) { return memoTex('dirtMaps:' + JSON.stringify(args), () => _dirtMaps(...args)); }

export function roofMaps(...args) { return memoTex('roofMaps:' + JSON.stringify(args), () => _roofMaps(...args)); }

export function wallMaps(...args) { return memoTex('wallMaps:' + JSON.stringify(args), () => _wallMaps(...args)); }

export function facadeTexture(...args) { return memoTex('facadeTexture:' + JSON.stringify(args), () => _facadeTexture(...args)); }

export function courtMaps(...args) { return memoTex('courtMaps:' + JSON.stringify(args), () => _courtMaps(...args)); }
