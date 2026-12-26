// Headless checks for the driving model and the road/terrain data.
// Run with: npm test
import * as THREE from 'three';
import { Vehicle, CAR } from '../src/physics.js';
import { buildCar } from '../src/car.js';
import { DEFENDER_SPEC } from '../src/defender.js';
import { getSpawnPose, getRoutes, getSamples, groundHeight, drivingHeight, nearestRoad, getResetPose, buildRibbon } from '../src/roads.js';
import { TIME_OF_DAY } from '../src/world.js';
import { TIME_OF_DAY_KEYS } from '../src/settings.js';
import CAMPUS_MAP from '../data/gla-campus.js';
import { GLA_CAMPUS_ORIGIN, CARS, PLACES, CITY_RAMP } from '../src/config.js';
import { isWater, rawHeight } from '../src/terrain.js';
import { addBoxCollider, nearbyColliders } from '../src/scenery.js';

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
check('road network includes Delhi Road, coastal highway, city loop and GLA campus streets',
  routes.length >= 60 && routes.some((r) => r.name === 'COASTAL HIGHWAY') &&
  routes.some((r) => r.name === 'CITY LOOP') && routes.some((r) => r.name === 'G BLOCK ROAD'),
  `${routes.length} routes`);
const delhiRoad = routes.find((route) => route.name === 'DELHI ROAD');
const glaHighway = routes.find((route) => route.name === 'AGRA-DELHI ROAD (NH-19)');
check('Delhi Road is a long connecting highway', !!delhiRoad && delhiRoad.count > 700,
  delhiRoad ? `${delhiRoad.count} road samples` : 'missing');
