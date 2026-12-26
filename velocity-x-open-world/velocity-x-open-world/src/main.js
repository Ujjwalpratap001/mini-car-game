import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { optimizeStaticScene, mergeGroupStatic, buildCullList, updateCullList } from './perf.js';
import { buildWorld, TIME_OF_DAY } from './world.js';
import { buildCar, buildDashboard, syncCar } from './car.js';
import { Vehicle } from './physics.js';
import { ChaseCamera } from './camera.js';
import { createInput } from './input.js';
import { Hud } from './hud.js';
import { DrivingEffects } from './effects.js';
import { GameAudio } from './audio.js';
import { QUALITY, loadSettings, saveSettings, isMobileDevice, effectiveQuality } from './settings.js';
import { CARS, PLACES } from './config.js';
import { getSpawnPose, getResetPose, groundHeight, drivingHeight } from './roads.js';

const $ = (id) => document.getElementById(id);
const settings = loadSettings();
const IS_MOBILE = isMobileDevice();
const qualityCfg = () => effectiveQuality(settings.quality, IS_MOBILE);

// Debug / screenshot mode:
// ?shot=gate|academic|hostel|grounds|delhi|highway|bridge|city|palm|village|lake|summit|fuel|cockpit|menu|garage|map
// Optional: &cam=0|1|2 &hud=0 &quality=low|medium|high|ultra &car=0..5 &tod=day|sunset|night|cycle &weather=rain
const SHOT_PARAMS = new URLSearchParams(window.location.search);
const SHOT_POSES = {
  gate: { x: 852, z: 30, yaw: Math.PI / 2 },
  academic: { x: 1002, z: 48, yaw: Math.PI - 0.12 },
  hostel: { x: 1348, z: -34, yaw: Math.PI + 0.25 },
  grounds: { x: 1462, z: 12, yaw: Math.PI / 2 },
  delhi: { x: 590, z: 16, yaw: Math.PI / 2 },
  highway: { x: -300, z: 414, yaw: Math.PI / 2 },
  bridge: { x: 300, z: -332, yaw: Math.PI / 2 },
  city: { x: -486, z: 322, yaw: 1.69 },
  palm: { x: -512, z: 545, yaw: -1.57 },
  village: { x: -592, z: 182, yaw: 2.2 },
  lake: { x: -85, z: 244, yaw: 0.25 },
  summit: { x: 535, z: 692, yaw: 1.64 },
  fuel: { x: 468, z: 30, yaw: Math.PI / 2 },
  cockpit: { x: 868, z: 30, yaw: Math.PI / 2, cam: 2 },
  ramp: { x: -594, z: 438, yaw: Math.PI / 2 },
  cityloop: { x: -716, z: 430, yaw: Math.PI },
  villagecentre: { x: -610, z: 176, yaw: 1.95 },
  menu: null, garage: null, map: null
};
const SHOT = SHOT_PARAMS.get('shot');
if (SHOT && QUALITY[SHOT_PARAMS.get('quality')]) settings.quality = SHOT_PARAMS.get('quality');
if (SHOT && TIME_OF_DAY[SHOT_PARAMS.get('tod')]) settings.tod = SHOT_PARAMS.get('tod');
if (SHOT && SHOT_PARAMS.get('weather')) settings.weather = SHOT_PARAMS.get('weather');
if (SHOT && SHOT_PARAMS.get('car') !== null) {
  const ci = Number(SHOT_PARAMS.get('car'));
  if (Number.isInteger(ci) && ci >= 0 && ci < CARS.length) settings.car = ci;
}

let mode = 'loading'; // loading | menu | garage | map | playing | paused | settings
let returnTo = 'menu';
let settingsReturn = 'menu';
let runDist = 0;
let worldTime = 0;
let last = 0;
let toastTimer = 0;
let placeTimer = 0;
let cycleTime = 0.32; // start near sunset in cycle mode
let paletteTimer = 0;
let shadowDirty = true;
let darkness = 0.35;
let headlightManual = null; // null = auto
let orbitYaw = 0.7;
let showcaseSnap = true;
let orbitPitch = 0.32;
let orbitAuto = true;
let doorOpen = 0;
let lastImpact = 0;
const discoveredAt = new Map();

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
const audio = new GameAudio();
let sunDirVec = new THREE.Vector3(...TIME_OF_DAY.sunset.sunDir).normalize();
let lastInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 3200);
scene.add(camera);

const sun = new THREE.DirectionalLight(0xffc98a, 3.1);
const hemi = new THREE.HemisphereLight(0xbdd4f2, 0x5a5c3e, 0.8);
scene.add(hemi, sun, sun.target);
sun.shadow.camera.left = -110;
sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110;
sun.shadow.camera.bottom = -110;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 460;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.035;

