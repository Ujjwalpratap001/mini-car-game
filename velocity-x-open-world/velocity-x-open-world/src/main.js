import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { buildCar, buildDashboard, syncCar } from './car.js';
import { Vehicle } from './physics.js';
import { ChaseCamera } from './camera.js';
import { createInput } from './input.js';
import { Hud } from './hud.js';
import { DrivingEffects } from './effects.js';
import { QUALITY, loadSettings, saveSettings } from './settings.js';
import { CAR_COLORS, SUN_DIR } from './config.js';
import { getSpawnPose, getResetPose, groundHeight } from './roads.js';

const $ = (id) => document.getElementById(id);

// ---------------- Renderer and scene ----------------
function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

const settings = loadSettings();
let mode = 'loading'; // loading | menu | playing | paused
let settingsReturn = 'menu';
let runTime = 0;
let runDist = 0;
let topSpeed = 0;
let worldTime = 0;
let last = 0;
let toastTimer = 0;

let renderer;
let world;
let car;
let dash;
let vehicle;
let chase;
let input;
let hud;
let effects;
let lastInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 3000);
scene.add(camera);

const sun = new THREE.DirectionalLight(0xffdfae, 2.9); // warm late-afternoon sun
const hemi = new THREE.HemisphereLight(0xd6ecff, 0x56643a, 1.5);
scene.add(hemi, sun, sun.target);
sun.shadow.camera.left = -110;
sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110;
sun.shadow.camera.bottom = -110;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 420;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.035;

function createRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  $('game').prepend(r.domElement);
  return r;
}

function applyQuality(name) {
  const cfg = QUALITY[name] || QUALITY.medium;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg.cap));
  renderer.shadowMap.enabled = cfg.shadow > 0;
  sun.castShadow = cfg.shadow > 0;
  if (cfg.shadow > 0) {
    sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  if (scene.fog) {
    scene.fog.near = cfg.fogNear;
    scene.fog.far = cfg.fogFar;
  }
  onResize();
  document.querySelectorAll('[data-quality]').forEach((b) =>
    b.classList.toggle('active', b.dataset.quality === name)
  );
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ---------------- Screens and UI ----------------
function showScreen(name) {
  ['menu', 'pause', 'settings'].forEach((id) => $(id).classList.toggle('hidden', id !== name));
}

function showPanel(name) {
  document.querySelectorAll('[data-panel]').forEach((s) =>
    s.classList.toggle('hidden', s.dataset.panel !== name)
  );
}

function syncHud() {
  $('hud').classList.toggle('hidden', mode === 'menu' || mode === 'loading');
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1600);
}

function syncCarButtons() {
  document.querySelectorAll('[data-car]').forEach((b) =>
    b.classList.toggle('active', Number(b.dataset.car) === settings.car)
  );
}

function syncTuningUI() {
  document.querySelectorAll('[data-tuning]').forEach((el) => {
    const value = settings.tuning?.[el.dataset.tuning] ?? 1;
    el.value = String(value);
    const label = document.querySelector(`[data-tuning-value="${el.dataset.tuning}"]`);
    if (label) label.textContent = `${value.toFixed(2)}×`;
  });
}

function bindTuning() {
  document.querySelectorAll('[data-tuning]').forEach((el) => {
    el.addEventListener('input', () => {
      const value = Number(el.value);
      if (!Number.isFinite(value)) return;
      settings.tuning = { ...(settings.tuning || {}), [el.dataset.tuning]: value };
      saveSettings(settings);
      if (vehicle) vehicle.setTuning(settings.tuning);
      const label = document.querySelector(`[data-tuning-value="${el.dataset.tuning}"]`);
      if (label) label.textContent = `${value.toFixed(2)}×`;
    });
  });
}

function syncMinimapButton() {
  $('minimapToggle').textContent = settings.minimap ? 'ON' : 'OFF';
}

// ---------------- Game flow ----------------
function respawn() {
  const p = getSpawnPose();
  vehicle.reset(p.x, p.z, p.yaw);
  chase.snap = true;
}

function startRun() {
  respawn();
  runTime = 0;
  runDist = 0;
  topSpeed = 0;
  mode = 'playing';
  showScreen(null);
  syncHud();
  toast('ENGINE STARTED');
}

function restartRun() {
  startRun();
}

function pause() {
  if (mode !== 'playing') return;
  mode = 'paused';
  input.clear();
  showScreen('pause');
}

function resume() {
  if (mode !== 'paused') return;
  mode = 'playing';
  showScreen(null);
}

function togglePause() {
  if (mode === 'playing') pause();
  else if (mode === 'paused') resume();
}

function toMenu() {
  mode = 'menu';
  input.clear();
  syncHud();
  showScreen('menu');
  showPanel('main');
}

function resetToRoad() {
  const p = getResetPose(vehicle.x, vehicle.z);
  vehicle.reset(p.x, p.z, p.yaw);
  chase.snap = true;
  toast('CAR RESET TO ROAD');
}