if (delhiRoad && glaHighway) {
  const delhiEnd = samples[delhiRoad.start + delhiRoad.count - 1];
  const glaStart = samples[glaHighway.start];
  check('Delhi Road joins the GLA Main Gate', Math.hypot(delhiEnd.x - glaStart.x, delhiEnd.z - glaStart.z) < 2 && Math.hypot(glaStart.x - GLA_CAMPUS_ORIGIN.x, glaStart.z - GLA_CAMPUS_ORIGIN.z) < 2);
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

// 11. GLA campus data integrity: labelled landmarks and grounds are present.
const buildingNames = new Set(CAMPUS_MAP.buildings.map((b) => b.name));
const requiredLandmarks = [
  'Academic Block 1', 'Academic Block 2', 'AB-3 (Mechanical Block)', 'Academic Block 7',
  'Academic Block 8', 'AB-11 (CSED Building)', 'GLA ITM', 'C Block Mess',
  'E & F Block Mess', 'CV Ramayan Boys Hostel', 'BK Hostel', 'Godavari Hostel',
  'BI Block Hostel', 'G Block', 'G Block Boys Hostel', 'Hindu Temple',
  'GLA Mini Canteen', 'GD Subway', 'GLA Staff Residence 1', 'GLA Staff Residence 2',
  'GLA University Polytechnic', 'ITM Canteen'
];
check('campus data includes the labelled GLA landmarks',
  requiredLandmarks.every((name) => buildingNames.has(name)) && CAMPUS_MAP.buildings.length >= 45,
  `${CAMPUS_MAP.buildings.length} buildings`);
check('campus data includes KC, Ninad, Cricket and Football grounds',
  ['KC Ground', 'Ninad Ground', 'Cricket Ground', 'Football Ground']
    .every((name) => CAMPUS_MAP.green_areas.some((g) => g.name === name)));
check('campus frame is metric with the Main Gate as origin',
  CAMPUS_MAP.frame.metres_per_px === 1 && CAMPUS_MAP.gate.point_px[0] === 0 && CAMPUS_MAP.gate.point_px[1] === 0);

// Every campus road endpoint should connect to another road (or leave the map
// at the Agra-Delhi highway), so the drivable network has no dead stubs
// floating away from the rest of the world.
{
  const campusSamples = samples.filter((sample) => sample.x > GLA_CAMPUS_ORIGIN.x - 220);
  let connected = 0;
  let endpoints = 0;
  for (const route of routes) {
    if (route.closed) continue;
    for (const idx of [route.start, route.start + route.count - 1]) {
      const end = samples[idx];
      if (end.x < GLA_CAMPUS_ORIGIN.x - 220) continue;
      endpoints++;
      const near = campusSamples.some((other) =>
        other.route !== end.route && Math.hypot(other.x - end.x, other.z - end.z) < 30);
      if (near) connected++;
    }
  }
  check('campus road endpoints connect to the wider network',
    endpoints > 0 && connected / endpoints > 0.82,
    `${connected}/${endpoints} endpoints connected`);
}

// 12. Exactly six distinct premium cars, each with its own physics identity.
{
  check('exactly six cars in the roster', CARS.length === 6, CARS.map((c) => c.name).join(', '));
  check('six distinct car types and classes',
    new Set(CARS.map((c) => c.type)).size === 6 && new Set(CARS.map((c) => c.klass)).size === 6);
  check('every car has stats, physics and sound identity',
    CARS.every((c) => c.stats && c.physics.topSpeed > 40 && c.sound.base > 0 && c.desc.length > 20));
  const speeds = {};
  for (const carSpec of CARS) {
    const v = new Vehicle(null, carSpec.physics);
    v.reset(spawn.x, spawn.z, spawn.yaw);
    drive(v, { ...NONE, throttle: 1 }, 6);
    speeds[carSpec.id] = v.speed;
  }
  check('supercar out-accelerates the off-road SUV',
    speeds['zephyr-s9'] > speeds['trailmaster-110'] + 8,
    `zephyr ${speeds['zephyr-s9'].toFixed(1)} vs trailmaster ${speeds['trailmaster-110'].toFixed(1)} m/s`);
  check('muscle car is quicker than the premium sedan in a straight line',
    speeds['roadhawk-440'] > speeds['sovereign-l'],
    `roadhawk ${speeds['roadhawk-440'].toFixed(1)} vs sovereign ${speeds['sovereign-l'].toFixed(1)} m/s`);
  for (const carSpec of CARS) {
    const model = buildCar(carSpec.color, carSpec.type, carSpec.accent);
    check(`${carSpec.name} model builds with 4 wheels`, model.wheels.length === 4 && !!model.root);
    model.root.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    check(`${carSpec.name} model has sane proportions`,
      size.x > 1.6 && size.x < 2.8 && size.y > 1.1 && size.y < 2.4 && size.z > 4.2 && size.z < 5.8,
      `${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} m`);
  }
  const supercar = buildCar(CARS[1].color, 'supercar', CARS[1].accent);
  check('supercar has butterfly doors for the garage', typeof supercar.setDoors === 'function' && supercar.doors.length === 2);
}

// 13. Tuning sliders actually change handling.
{
  const stock = new Vehicle();
  stock.reset(spawn.x, spawn.z, spawn.yaw);
  drive(stock, { ...NONE, throttle: 1 }, 4);
  const tuned = new Vehicle({ acceleration: 1.6, brake: 1.6 });
  tuned.reset(spawn.x, spawn.z, spawn.yaw);
  drive(tuned, { ...NONE, throttle: 1 }, 4);
  check('acceleration tuning makes the car quicker', tuned.speed > stock.speed + 2,
    `stock ${stock.speed.toFixed(1)} vs tuned ${tuned.speed.toFixed(1)} m/s`);
  tuned.setTuning({ acceleration: 99 });
  check('tuning values are clamped to a safe range', tuned.tuning.acceleration === 1.6);
}

// 14. Drifting is a feel, not a score: handbrake slides, then recovers.
{
  const drifter = new Vehicle(null, CARS[2].physics); // muscle car loves to slide
  drifter.reset(spawn.x, spawn.z, spawn.yaw);
  drive(drifter, { ...NONE, throttle: 1 }, 6);
  let maxSlip = 0;
  for (let t = 0; t < 1.6; t += DT) {
    drifter.update({ throttle: 1, brake: 0, steer: 1, handbrake: true }, DT);
    maxSlip = Math.max(maxSlip, Math.abs(drifter.lateral));
  }
  check('handbrake produces a controllable slide', maxSlip > 2.5, `peak lateral ${maxSlip.toFixed(1)} m/s`);
  check('no drift score or boost state exists', drifter.driftScore === undefined && drifter.nitro === undefined);
}

// 15. Oriented building colliders stop the car without a huge circular wall.
{
  addBoxCollider(0, 900, 20, 10, 0);
  check('box collider is discoverable nearby', nearbyColliders(0, 900, 5).some((c) => c.box));
  const crasher = new Vehicle();
  crasher.reset(0, 860, 0); // facing +z, straight at the box at z=900
  drive(crasher, { ...NONE, throttle: 1 }, 5);
  check('car is stopped by the building box collider', crasher.z < 892,
    `stopped at z=${crasher.z.toFixed(1)}`);
  const passer = new Vehicle();
  passer.reset(30, 860, 0); // 10 m clear of the box edge: must not be blocked
  drive(passer, { ...NONE, throttle: 1 }, 5);
  check('car passes beside the building without an invisible wall', passer.z > 905,
    `reached z=${passer.z.toFixed(1)}`);
}

// Redesign: road ribbons carry world-scale UVs for asphalt texturing
{
  const geo = buildRibbon(5.5, -5.5, 0.3);
  const uv = geo.getAttribute('uv');
  const pos = geo.getAttribute('position');
  check('road ribbon emits UVs matching vertex count',
    !!uv && uv.count === pos.count, uv ? `${uv.count} uvs` : 'no uv attribute');
  let maxV = 0;
  for (let i = 0; i < uv.count; i++) maxV = Math.max(maxV, uv.getY(i));
  check('road UV v spans arc length (asphalt tiles along road)', maxV > 50, `maxV=${maxV.toFixed(0)}`);
}
check('day/sunset/night presets exist with sky, fog and sun',
  ['day', 'sunset', 'night'].every((k) => TIME_OF_DAY[k] && TIME_OF_DAY[k].skyTop !== undefined &&
    TIME_OF_DAY[k].fog !== undefined && TIME_OF_DAY[k].sunDir.length === 3) &&
    TIME_OF_DAY_KEYS.includes('cycle'),
  TIME_OF_DAY_KEYS.join(','));
check('new free-roam places are connected by named roads',
  ['PALM AVENUE', 'VILLAGE LANE', 'LAKEVIEW DRIVE', 'SUMMIT ROAD'].every((name) =>
    routes.some((r) => r.name === name)) && PLACES.length >= 8,
  PLACES.map((p) => p.name).join(', '));

// 16. Repair pass regressions.
{
  // Bridge decks only over real lakes (dry dips below y=0 are not water).
  check('bridge samples are all over lake basins',
    samples.filter((sm) => sm.bridge).every((sm) => isWater(sm.x, sm.z)));
  // City/village plateaus: building corners share one ground height.
  check('Velocity City plateau is flat for towers',
    Math.abs(rawHeight(-665, 375) - rawHeight(-457, 459)) < 0.6,
    `${rawHeight(-665, 375).toFixed(1)} vs ${rawHeight(-457, 459).toFixed(1)}`);
  check('Braj Village plateau is flat for houses',
    Math.abs(rawHeight(-618, 150) - rawHeight(-500, 210)) < 0.6);
  // Village Lane centre is drivable: no bridge flag, sane height.
  const lane = nearestRoad(-575, 185);
  check('Village Lane centre is a normal road surface',
    !!lane && lane.d < 0.1 && !lane.s.bridge);
  // Stunt ramp profile: flush at base, full height at lip.
  const rampBase = drivingHeight(CITY_RAMP.xBase, CITY_RAMP.z);
  const rampLip = drivingHeight(CITY_RAMP.xTop, CITY_RAMP.z);
  check('city ramp rises smoothly from base to lip',
    rampLip - rampBase > CITY_RAMP.height - 0.4,
    `base ${rampBase.toFixed(1)} lip ${rampLip.toFixed(1)}`);
  // Stuck-in-N root cause: weakest car, lowest tuning, off-road slope.
  // Constant sign() drag used to cancel engine torque exactly.
  const weak = new Vehicle({ acceleration: 0.5 }, CARS[5].physics);
  weak.reset(-575, 150, Math.PI / 2); // grass north of the village
  weak.onRoad = false;
  weak.slopeAccel = -3.4;
  drive(weak, { ...NONE, throttle: 1 }, 3);
  check('weakest car still moves off-road uphill at low tuning',
    weak.speed > 1.5, `${weak.speed.toFixed(1)} m/s`);
  check('gear shows a drive gear under throttle, not N', weak.gear >= 1);
  // Auto-unstuck: nose against a wall, throttle held -> recovery fires.
  addBoxCollider(-575, 120, 30, 2, 0);
  const stuck = new Vehicle(null, CARS[0].physics);
  stuck.reset(-575, 124.5, Math.PI); // facing -z into the wall
  const before = stuck.recoveryCount;
  drive(stuck, { ...NONE, throttle: 1 }, 6);
  check('auto-recovery frees a genuinely immobilised car',
    stuck.recoveryCount > before, `recoveries ${stuck.recoveryCount - before}`);
  // Recovery pose is on a road with clearance.
  const rec = new Vehicle(null, CARS[0].physics);
  rec.reset(-575, 185, 0);
  const pose = rec.recover();
  const poseRoad = pose && nearestRoad(pose.x, pose.z);
  check('manual recovery lands on a road centreline',
    !!poseRoad && poseRoad.d < 0.6, pose ? pose.route : 'none');
  // No recovery while simply parked with no pedal.
  const parked = new Vehicle(null, CARS[0].physics);
  parked.reset(spawn.x, spawn.z, spawn.yaw);
  drive(parked, NONE, 5);
  check('parked car is never auto-recovered', parked.recoveryCount === 0);
  // AURELION GT-S drives the village lane through the centre.
  const aurelion = new Vehicle(null, CARS[0].physics);
  aurelion.reset(-645, 172, Math.atan2(0.92, 0.39));
  drive(aurelion, { ...NONE, throttle: 1 }, 4);
  check('AURELION GT-S drives through Braj Village centre',
    aurelion.x > -585, `reached x=${aurelion.x.toFixed(0)}`);
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