// Player headlight beam (single spotlight, follows the car)
const headlight = new THREE.SpotLight(0xffe9b8, 0, 95, 0.46, 0.55, 1.1);
scene.add(headlight, headlight.target);

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

function createRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.14;
  r.shadowMap.enabled = true;
  r.shadowMap.type = IS_MOBILE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  $('game').prepend(r.domElement);
  return r;
}

// Adaptive quality: if the frame rate sags, step resolution/shadows down
// (and back up when there is headroom) so driving stays smooth on any device.
let adaptLevel = 0;
let fpsEma = 60;
let adaptCooldown = 0;
let frameTimeAcc = 0;
let frameCount = 0;
let goodTime = 0;
const ADAPT_SCALES = [1, 0.85, 0.7, 0.55];
function applyAdaptive() {
  const cfg = qualityCfg();
  const scale = ADAPT_SCALES[adaptLevel];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg.cap) * scale);
  if (composer) composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * scale);
  sun.castShadow = cfg.shadow > 0 && adaptLevel < 3;
  renderer.shadowMap.needsUpdate = true;
  onResize();
}
function adaptTick(dt) {
  if (dt <= 0 || mode === 'loading') return;
  fpsEma += (1 / Math.max(dt, 1 / 240) - fpsEma) * 0.05;
  frameTimeAcc += Math.min(dt, 0.1);
  frameCount++;
  adaptCooldown -= dt;
  // Judge on a 0.5 s window of real frame times, not a slow EMA, so a
  // laggy phone steps down within a second instead of after several.
  if (frameTimeAcc < 0.5) return;
  const avgMs = (frameTimeAcc / frameCount) * 1000;
  frameTimeAcc = 0;
  frameCount = 0;
  if (adaptCooldown > 0) return;
  if (avgMs > 19 && adaptLevel < 3) {
    adaptLevel++;
    adaptCooldown = 1.2;
    goodTime = 0;
    applyAdaptive();
  } else if (avgMs < 12.5 && adaptLevel > 0) {
    goodTime += 0.5;
    if (goodTime >= 8) { // only step back up after sustained headroom
      adaptLevel--;
      adaptCooldown = 4;
      goodTime = 0;
      applyAdaptive();
    }
  } else {
    goodTime = 0;
  }
}

function applyQuality(name) {
  const cfg = effectiveQuality(name, IS_MOBILE);
  adaptLevel = 0;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg.cap));
  renderer.shadowMap.enabled = cfg.shadow > 0;
  sun.castShadow = cfg.shadow > 0;
  if (cfg.shadow > 0) {
    sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    const box = name === 'high' || name === 'ultra' ? 110 : 78;
    sun.shadow.camera.left = -box;
    sun.shadow.camera.right = box;
    sun.shadow.camera.top = box;
    sun.shadow.camera.bottom = -box;
    sun.shadow.camera.updateProjectionMatrix();
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  if (scene.fog) {
    scene.fog.near = cfg.fogNear;
    scene.fog.far = cfg.fogFar;
  }
  if ((name === 'ultra' || (name === 'high' && !IS_MOBILE)) && !composer) {
    try {
      const target = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
        type: THREE.HalfFloatType, samples: 4
      });
      composer = new EffectComposer(renderer, target);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight), 0.3, 0.55, 0.86);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch (e) {
      composer = null;
    }
  }
  if (composer) composer.setPixelRatio(Math.min(window.devicePixelRatio, IS_MOBILE ? 1.15 : 1.5));
  if (world?.living) world.living.setCounts(cfg.traffic, cfg.peds);
  onResize();
  document.querySelectorAll('[data-quality]').forEach((b) =>
    b.classList.toggle('active', b.dataset.quality === name));
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
}

