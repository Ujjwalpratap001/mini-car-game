// Keyboard and touch input. Keys are read with e.code so they work on any layout.
const BLOCKED = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const ACTION_KEYS = {
  KeyC: 'camera', KeyR: 'reset', Escape: 'pause', KeyM: 'map', KeyG: 'garage',
  KeyL: 'headlights', KeyH: 'horn', KeyT: 'time', KeyP: 'photo'
};

export function createInput() {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, hb: false };
  const actions = [];

  window.addEventListener('keydown', (e) => {
    if (BLOCKED.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (ACTION_KEYS[e.code]) actions.push(ACTION_KEYS[e.code]);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => clear());

  document.querySelectorAll('[data-touch]').forEach((el) => {
    const name = el.dataset.touch;
    const down = (e) => {
      e.preventDefault();
      if (el.setPointerCapture && !el.hasPointerCapture(e.pointerId)) {
        el.setPointerCapture(e.pointerId);
      }
      touch[name] = true;
      el.classList.add('active');
    };
    const up = () => {
      touch[name] = false;
      el.classList.remove('active');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('pointerleave', (e) => {
      if (!el.hasPointerCapture?.(e.pointerId)) up();
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  function clear() {
    keys.clear();
    for (const k of Object.keys(touch)) touch[k] = false;
    document.querySelectorAll('[data-touch].active').forEach((el) => el.classList.remove('active'));
  }

  const isDown = (...codes) => codes.some((c) => keys.has(c));

  return {
    read() {
      // Analog-ish steering from keys: full lock is smoothed in physics.
      return {
        throttle: isDown('KeyW', 'ArrowUp') || touch.gas ? 1 : 0,
        brake: isDown('KeyS', 'ArrowDown') || touch.brake ? 1 : 0,
        steer:
          (isDown('KeyD', 'ArrowRight') || touch.right ? 1 : 0) -
          (isDown('KeyA', 'ArrowLeft') || touch.left ? 1 : 0),
        handbrake: isDown('Space') || touch.hb
      };
    },
    takeActions() {
      const out = actions.splice(0, actions.length);
      return out;
    },
    // Backwards-compatible helpers
    takeCamera() { return 0; },
    takeReset() { return false; },
    takePause() { return false; },
    clear
  };
}
