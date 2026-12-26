// Graphics presets and saved player options (stored in this browser only)
export const QUALITY = {
  low: { label: 'LOW', cap: 1, shadow: 0, fogNear: 170, fogFar: 900, traffic: 8, peds: 10 },
  medium: { label: 'MEDIUM', cap: 1.25, shadow: 1024, fogNear: 230, fogFar: 1200, traffic: 14, peds: 18 },
  high: { label: 'HIGH', cap: 1.6, shadow: 2048, fogNear: 260, fogFar: 1400, traffic: 20, peds: 26 },
  ultra: { label: 'ULTRA', cap: 2, shadow: 2048, fogNear: 300, fogFar: 1600, traffic: 26, peds: 34 }
};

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