// ---------- Time of day (presets + smooth cycle) ----------
const CYCLE_KEYS = [
  { at: 0.0, tod: 'day' }, { at: 0.34, tod: 'sunset' },
  { at: 0.52, tod: 'night' }, { at: 0.86, tod: 'night' },
  { at: 0.96, tod: 'sunset' }, { at: 1.0, tod: 'day' }
];
function blendPalette(a, b, t) {
  const mixColor = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t);
  const mix = (x, y) => x + (y - x) * t;
  const dirA = new THREE.Vector3(...a.sunDir);
  const dirB = new THREE.Vector3(...b.sunDir);
  const dir = dirA.lerp(dirB, t).normalize();
  return {
    skyTop: mixColor(a.skyTop, b.skyTop), skyMid: mixColor(a.skyMid, b.skyMid),
    horizon: mixColor(a.horizon, b.horizon), sun: mixColor(a.sun, b.sun),
    sunIntensity: mix(a.sunIntensity, b.sunIntensity),
    hemiSky: mixColor(a.hemiSky, b.hemiSky), hemiGround: mixColor(a.hemiGround, b.hemiGround),
    hemiIntensity: mix(a.hemiIntensity, b.hemiIntensity),
    exposure: mix(a.exposure, b.exposure), envIntensity: mix(a.envIntensity, b.envIntensity),
    fog: mixColor(a.fog, b.fog), cloud: mixColor(a.cloud, b.cloud),
    sunDir: [dir.x, dir.y, dir.z],
    stars: mix(a.stars ?? 0, b.stars ?? 0), darkness: mix(a.darkness ?? 0, b.darkness ?? 0)
  };
}
function currentPalette() {
  if (settings.tod !== 'cycle') return TIME_OF_DAY[settings.tod] || TIME_OF_DAY.sunset;
  for (let i = 0; i < CYCLE_KEYS.length - 1; i++) {
    const a = CYCLE_KEYS[i];
    const b = CYCLE_KEYS[i + 1];
    if (cycleTime >= a.at && cycleTime <= b.at) {
      const t = (cycleTime - a.at) / Math.max(0.0001, b.at - a.at);
      const smooth = t * t * (3 - 2 * t);
      return blendPalette(TIME_OF_DAY[a.tod], TIME_OF_DAY[b.tod], smooth);
    }
  }
  return TIME_OF_DAY.sunset;
}
function applyPalette(palette) {
  if (world) world.applyPalette(palette);
  sun.color.set(palette.sun);
  sun.intensity = palette.sunIntensity;
  hemi.color.set(palette.hemiSky);
  hemi.groundColor.set(palette.hemiGround);
  hemi.intensity = palette.hemiIntensity;
  renderer.toneMappingExposure = palette.exposure;
  scene.environmentIntensity = palette.envIntensity;
  sunDirVec = new THREE.Vector3(...palette.sunDir).normalize();
  darkness = palette.darkness ?? 0;
}
function setTimeOfDay(name) {
  if (!['day', 'sunset', 'night', 'cycle'].includes(name)) return;
  settings.tod = name;
  saveSettings(settings);
  applyPalette(currentPalette());
  syncTodButtons();
  toast(`TIME: ${name.toUpperCase()}`);
}
function syncTodButtons() {
  document.querySelectorAll('[data-tod]').forEach((b) =>
    b.classList.toggle('active', b.dataset.tod === settings.tod));
}
function syncWeatherButtons() {
  document.querySelectorAll('[data-weather]').forEach((b) =>
    b.classList.toggle('active', b.dataset.weather === settings.weather));
}

