// Keyboard and touch input. Keys are read with e.code so they work on any keyboard layout.
const BLOCKED = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export function createInput() {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, hb: false, nitro: false };
  let camReq = 0;
  let resetReq = false;
  let pauseReq = false;

  window.addEventListener('keydown', (e) => {
    if (BLOCKED.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyC') camReq++;
    if (e.code === 'KeyR') resetReq = true;
    if (e.code === 'Escape') pauseReq = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => clear());

  // Touch buttons: data-touch="left|right|gas|brake|hb|nitro"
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
      return {
        throttle: isDown('KeyW', 'ArrowUp') || touch.gas ? 1 : 0,
        brake: isDown('KeyS', 'ArrowDown') || touch.brake ? 1 : 0,
        steer:
          (isDown('KeyD', 'ArrowRight') || touch.right ? 1 : 0) -
          (isDown('KeyA', 'ArrowLeft') || touch.left ? 1 : 0),
        handbrake: isDown('Space') || touch.hb,
        nitro: isDown('ShiftLeft', 'ShiftRight') || touch.nitro
      };
    },
    // Number of camera presses since the last frame (so fast double-taps both count)
    takeCamera() {
      const v = camReq;
      camReq = 0;
      return v;
    },
    takeReset() {
      const v = resetReq;
      resetReq = false;
      return v;
    },
    takePause() {
      const v = pauseReq;
      pauseReq = false;
      return v;
    },
    clear
  };
}