function openSettings(from) {
  if (from === 'pause') pause();
  settingsReturn = from;
  showScreen('settings');
}

function closeSettings() {
  if (settingsReturn === 'pause' && mode === 'paused') {
    showScreen('pause');
  } else {
    showScreen('menu');
    showPanel('main');
  }
}

function setQuality(name) {
  settings.quality = name;
  saveSettings(settings);
  applyQuality(name);
  toast(`GRAPHICS: ${QUALITY[name].label}`);
}

function toggleMinimap() {
  settings.minimap = !settings.minimap;
  saveSettings(settings);
  hud.setMinimap(settings.minimap);
  syncMinimapButton();
}

function disposeCarModel(model) {
  const geometries = new Set();
  const materials = new Set();
  model.root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        materials.add(material);
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

function chooseCar(index) {
  if (!Number.isInteger(index) || index < 0 || index >= CAR_COLORS.length) return;
  settings.car = index;
  saveSettings(settings);
  scene.remove(car.root);
  disposeCarModel(car);
  car = buildCar(CAR_COLORS[index].color, CAR_COLORS[index].type);
  scene.add(car.root);
  syncCarButtons();
  toast(CAR_COLORS[index].name);
}

function bindUI() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    switch (el.dataset.action) {
      case 'play': startRun(); break;
      case 'show-panel': showPanel(el.dataset.panelTarget); break;
      case 'settings': openSettings(el.dataset.from || 'menu'); break;
      case 'settings-back': closeSettings(); break;
      case 'resume': resume(); break;
      case 'restart': restartRun(); break;
      case 'to-menu': toMenu(); break;
      case 'pause': togglePause(); break;
      case 'camera': if (mode === 'playing') toast(`VIEW: ${chase.cycle()}`); break;
      case 'reset': if (mode === 'playing') resetToRoad(); break;
      case 'quality': setQuality(el.dataset.quality); break;
      case 'minimap': toggleMinimap(); break;
      case 'car': chooseCar(Number(el.dataset.car)); break;
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
}

// ---------------- Main loop ----------------
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  worldTime += dt;

  if (input.takePause()) togglePause();
  const camPresses = input.takeCamera();
  const resetPressed = input.takeReset();

  if (mode === 'playing') {
    if (resetPressed) resetToRoad();
    if (camPresses > 0) {
      let name = chase.current.name;
      for (let i = 0; i < camPresses; i++) name = chase.cycle();
      toast(`VIEW: ${name}`);
    }

    lastInput = input.read();
    vehicle.update(lastInput, dt);
    runTime += dt;
    runDist += vehicle.speed * dt;
    topSpeed = Math.max(topSpeed, vehicle.speed * 3.6);
    hud.update(vehicle, { time: runTime, dist: runDist, top: topSpeed, camera: chase.current.name });
    const speedLines = $('speedLines');
    if (speedLines) {
      const intensity = Math.max(0, Math.min(0.85,
        (vehicle.speed - 42) / 55 + (vehicle.nitroActive ? 0.35 : 0)));
      speedLines.style.opacity = String(intensity);
    }
  }

  world.update(worldTime, dt, camera.position);
  if (effects && mode === 'playing') effects.update(vehicle, dt, car.exhausts);

  const cockpit = chase.current.cockpit === true;
  syncCar(car, vehicle, dt, cockpit, lastInput);
  dash.visible = cockpit;
  chase.update(vehicle, dt, groundHeight);

  // Sun and its shadow box follow the car
  sun.target.position.set(vehicle.x, 0, vehicle.z);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 220);

  renderer.render(scene, camera);
}

// ---------------- Boot ----------------
async function boot() {
  const loader = $('loader');
  if (!supportsWebGL()) {
    loader.classList.add('hidden');
    $('error').classList.remove('hidden');
    return;
  }

  renderer = createRenderer();
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  pmremGenerator.dispose();
  scene.environmentIntensity = 0.55;

  world = await buildWorld(scene, (p, msg) => {
    $('loadBar').style.width = `${Math.round(p * 100)}%`;
    $('loadText').textContent = msg;
  });

  car = buildCar(CAR_COLORS[settings.car].color, CAR_COLORS[settings.car].type);
  scene.add(car.root);
  dash = buildDashboard();
  dash.visible = false;
  camera.add(dash);

  vehicle = new Vehicle(settings.tuning);
  effects = new DrivingEffects(scene);
  chase = new ChaseCamera(camera);
  respawn();
  input = createInput();
  hud = new Hud();
  hud.setMinimap(settings.minimap);

  applyQuality(settings.quality);
  syncCarButtons();
  syncMinimapButton();
  syncTuningUI();
  bindTuning();
  bindUI();

  loader.classList.add('hidden');
  mode = 'menu';
  showScreen('menu');
  showPanel('main');
  last = performance.now();
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error(err);
  $('loader').classList.add('hidden');
  const el = $('error');
  el.querySelector('p').textContent = `Something went wrong while loading: ${err.message}`;
  el.classList.remove('hidden');
});