// ---------- Screens ----------
function showScreen(name) {
  shadowDirty = true;
  ['menu', 'pause', 'settings', 'garage', 'mapScreen'].forEach((id) =>
    $(id).classList.toggle('hidden', id !== name));
}
function showPanel(name) {
  document.querySelectorAll('[data-panel]').forEach((s) =>
    s.classList.toggle('hidden', s.dataset.panel !== name));
}
function syncHud() {
  $('hud').classList.toggle('hidden', !(mode === 'playing' || mode === 'paused'));
}
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
}
function placeToast(place) {
  const el = $('placeToast');
  el.innerHTML = `<small>DISCOVERED</small>${place.icon} ${place.name.toUpperCase()}`;
  el.classList.remove('hidden');
  clearTimeout(placeTimer);
  placeTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

// ---------- Cars / garage ----------
const PAINTS = [0x1479ed, 0xe03a4d, 0xf2c230, 0xf2f4f7, 0x2a2e38, 0x24586b, 0x1f7a4d, 0x777b7e, 0x7a4a8f, 0xff8a5c];
function carColor(index) {
  const spec = CARS[index];
  return settings.colors?.[spec.id] ?? spec.color;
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
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}
function buildCurrentCar() {
  const spec = CARS[settings.car];
  if (car) {
    scene.remove(car.root);
    disposeCarModel(car);
  }
  car = buildCar(carColor(settings.car), spec.type, spec.accent);
  // Batch the car's ~100 small meshes by material (wheels/doors stay live).
  const animated = new Set([
    ...(car.wheels || []).map((w) => w.pivot),
    ...(car.doors || []).map((d) => d.hinge)
  ]);
  if (car.tilt) mergeGroupStatic(car.tilt, animated);
  for (const w of car.wheels || []) if (w.spin) mergeGroupStatic(w.spin);
  scene.add(car.root);
  shadowDirty = true;
  if (vehicle) vehicle.setSpec(spec.physics);
  audio.setCarSound(spec.sound);
  doorOpen = 0;
  if (car.setDoors) car.setDoors(0);
  $('menuCarName').textContent = spec.name;
  syncGarageUI();
}
function chooseCar(index, announce = true) {
  if (!Number.isInteger(index) || index < 0 || index >= CARS.length) return;
  settings.car = index;
  saveSettings(settings);
  buildCurrentCar();
  if (announce) toast(CARS[index].name);
}
function syncGarageUI() {
  const spec = CARS[settings.car];
  $('garageCarName').textContent = spec.name;
  $('garageCarClass').textContent = `${spec.klass} · ${spec.engineLabel}`;
  $('garageCarDesc').textContent = spec.desc;
  const labels = { speed: 'SPEED', accel: 'ACCEL', handling: 'HANDLING', braking: 'BRAKING', offroad: 'OFF-ROAD' };
  $('garageStats').innerHTML = Object.entries(spec.stats).map(([key, value]) => `
    <div class="stat-bar"><span>${labels[key]}<b>${value}</b></span>
    <div class="track"><div class="fill" style="width:${value}%"></div></div></div>`).join('');
  $('garageSwatches').innerHTML = PAINTS.map((c) => {
    const hex = `#${c.toString(16).padStart(6, '0')}`;
    const active = carColor(settings.car) === c ? ' active' : '';
    return `<button class="swatch${active}" data-action="paint" data-color="${c}" style="background:${hex}" aria-label="Paint ${hex}"></button>`;
  }).join('');
  $('garageDots').innerHTML = CARS.map((c, i) =>
    `<button data-action="car" data-car="${i}" class="${i === settings.car ? 'active' : ''}" aria-label="${c.name}"></button>`).join('');
}
function setPaint(color) {
  const spec = CARS[settings.car];
  settings.colors = { ...(settings.colors || {}), [spec.id]: color };
  saveSettings(settings);
  if (car.paint) car.paint.color.set(color);
  syncGarageUI();
}

// Showcase pose: Palm Avenue at golden hour, car angled to camera
const SHOWCASE = { x: 852, z: 30, yaw: Math.PI / 2 + 0.45 }; // GLA gate plaza, flat + landmark backdrop
function showcasePose() {
  vehicle.reset(SHOWCASE.x, SHOWCASE.z, SHOWCASE.yaw);
  vehicle.groundY = drivingHeight(SHOWCASE.x, SHOWCASE.z) + 0.22; // on the showroom platform
  orbitYaw = -2.0; // west of the car, looking east: GLA gate as backdrop
  orbitPitch = 0.24;
  orbitAuto = true;
  showcaseSnap = true;
}

// Showroom platform shown only in menu/garage: polished disc, gold ring,
// light pillars. Hidden while driving so the gate plaza stays natural.
let showroom = null;
function buildShowroom() {
  const g = new THREE.Group();
  const y = drivingHeight(SHOWCASE.x, SHOWCASE.z);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(7.4, 7.7, 0.22, 48),
    new THREE.MeshStandardMaterial({ color: 0x1a212c, metalness: 0.55, roughness: 0.24, envMapIntensity: 1.2 }));
  disc.position.set(SHOWCASE.x, y + 0.11, SHOWCASE.z);
  disc.receiveShadow = true;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(7.15, 0.06, 8, 64).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf2c230, emissive: 0xf2c230, emissiveIntensity: 1.6 }));
  ring.position.set(SHOWCASE.x, y + 0.24, SHOWCASE.z);
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.6, 0.035, 8, 56).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x54a8ff, emissive: 0x54a8ff, emissiveIntensity: 1.2 }));
  innerRing.position.set(SHOWCASE.x, y + 0.24, SHOWCASE.z);
  g.add(disc, ring, innerRing);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x232b36, metalness: 0.7, roughness: 0.35 });
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffe2a8, emissiveIntensity: 2.2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    const px = SHOWCASE.x + Math.sin(a) * 14.2;
    const pz = SHOWCASE.z + Math.cos(a) * 14.2;
    const py = groundHeight(px, pz);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.6, 0.32), pillarMat);
    pillar.position.set(px, py + 2.8, pz);
    pillar.castShadow = true;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 5.0, 0.09), stripMat);
    strip.position.set(SHOWCASE.x + Math.sin(a) * 13.98, py + 2.8, SHOWCASE.z + Math.cos(a) * 13.98);
    g.add(pillar, strip);
  }
  scene.add(g);
  return g;
}

