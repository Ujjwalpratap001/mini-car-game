import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCampus } from './campus.js';
import { buildCar, buildDashboard, syncCar } from './car.js';
import { Vehicle } from './physics.js';
import { ChaseCamera } from './camera.js';
import { createInput } from './input.js';
import { CAR_COLORS, SUN_DIR } from './config.js';
import { getSpawnPose, getResetPose, groundHeight, nearestRoad, getRoutes } from './roads.js';

const $ = (id) => document.getElementById(id);
const overview = new URLSearchParams(location.search).has('overview');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
$('game').prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe3f2);
scene.fog = new THREE.Fog(0xbfe3f2, 400, 1600);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 4000);
scene.add(camera);
if (overview) camera.far = 6000;
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

scene.add(new THREE.HemisphereLight(0xd6ecff, 0x56643a, 1.5));
const sun = new THREE.DirectionalLight(0xfff0d4, 2.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 600 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

const info = buildCampus(scene);

const settingsCar = 0;
const car = buildCar(CAR_COLORS[settingsCar].color);
scene.add(car.root);
const dash = buildDashboard();
dash.visible = false;
camera.add(dash);

const vehicle = new Vehicle();
const chase = new ChaseCamera(camera);
window.__vehicle = vehicle; // debug hook used by the browser test
const input = createInput();
const pose = getSpawnPose();
vehicle.reset(pose.x, pose.z, pose.yaw);
chase.snap = true;

const routeEl = $('routeName');
const speedEl = $('speed');
let last = performance.now();
let routeName = '';
let frameCount = 0;

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  frameCount++;

  if (input.takeReset()) {
    const p = getResetPose(vehicle.x, vehicle.z);
    vehicle.reset(p.x, p.z, p.yaw);
    chase.snap = true;
  }
  const presses = input.takeCamera();
  for (let i = 0; i < presses; i++) chase.cycle();

  if (!overview) {
    vehicle.update(input.read(), dt);
  }
  syncCar(car, vehicle, dt, chase.current.cockpit === true);
  dash.visible = chase.current.cockpit === true;
  speedEl.textContent = String(Math.round(vehicle.speed * 3.6)).padStart(3, '0');

  if (frameCount % 10 === 0) {
    const n = nearestRoad(vehicle.x, vehicle.z);
    const name = n && n.d <= n.s.halfWidth + 0.8 ? getRoutes()[n.s.route].name : 'OFF-ROAD';
    if (name !== routeName) { routeName = name; routeEl.textContent = name; }
  }

  sun.target.position.set(vehicle.x, 0, vehicle.z);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 260);

  if (overview) {
    scene.fog = null;
    camera.position.set(0, 800, 1); // straight-down view of the whole campus
    camera.lookAt(0, 0, 0);
    camera.up.set(0, 0, -1);
  } else {
    chase.update(vehicle, dt, groundHeight);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
$('loader').classList.add('hidden');
console.log(`GLA map ready: ${info.buildings.length} buildings, ${info.treeCount} trees`);
