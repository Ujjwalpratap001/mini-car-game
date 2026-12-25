import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildWorld, TIME_OF_DAY } from './world.js';
import { buildCar, buildDashboard, syncCar } from './car.js';
import { Vehicle } from './physics.js';
import { ChaseCamera } from './camera.js';
import { createInput } from './input.js';
import { Hud } from './hud.js';
import { DrivingEffects } from './effects.js';
import { QUALITY, loadSettings, saveSettings } from './settings.js';
import { CAR_COLORS } from './config.js';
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

// Debug / screenshot mode: ?shot=gate|academic|hostel|grounds|delhi|highway|bridge|city|cockpit|menu
// Optional: &cam=0|1|2 &hud=0 &quality=low|medium|high &car=0..4 &tod=day|sunset|night
const SHOT_PARAMS = new URLSearchParams(window.location.search);
const SHOT_POSES = {
  gate: { x: 852, z: 30, yaw: Math.PI / 2 },
  academic: { x: 1002, z: 48, yaw: Math.PI - 0.12 },
  hostel: { x: 1348, z: -34, yaw: Math.PI + 0.25 },
  grounds: { x: 1462, z: 12, yaw: Math.PI / 2 },
  delhi: { x: 590, z: 16, yaw: Math.PI / 2 },
  highway: { x: -300, z: 414, yaw: Math.PI / 2 },
  bridge: { x: 300, z: -332, yaw: Math.PI / 2 },
  city: { x: -600, z: 328, yaw: Math.PI / 2 },
  cockpit: { x: 868, z: 30, yaw: Math.PI / 2, cam: 2 },
  menu: null
};
const SHOT = SHOT_PARAMS.get('shot');
if (SHOT && SHOT_PARAMS.get('quality') && QUALITY[SHOT_PARAMS.get('quality')]) {
  settings.quality = SHOT_PARAMS.get('quality');
}
if (SHOT && TIME_OF_DAY[SHOT_PARAMS.get('tod')]) settings.tod = SHOT_PARAMS.get('tod');
if (SHOT && SHOT_PARAMS.get('car') !== null) {
  const ci = Number(SHOT_PARAMS.get('car'));
  if (Number.isInteger(ci) && ci >= 0 && ci < CAR_COLORS.length) settings.car = ci;
}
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
let composer = null;
let sunDirVec = new THREE.Vector3(...TIME_OF_DAY.sunset.sunDir).normalize();
let lastInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 3000);
scene.add(camera);

const sun = new THREE.DirectionalLight(0xffc98a, 3.1);
const hemi = new THREE.HemisphereLight(0xbdd4f2, 0x5a5c3e, 0.8);
scene.add(hemi, sun, sun.target);
sun.shadow.camera.left = -95;
sun.shadow.camera.right = 95;
sun.shadow.camera.top = 95;
sun.shadow.camera.bottom = -95;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 420;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.035;

function createRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.14;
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
  // Bloom only on High: EffectComposer replaces canvas MSAA, so Low/Medium
  // (and phones) keep hardware AA and fake glow with emissive materials.
  if (name === 'high' && !composer) {
    try {
      const target = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
        type: THREE.HalfFloatType, samples: 4
      });
      composer = new EffectComposer(renderer, target);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.55, 0.86);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch (e) {
      composer = null;
    }
  }
  if (composer) composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  onResize();
  document.querySelectorAll('[data-quality]').forEach((b) =>
    b.classList.toggle('active', b.dataset.quality === name)
  );
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
}

function applyTimeOfDay(name) {
  const tod = world ? world.setTimeOfDay(name) : (TIME_OF_DAY[name] || TIME_OF_DAY.sunset);
  sun.color.set(tod.sun);
  sun.intensity = tod.sunIntensity;
  hemi.color.set(tod.hemiSky);
  hemi.groundColor.set(tod.hemiGround);
  hemi.intensity = tod.hemiIntensity;
  renderer.toneMappingExposure = tod.exposure;
  scene.environmentIntensity = tod.envIntensity;
  sunDirVec = new THREE.Vector3(...tod.sunDir).normalize();
  document.querySelectorAll('[data-tod]').forEach((b) =>
    b.classList.toggle('active', b.dataset.tod === name));
  return tod;
}

function setTimeOfDay(name) {
  if (!TIME_OF_DAY[name]) return;
  settings.tod = name;
  saveSettings(settings);
  applyTimeOfDay(name);
  toast(`TIME: ${TIME_OF_DAY[name].label}`);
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
      case 'tod': setTimeOfDay(el.dataset.tod); break;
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
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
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
  sun.position.copy(sun.target.position).addScaledVector(sunDirVec, 220);

  if (composer && settings.quality === 'high') composer.render();
  else renderer.render(scene, camera);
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
  // Environment reflections from a procedural sky (blue above, warm horizon,
  // green-brown ground, bright sun) so paint/glass/water reflect the world,
  // not a studio room.
  {
    const envScene = new THREE.Scene();
    const grad = new THREE.Mesh(
      new THREE.SphereGeometry(50, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `varying vec3 vP;
          void main(){
            float h = normalize(vP).y;
            vec3 col = mix(vec3(0.32,0.36,0.22), vec3(0.98,0.78,0.55), smoothstep(-0.4,0.05,h));
            col = mix(col, vec3(0.35,0.55,0.85), smoothstep(0.05,0.7,h));
            gl_FragColor = vec4(col, 1.0);
          }`
      })
    );
    envScene.add(grad);
    const envSun = new THREE.Mesh(
      new THREE.SphereGeometry(4, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff0d0 })
    );
    envSun.material.color.multiplyScalar(6);
    envSun.position.copy(sunDirVec).multiplyScalar(42);
    envScene.add(envSun);
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(envScene, 0.04).texture;
    pmremGenerator.dispose();
  }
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
  applyTimeOfDay(settings.tod || 'sunset');
  syncCarButtons();
  syncMinimapButton();
  syncTuningUI();
  bindTuning();
  bindUI();

  loader.classList.add('hidden');
  mode = 'menu';
  showScreen('menu');
  showPanel('main');
  if (SHOT && SHOT !== 'menu' && SHOT_POSES[SHOT]) {
    const pose = SHOT_POSES[SHOT];
    startRun();
    vehicle.reset(pose.x, pose.z, pose.yaw);
    const camParam = SHOT_PARAMS.get('cam');
    chase.mode = camParam !== null ? Math.min(2, Math.max(0, Number(camParam) || 0)) : (pose.cam ?? 0);
    chase.snap = true;
    if (SHOT_PARAMS.get('hud') === '0') {
      $('hud').classList.add('hidden');
    }
  }
  window.__vxReady = true;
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