// ---------- Game flow ----------
function respawn() {
  const p = getSpawnPose();
  vehicle.reset(p.x, p.z, p.yaw);
  chase.snap = true;
}
function startDrive(fromGarage = false) {
  audio.ensure();
  if (!fromGarage || returnTo === 'menu') {
    respawn();
    runDist = 0;
  }
  mode = 'playing';
  showScreen(null);
  syncHud();
  chase.snap = true;
  audio.startEngine();
  toast('FREE ROAM · EXPLORE ANYWHERE');
}
function pause() {
  if (mode !== 'playing') return;
  mode = 'paused';
  input.clear();
  showScreen('pause');
  syncHud();
}
function resume() {
  if (mode !== 'paused') return;
  mode = 'playing';
  showScreen(null);
  syncHud();
}
function toMenu() {
  mode = 'menu';
  input.clear();
  showcasePose();
  showScreen('menu');
  showPanel('main');
  syncHud();
}
function openGarage(from) {
  returnTo = from === 'hud' || from === 'pause' ? 'playing' : 'menu';
  if (returnTo === 'menu') showcasePose();
  mode = 'garage';
  input.clear();
  showScreen('garage');
  syncHud();
  syncGarageUI();
  orbitAuto = true;
}
function closeGarage(drive) {
  if (drive) {
    startDrive(true);
    return;
  }
  if (returnTo === 'playing') {
    mode = 'playing';
    showScreen(null);
  } else {
    mode = 'menu';
    showScreen('menu');
    showPanel('main');
  }
  syncHud();
  if (car.setDoors) car.setDoors(0);
  doorOpen = 0;
}
function openMap(from) {
  returnTo = from === 'hud' || from === 'pause' ? 'playing' : 'menu';
  mode = 'map';
  input.clear();
  showScreen('mapScreen');
  syncHud();
  syncPlaceList();
}
function closeMap() {
  if (returnTo === 'playing') {
    mode = 'playing';
    showScreen(null);
  } else {
    mode = 'menu';
    showScreen('menu');
    showPanel('main');
  }
  syncHud();
}
function syncPlaceList() {
  $('placeList').innerHTML = PLACES.map((place) => {
    const active = hud.waypoint?.id === place.id ? ' active' : '';
    return `<button class="place-chip${active}" data-action="waypoint" data-place="${place.id}">${place.icon} ${place.name}</button>`;
  }).join('');
}
function resetToRoad() {
  // Validated nearest-road recovery (clearance-checked), falling back
  // to the plain nearest-road pose if no candidate passes.
  const pose = vehicle.recover();
  if (!pose) {
    const p = getResetPose(vehicle.x, vehicle.z);
    vehicle.reset(p.x, p.z, p.yaw);
  }
  vehicle.recoveryCooldown = 8;
  chase.snap = true;
  toast('CAR RESET TO ROAD');
}
function openSettings(from) {
  settingsReturn = from;
  mode = 'settings';
  showScreen('settings');
}
function closeSettings() {
  if (settingsReturn === 'pause') {
    mode = 'paused';
    showScreen('pause');
  } else if (settingsReturn === 'hud') {
    mode = 'playing';
    showScreen(null);
  } else {
    mode = 'menu';
    showScreen('menu');
    showPanel('main');
  }
  syncHud();
}
function setQuality(name) {
  settings.quality = name;
  saveSettings(settings);
  applyQuality(name);
  toast(`GRAPHICS: ${QUALITY[name].label}`);
}
function setWeather(name) {
  settings.weather = name;
  saveSettings(settings);
  syncWeatherButtons();
  toast(name === 'rain' ? 'WEATHER: RAIN · ROADS ARE SLIPPERY' : 'WEATHER: CLEAR');
}
function toggleMinimap() {
  settings.minimap = !settings.minimap;
  saveSettings(settings);
  hud.setMinimap(settings.minimap);
  $('minimapToggle').textContent = settings.minimap ? 'ON' : 'OFF';
}
function syncAudioUI() {
  $('volumeSlider').value = String(settings.audio.volume);
  $('volumeValue').textContent = `${Math.round(settings.audio.volume * 100)}%`;
  $('muteToggle').textContent = settings.audio.muted ? 'SOUND OFF' : 'SOUND ON';
  $('muteToggle').classList.toggle('active', !settings.audio.muted);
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
  $('volumeSlider').addEventListener('input', (e) => {
    settings.audio.volume = Number(e.target.value);
    saveSettings(settings);
    audio.setVolume(settings.audio.volume, settings.audio.muted);
    syncAudioUI();
  });
}

