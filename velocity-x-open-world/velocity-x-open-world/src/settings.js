// Graphics presets and saved player options (stored in this browser only)
export const QUALITY = {
  low: { label: 'LOW', cap: 1, shadow: 0, fogNear: 180, fogFar: 950 },
  medium: { label: 'MEDIUM', cap: 1.25, shadow: 1024, fogNear: 230, fogFar: 1200 },
  high: { label: 'HIGH', cap: 1.75, shadow: 2048, fogNear: 260, fogFar: 1400 }
};

const KEY = 'velocityx-settings';
const DEFAULTS = { quality: 'medium', minimap: true, car: 0 };

export function loadSettings() {
  let saved = {};
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      saved = parsed;
    }
  } catch (e) {
    // Storage can be blocked or contain invalid JSON; fall back safely.
  }

  return {
    quality: Object.prototype.hasOwnProperty.call(QUALITY, saved.quality)
      ? saved.quality
      : DEFAULTS.quality,
    minimap: typeof saved.minimap === 'boolean' ? saved.minimap : DEFAULTS.minimap,
    car: Number.isInteger(saved.car) && saved.car >= 0 && saved.car < 4
      ? saved.car
      : DEFAULTS.car
  };
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch (e) {
    // Ignore: settings just won't persist
  }
}
