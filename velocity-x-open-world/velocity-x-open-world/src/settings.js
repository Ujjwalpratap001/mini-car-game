// Graphics presets and saved player options (stored in this browser only).
// Retuned 2026-12-26 after lag on iPhone 14: lower default resolution and
// fog/cull distances, genuinely light LOW, adaptive quality steps back up
// when there is headroom. `cull` is the static-geometry draw distance.
export const QUALITY = {
  low: { label: 'LOW', cap: 0.9, shadow: 0, fogNear: 140, fogFar: 620, cull: 560, traffic: 6, peds: 8 },
  medium: { label: 'MEDIUM', cap: 1.15, shadow: 1024, fogNear: 190, fogFar: 880, cull: 800, traffic: 12, peds: 14 },
  high: { label: 'HIGH', cap: 1.5, shadow: 2048, fogNear: 240, fogFar: 1150, cull: 1020, traffic: 18, peds: 22 },
  ultra: { label: 'ULTRA', cap: 2, shadow: 2048, fogNear: 300, fogFar: 1450, cull: 1280, traffic: 26, peds: 34 }
};

// Touch phones/tablets get a lighter profile inside every preset: capped
// pixel ratio and shadow map, no bloom. Desktop keeps the full preset.
export function isMobileDevice() {
  try {
    return (navigator.maxTouchPoints > 0 &&
      Math.min(window.innerWidth, window.innerHeight) < 900) ||
      /iPhone|iPad|Android/i.test(navigator.userAgent || '');
  } catch (e) {
    return false;
  }
}

export function effectiveQuality(name, mobile) {
  const cfg = { ...(QUALITY[name] || QUALITY.medium) };
  if (mobile) {
    cfg.cap = Math.min(cfg.cap, name === 'ultra' ? 1.3 : name === 'high' ? 1.15 : 1.0);
    if (cfg.shadow > 0) cfg.shadow = Math.min(cfg.shadow, name === 'medium' ? 768 : 1024);
    cfg.cull = Math.min(cfg.cull, 820);
    cfg.fogFar = Math.min(cfg.fogFar, 900);
    cfg.traffic = Math.min(cfg.traffic, 12);
    cfg.peds = Math.min(cfg.peds, 14);
  }
  return cfg;
}

const KEY = 'velocityx-settings';
const DEFAULTS = { quality: 'medium', minimap: true, car: 0, tod: 'sunset', weather: 'clear' };
export const TIME_OF_DAY_KEYS = ['day', 'sunset', 'night', 'cycle'];
export const WEATHER_KEYS = ['clear', 'rain'];
export const TUNING_KEYS = ['acceleration', 'topSpeed', 'steering', 'drift', 'suspension', 'brake'];
export const DEFAULT_TUNING_SETTINGS = Object.fromEntries(TUNING_KEYS.map((k) => [k, 1]));
const CAR_ROSTER_VERSION = 2;
const CAR_COUNT = 6;
// Old roster (v1) indices -> new six-car roster
const OLD_CAR_MAP = [0, 2, 0, 1, 5];

export function loadSettings() {
  let saved = {};
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed;
  } catch (e) { /* fall back safely */ }

  let car = DEFAULTS.car;
  if (saved.carRosterVersion === CAR_ROSTER_VERSION &&
      Number.isInteger(saved.car) && saved.car >= 0 && saved.car < CAR_COUNT) {
    car = saved.car;
  } else if (saved.carRosterVersion === 1 && Number.isInteger(saved.car) && OLD_CAR_MAP[saved.car] !== undefined) {
    car = OLD_CAR_MAP[saved.car];
  }

  const colors = {};
  if (saved.colors && typeof saved.colors === 'object') {
    for (const [k, v] of Object.entries(saved.colors)) {
      if (Number.isInteger(v) && v >= 0 && v <= 0xffffff) colors[k] = v;
    }
  }

  return {
    quality: Object.prototype.hasOwnProperty.call(QUALITY, saved.quality) ? saved.quality : DEFAULTS.quality,
    minimap: typeof saved.minimap === 'boolean' ? saved.minimap : DEFAULTS.minimap,
    car,
    carRosterVersion: CAR_ROSTER_VERSION,
    colors,
    tod: TIME_OF_DAY_KEYS.includes(saved.tod) ? saved.tod : DEFAULTS.tod,
    weather: WEATHER_KEYS.includes(saved.weather) ? saved.weather : DEFAULTS.weather,
    audio: {
      volume: Number.isFinite(Number(saved.audio?.volume))
        ? Math.min(1, Math.max(0, Number(saved.audio.volume))) : 0.8,
      muted: saved.audio?.muted === true
    },
    tuning: Object.fromEntries(TUNING_KEYS.map((k) => {
      const v = Number(saved.tuning?.[k]);
      return [k, Number.isFinite(v) ? Math.min(1.6, Math.max(0.5, v)) : 1];
    }))
  };
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch (e) { /* settings just won't persist */ }
}