function handleAction(action) {
  switch (action) {
    case 'camera':
      if (mode === 'playing') toast(`VIEW: ${chase.cycle()}`);
      break;
    case 'reset':
      if (mode === 'playing') resetToRoad();
      break;
    case 'pause':
      if (mode === 'playing') pause();
      else if (mode === 'paused') resume();
      else if (mode === 'garage') closeGarage(false);
      else if (mode === 'map') closeMap();
      break;
    case 'map':
      if (mode === 'playing') openMap('hud');
      else if (mode === 'map') closeMap();
      break;
    case 'garage':
      if (mode === 'playing') openGarage('hud');
      else if (mode === 'garage') closeGarage(false);
      break;
    case 'headlights': {
      const effective = headlightManual ?? darkness > 0.5;
      headlightManual = !effective;
      toast(headlightManual ? 'HEADLIGHTS ON' : 'HEADLIGHTS OFF');
      break;
    }
    case 'horn':
      audio.horn();
      break;
    case 'time': {
      const order = ['day', 'sunset', 'night', 'cycle'];
      setTimeOfDay(order[(order.indexOf(settings.tod) + 1) % order.length]);
      break;
    }
    case 'photo': {
      const on = document.body.classList.toggle('photo-mode');
      toast(on ? 'PHOTO MODE · P TO EXIT' : 'HUD BACK');
      break;
    }
  }
}

function bindUI() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    audio.ensure();
    switch (el.dataset.action) {
      case 'play': startDrive(false); break;
      case 'show-panel': showPanel(el.dataset.panelTarget); break;
      case 'garage': openGarage(el.dataset.from || 'menu'); break;
      case 'garage-back': closeGarage(false); break;
      case 'garage-drive': closeGarage(true); break;
      case 'car-prev': chooseCar((settings.car + CARS.length - 1) % CARS.length); audio.startEngine(); break;
      case 'car-next': chooseCar((settings.car + 1) % CARS.length); audio.startEngine(); break;
      case 'car': chooseCar(Number(el.dataset.car)); audio.startEngine(); break;
      case 'paint': setPaint(Number(el.dataset.color)); break;
      case 'map': openMap(el.dataset.from || 'menu'); break;
      case 'map-back': closeMap(); break;
      case 'waypoint': {
        const place = PLACES.find((p) => p.id === el.dataset.place);
        if (place) {
          hud.setWaypoint(place);
          syncPlaceList();
          toast(`WAYPOINT: ${place.name.toUpperCase()}`);
        }
        break;
      }
      case 'settings': openSettings(el.dataset.from || 'menu'); break;
      case 'settings-back': closeSettings(); break;
      case 'resume': resume(); break;
      case 'restart': respawn(); mode = 'playing'; showScreen(null); syncHud(); toast('GLA MAIN GATE'); break;
      case 'to-menu': toMenu(); break;
      case 'pause': pause(); break;
      case 'camera': handleAction('camera'); break;
      case 'reset': handleAction('reset'); break;
      case 'quality': setQuality(el.dataset.quality); break;
      case 'tod': setTimeOfDay(el.dataset.tod); break;
      case 'weather': setWeather(el.dataset.weather); break;
      case 'mute':
        settings.audio.muted = !settings.audio.muted;
        saveSettings(settings);
        audio.setVolume(settings.audio.volume, settings.audio.muted);
        syncAudioUI();
        break;
      case 'minimap': toggleMinimap(); break;
    }
  });

  // Drag to orbit in menu/garage; arrows browse cars in the garage
  let dragging = null;
  document.addEventListener('pointerdown', (e) => {
    audio.ensure();
    if ((mode === 'menu' || mode === 'garage') && !e.target.closest('button, input, .menu-panel, .garage-panel')) {
      dragging = { x: e.clientX, y: e.clientY };
      orbitAuto = false;
    }
  });
  document.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    orbitYaw -= (e.clientX - dragging.x) * 0.008;
    orbitPitch = Math.max(0.08, Math.min(0.85, orbitPitch + (e.clientY - dragging.y) * 0.004));
    dragging = { x: e.clientX, y: e.clientY };
  });
  document.addEventListener('pointerup', () => { dragging = null; });
  document.addEventListener('keydown', (e) => {
    audio.ensure();
    if (mode === 'garage') {
      if (e.code === 'ArrowLeft') chooseCar((settings.car + CARS.length - 1) % CARS.length);
      if (e.code === 'ArrowRight') chooseCar((settings.car + 1) % CARS.length);
      if (e.code === 'Enter') closeGarage(true);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') pause();
  });
  window.addEventListener('resize', onResize);
}

