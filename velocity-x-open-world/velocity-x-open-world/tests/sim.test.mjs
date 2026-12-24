// Headless checks for the driving model and the road/terrain data.
// Run with: npm test
import { Vehicle, CAR } from '../src/physics.js';
import { buildCar } from '../src/car.js';
import { DEFENDER_SPEC } from '../src/defender.js';
import { getSpawnPose, getRoutes, getSamples, groundHeight, drivingHeight, nearestRoad, getResetPose } from '../src/roads.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
  if (!ok) failures++;
}

const DT = 1 / 60;
const drive = (v, inp, seconds) => {
  for (let t = 0; t < seconds; t += DT) v.update(inp, DT);
};
const NONE = { throttle: 0, brake: 0, steer: 0, handbrake: false };

// 1. World data
const routes = getRoutes();
const samples = getSamples();
const bridges = samples.filter((s) => s.bridge).length;
check('road network has 18 routes including Delhi Road and GLA campus streets', routes.length === 18, `${routes.length} routes`);
const delhiRoad = routes.find((route) => route.name === 'DELHI ROAD');
const glaHighway = routes.find((route) => route.name === 'HIGHWAY (ASSUMED)');
check('Delhi Road is a long connecting highway', !!delhiRoad && delhiRoad.count > 700,
  delhiRoad ? `${delhiRoad.count} road samples` : 'missing');
if (delhiRoad && glaHighway) {
  const delhiEnd = samples[delhiRoad.start + delhiRoad.count - 1];
  const glaStart = samples[glaHighway.start];
  check('Delhi Road joins the GLA entrance highway', Math.hypot(delhiEnd.x - glaStart.x, delhiEnd.z - glaStart.z) < 2);
}
const gameSpawn = getSpawnPose();
const openingRoad = nearestRoad(gameSpawn.x, gameSpawn.z);
check('game starts on Delhi Road facing towards GLA', !!openingRoad && routes[openingRoad.s.route].name === 'DELHI ROAD');
check('bridges were generated over lakes', bridges > 60, `${bridges} bridge samples`);

// Keep physics regression checks on the original circular test route; the actual game spawn is Delhi Road.
const physicsRoute = routes[0];
let spawn = null;
for (let k = 0; k < physicsRoute.count; k++) {
  const sample = samples[physicsRoute.start + k];
  if (!sample.bridge && groundHeight(sample.x, sample.z) > 1.5) {
    spawn = { x: sample.x, z: sample.z, yaw: Math.atan2(sample.tx, sample.tz) };
    break;
  }
}
if (!spawn) throw new Error('Could not find a dry test spawn on the original Highway Ring');
check('physics regression spawn is on dry land', groundHeight(spawn.x, spawn.z) > 1.5,
  `ground ${groundHeight(spawn.x, spawn.z).toFixed(2)} m`);

// 2. Acceleration
const v = new Vehicle();
v.reset(spawn.x, spawn.z, spawn.yaw);
drive(v, { ...NONE, throttle: 1 }, 10);
const kmh10 = v.speed * 3.6;
check('throttle builds speed', kmh10 > 90, `${kmh10.toFixed(0)} km/h after 10 s`);
check('speed never exceeds the top speed', v.speed <= CAR.MAX_FWD * 1.06, `${v.speed.toFixed(1)} m/s`);

// 3. Braking: slows to a stop, then holding brake reverses at the top reverse speed
drive(v, { ...NONE, brake: 1 }, 2.5);
check('brake slows the car down', v.forwardSpeed < 1, `${v.forwardSpeed.toFixed(2)} m/s`);
drive(v, { ...NONE, brake: 1 }, 6);
check('holding brake reverses at top reverse speed',
  Math.abs(v.forwardSpeed + CAR.MAX_REV) < 1.5, `${v.forwardSpeed.toFixed(2)} m/s`);

// 4. Releasing the pedals lets the car coast to a halt
drive(v, NONE, 15);
check('coasting with no input comes to rest', Math.abs(v.speed) < 0.5, `${v.speed.toFixed(2)} m/s`);

// 5. Screen-right steering decreases world yaw in the +Z-facing chase camera.
v.reset(spawn.x, spawn.z, spawn.yaw);
const yaw0 = v.yaw;
drive(v, { ...NONE, throttle: 1, steer: 1 }, 4);
const rightTurn = v.yaw - yaw0;
check('steer right turns right on screen', rightTurn < -0.3, `yaw change ${rightTurn.toFixed(2)} rad`);
check('full steering stays controlled instead of spinning the car', Math.abs(rightTurn) < 4.0, `yaw change ${rightTurn.toFixed(2)} rad`);

// At highway speed the steering angle must be limited to a stable lateral load.
v.reset(spawn.x, spawn.z, spawn.yaw);
const highSpeed = 75;
v.vx = Math.sin(v.yaw) * highSpeed;
v.vz = Math.cos(v.yaw) * highSpeed;
v.speed = highSpeed;
const fastYaw = v.yaw;
drive(v, { ...NONE, steer: 1 }, 1);
check('high-speed steering remains stable', Math.abs(v.yaw - fastYaw) < 0.35,
  `yaw change ${(v.yaw - fastYaw).toFixed(3)} rad`);