// Static-scene optimization + distance culling (see perf.js): chunked
// merging/instancing so draw calls and triangles stay low in every scene.
const cullables = [];
let cullTimer = 0;
function updateCulling(dt, force = false) {
  cullTimer -= dt;
  if (!force && cullTimer > 0) return;
  cullTimer = 0.3;
  const cx = vehicle ? vehicle.x : camera.position.x;
  const cz = vehicle ? vehicle.z : camera.position.z;
  updateCullList(cullables, cx, cz, qualityCfg().cull);
}

// ---------- Main loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  const dt = Math.max(0, Math.min(rawDt, 0.05));
  last = now;
  worldTime += dt;
  adaptTick(Math.min(rawDt, 0.25));

  for (const action of input.takeActions()) handleAction(action);

  if (settings.tod === 'cycle' && mode !== 'loading') {
    cycleTime = (cycleTime + dt / 420) % 1; // full day in 7 minutes
    paletteTimer -= dt;
    if (paletteTimer <= 0) { paletteTimer = 0.12; applyPalette(currentPalette()); }
  }

  const rain = settings.weather === 'rain';
  vehicle.wet += ((rain ? 1 : 0) - vehicle.wet) * Math.min(1, dt * 0.25);
  if (scene.fog && rain) {
    scene.fog.near = Math.min(scene.fog.near, 120);
    scene.fog.far = Math.min(scene.fog.far, 720);
  } else if (scene.fog) {
    const cfg = qualityCfg();
    scene.fog.near += (cfg.fogNear - scene.fog.near) * Math.min(1, dt);
    scene.fog.far += (cfg.fogFar - scene.fog.far) * Math.min(1, dt);
  }

  const headlightsOn = headlightManual ?? darkness > 0.5;

  if (mode === 'playing') {
    lastInput = input.read();
    vehicle.dynamicColliders = world.living.colliders;
    const recoveriesBefore = vehicle.recoveryCount;
    vehicle.update(lastInput, dt);
    if (vehicle.recoveryCount > recoveriesBefore) {
      chase.snap = true;
      toast('RECOVERED TO NEAREST ROAD');
    }
    runDist += vehicle.speed * dt;
    hud.update(vehicle, {
      dist: runDist, camera: chase.current.name, carName: CARS[settings.car].name
    });
    const speedLines = $('speedLines');
    if (speedLines) {
      const op = Math.round(Math.max(0, Math.min(0.8, (vehicle.speed - 42) / 55)) * 20) / 20;
      if (op !== speedLines._op) { speedLines.style.opacity = String(op); speedLines._op = op; }
    }
    if (vehicle.impact > 0.35 && lastImpact <= 0.35) audio.thud(vehicle.impact);
    lastImpact = vehicle.impact;
    // Place discovery toasts
    for (const place of PLACES) {
      const d = Math.hypot(place.x - vehicle.x, place.z - vehicle.z);
      if (d < 170 && worldTime - (discoveredAt.get(place.id) || -999) > 150) {
        discoveredAt.set(place.id, worldTime);
        placeToast(place);
      }
    }
  } else {
    lastInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  }

  world.update(worldTime, dt, camera.position, vehicle, { dark: darkness, rain });
  updateCulling(dt);
  if (effects && mode === 'playing') effects.update(vehicle, dt, car.exhausts);

  // Supercar butterfly doors open in the garage showcase
  const doorTarget = mode === 'garage' ? 1 : 0;
  doorOpen += (doorTarget - doorOpen) * Math.min(1, dt * 2.4);
  if (car.setDoors) car.setDoors(doorOpen);

  const cockpit = mode === 'playing' && chase.current.cockpit === true;
  syncCar(car, vehicle, dt, cockpit, lastInput, headlightsOn);
  dash.visible = cockpit;

  if (showroom) showroom.visible = mode === 'menu' || mode === 'garage';
  if (mode === 'menu' || mode === 'garage') {
    if (orbitAuto) orbitYaw += dt * 0.22;
    const radius = mode === 'garage' ? 7.3 : 10.6;
    const cx = vehicle.x + Math.sin(orbitYaw) * Math.cos(orbitPitch) * radius;
    const cz = vehicle.z + Math.cos(orbitYaw) * Math.cos(orbitPitch) * radius;
    const cy = vehicle.groundY + 0.7 + Math.sin(orbitPitch) * radius;
    const targetPos = new THREE.Vector3(cx, Math.max(cy, groundHeight(cx, cz) + 1.1), cz);
    if (showcaseSnap) { camera.position.copy(targetPos); showcaseSnap = false; }
    else camera.position.lerp(targetPos, 1 - Math.exp(-dt * 4));
    // Offset the look target so the car sits clear of the menu (left) / garage (right) panel
    const rightX = Math.cos(orbitYaw), rightZ = -Math.sin(orbitYaw);
    const side = mode === 'garage' ? 0 : -5.4;
    camera.lookAt(vehicle.x + rightX * side, vehicle.groundY + (mode === 'garage' ? 0.42 : 0.55), vehicle.z + rightZ * side);
    if (Math.abs(camera.fov - 55) > 0.05) {
      camera.fov += (55 - camera.fov) * Math.min(1, dt * 3);
      camera.updateProjectionMatrix();
    }
  } else {
    chase.update(vehicle, dt, groundHeight);
  }

  if (mode === 'map') hud.drawFullMap($('fullMap'), vehicle);

  // Sun + shadow box follow the car; headlight beam ahead of it
  sun.target.position.set(vehicle.x, 0, vehicle.z);
  sun.position.copy(sun.target.position).addScaledVector(sunDirVec, 240);
  const fx = Math.sin(vehicle.yaw);
  const fz = Math.cos(vehicle.yaw);
  headlight.position.set(vehicle.x + fx * 1.8, vehicle.groundY + 0.85, vehicle.z + fz * 1.8);
  headlight.target.position.set(vehicle.x + fx * 42, vehicle.groundY + 0.2, vehicle.z + fz * 42);
  headlight.intensity += ((headlightsOn ? 460 : 0) - headlight.intensity) * Math.min(1, dt * 6);
  headlight.visible = headlight.intensity > 1; // no spotlight shader cost in daytime

  const inCity = Math.hypot(vehicle.x + 560, vehicle.z - 415) < 330;
  audio.update(vehicle, lastInput, { menu: mode !== 'playing', rain, city: inCity });

  // Shadow pass only re-renders while driving (sun box follows the car);
  // in menu/garage/pause the parked scene's shadow map is reused.
  renderer.shadowMap.autoUpdate = mode === 'playing';
  if (mode !== 'playing' && shadowDirty) {
    renderer.shadowMap.needsUpdate = true;
    shadowDirty = false;
  }
  if (composer && (settings.quality === 'ultra' || (settings.quality === 'high' && !IS_MOBILE))) composer.render();
  else renderer.render(scene, camera);
}

// ---------- Boot ----------
async function boot() {
  const loader = $('loader');
  if (!supportsWebGL()) {
    loader.classList.add('hidden');
    $('error').classList.remove('hidden');
    return;
  }

  renderer = createRenderer();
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

  optimizeStaticScene(scene);
  cullables.push(...buildCullList(scene));
  showroom = buildShowroom();
  vehicle = new Vehicle(settings.tuning, CARS[settings.car].physics);
  buildCurrentCar();
  dash = buildDashboard();
  dash.visible = false;
  camera.add(dash);
  effects = new DrivingEffects(scene);
  chase = new ChaseCamera(camera);
  input = createInput();
  hud = new Hud();
  hud.setMinimap(settings.minimap);
  hud.setWaypoint(PLACES[0]);

  audio.setVolume(settings.audio.volume, settings.audio.muted);
  audio.setCarSound(CARS[settings.car].sound);

  applyQuality(settings.quality);
  applyPalette(currentPalette());
  syncTodButtons();
  syncWeatherButtons();
  syncAudioUI();
  syncTuningUI();
  $('minimapToggle').textContent = settings.minimap ? 'ON' : 'OFF';
  bindTuning();
  bindUI();
  showcasePose();

  loader.classList.add('hidden');
  mode = 'menu';
  showScreen('menu');
  showPanel('main');
  syncHud();

  if (SHOT === 'garage') {
    openGarage('menu');
  } else if (SHOT === 'map') {
    respawn();
    openMap('menu');
  } else if (SHOT && SHOT !== 'menu' && SHOT_POSES[SHOT]) {
    const pose = SHOT_POSES[SHOT];
    startDrive(false);
    vehicle.reset(pose.x, pose.z, pose.yaw);
    vehicle.groundY = drivingHeight(pose.x, pose.z);
    const camParam = SHOT_PARAMS.get('cam');
    chase.mode = camParam !== null ? Math.min(2, Math.max(0, Number(camParam) || 0)) : (pose.cam ?? 0);
    chase.snap = true;
    if (SHOT_PARAMS.get('hud') === '0') $('hud').classList.add('hidden');
  }
  window.__vxReady = true;
  window.__vxScene = scene;
  window.__vxStats = () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    fps: Math.round(fpsEma),
    adaptLevel,
    pixelRatio: renderer.getPixelRatio(), quality: settings.quality, mobile: IS_MOBILE
  });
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