v.reset(spawn.x, spawn.z, spawn.yaw);
const yaw1 = v.yaw;
drive(v, { ...NONE, throttle: 1, steer: -1 }, 4);
check('steer left turns left on screen', v.yaw - yaw1 > 0.3, `yaw change ${(v.yaw - yaw1).toFixed(2)} rad`);

// 6. Straight driving should not create steering drift or chassis-height steps.
v.reset(spawn.x, spawn.z, spawn.yaw);
const straightYaw = v.yaw;
let previousGround = v.groundY;
let largestHeightStep = 0;
for (let i = 0; i < 240; i++) {
  v.update({ ...NONE, throttle: 1 }, DT);
  largestHeightStep = Math.max(largestHeightStep, Math.abs(v.groundY - previousGround));
  previousGround = v.groundY;
}
check('straight driving keeps the steering direction stable', Math.abs(v.yaw - straightYaw) < 1e-6);
check('road height changes smoothly while driving', largestHeightStep < 0.08, `largest step ${largestHeightStep.toFixed(3)} m`);

// 7. Road samples are interpolated between segments instead of snapping to 2 m points.
const firstRoute = routes[0];
const firstSample = getSamples();
let interpolationCase = null;
for (let k = 4; k < firstRoute.count - 4 && !interpolationCase; k++) {
  const a = firstSample[firstRoute.start + k];
  const b = firstSample[firstRoute.start + k + 1];
  const mx = (a.x + b.x) / 2;
  const mz = (a.z + b.z) / 2;
  const n = nearestRoad(mx, mz);
  if (n && n.s.route === 0 && n.d < 0.02) interpolationCase = { a, b, mx, mz, n };
}
check('nearest road returns an interpolated segment position', !!interpolationCase);
if (interpolationCase) {
  const { a, b, mx, mz, n } = interpolationCase;
  const expectedY = (a.y + b.y) / 2;
  check('road height is continuous between samples', Math.abs(n.s.y - expectedY) < 0.03);
  check('tyre height matches the lifted asphalt surface', Math.abs(drivingHeight(mx, mz) - expectedY - 0.3) < 0.03);
  const reset = getResetPose(mx, mz);
  check('reset places the car on the exact road segment', Math.hypot(reset.x - mx, reset.z - mz) < 0.03);
}

// 8. Handbrake drift: sideways slip builds up
v.reset(spawn.x, spawn.z, spawn.yaw);
drive(v, { ...NONE, throttle: 1 }, 6);
drive(v, { throttle: 1, brake: 0, steer: 1, handbrake: true }, 1.5);
const slip = Math.abs(v.lateral);
check('handbrake drift produces sideways slip', slip > 1, `lateral ${slip.toFixed(2)} m/s`);

// 9. Water acts as a wall: drive towards a lake and never end up underwater
v.reset(420, -150, Math.PI); // north shore of the big lake, facing south
let minGround = Infinity;
for (let t = 0; t < 15; t += DT) {
  v.update({ ...NONE, throttle: 1 }, DT);
  minGround = Math.min(minGround, groundHeight(v.x, v.z));
}
check('lake shore blocks the car (no driving into water)', minGround > -0.25,
  `lowest ground touched ${minGround.toFixed(2)} m`);

// 10. Defender 110 model, proportions and rig-ready hierarchy
const defender = buildCar(0x777b7e, 'defender');
const modelNames = new Set();
defender.root.traverse((object) => modelNames.add(object.name));
check('Defender is the named root model', defender.root.name === 'Defender_110_Root');
check('Defender body and utility dimensions are defined',
  DEFENDER_SPEC.length === 4.60 && DEFENDER_SPEC.width === 1.85 && DEFENDER_SPEC.height === 2.05);
check('Defender wheelbase and track match the reference',
  Math.abs(DEFENDER_SPEC.wheelbase - 2.79) < 1e-6 && Math.abs(DEFENDER_SPEC.track - 1.56) < 1e-6);
check('Defender has four named, steerable wheel pivots',
  defender.wheels.length === 4 &&
  ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].every((name) => modelNames.has(name)));
check('Defender has roof rack, four spotlights, spare and ladder',
  ['RoofRack', 'RoofLight_1', 'RoofLight_2', 'RoofLight_3', 'RoofLight_4', 'SpareWheel', 'Rear_Ladder', 'Taillight_L', 'Taillight_R', 'Brake_Mat', 'Reverse_Mat']
    .every((name) => modelNames.has(name)));
check('Defender exposes doors, camera sockets and collider proxies',
  ['Door_FL', 'Door_FR', 'Door_Rear', 'Camera_Chase', 'Camera_Hood', 'Seat_Driver',
    'Exhaust_Tip', 'Body_Col', 'RoofRack_Col'].every((name) => modelNames.has(name)));
check('Defender wheel bottoms align with the grounded origin',
  defender.wheels.every((wheel) =>
    Math.abs(wheel.pivot.position.y - DEFENDER_SPEC.wheelRadius) < 1e-6));

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
