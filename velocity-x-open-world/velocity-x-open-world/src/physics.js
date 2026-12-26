import { groundHeight, drivingHeight, nearestRoad, getSamples, getRoutes } from './roads.js';
import { nearbyColliders } from './scenery.js';
import { ROAD_HALF } from './config.js';

// Believable arcade vehicle model (BeamNG-inspired feel, bicycle-model math):
// weight transfer is visual, tyre grip breaks away progressively, surfaces and
// slopes matter. Free-roam only: no boost, no drift scoring, no competition.
export const CAR = {
  WHEELBASE: 2.79,
  ENGINE: 10,
  BRAKE: 20,
  REVERSE: 6,
  MAX_FWD: 82,
  MAX_REV: 14,
  DRAG: 0.0042,
  ROLL: 0.5,
  HANDBRAKE: 9,
  RADIUS: 1.35,
  MAX_LATERAL_ACCEL: 10.5,
  MAX_STEER_ANGLE: 0.42
};
const DEFAULT_SPEC = { engine: 10, brake: 20, topSpeed: 82, wheelbase: 2.79, grip: 7, steer: 1, drift: 1, offroadDrag: 3, radius: 1.35, redline: 7000 };

// Player tuning multipliers (1 = stock). Set from the settings sliders.
export const DEFAULT_TUNING = Object.freeze({
  acceleration: 1, topSpeed: 1, steering: 1, drift: 1,
  suspension: 1, brake: 1
});
export function clampTuning(t) {
  t = t && typeof t === 'object' ? t : {};
  const out = { ...DEFAULT_TUNING };
  for (const k of Object.keys(DEFAULT_TUNING)) {
    const v = Number(t[k]);
    if (Number.isFinite(v)) out[k] = Math.min(1.6, Math.max(0.5, v));
  }
  return out;
}
const LIMIT = 1985; // Keep the car inside the extended 4 km world.

export class Vehicle {
  constructor(tuning, spec) {
    this.tuning = clampTuning(tuning);
    this.spec = { ...DEFAULT_SPEC, ...(spec || {}) };
    this.wet = 0;              // 0 dry .. 1 wet road (weather)
    this.dynamicColliders = []; // traffic cars, updated by the living-world system
    this.slopeAccel = 0;
    this.stuckTime = 0;
    this.stuckAnchor = null;
    this.recoveryCooldown = 0;
    this.recoveryCount = 0;
    this.reset(0, 0, 0);
  }

  setSpec(spec) {
    this.spec = { ...DEFAULT_SPEC, ...(spec || {}) };
  }

  setTuning(tuning) {
    this.tuning = clampTuning({ ...this.tuning, ...tuning });
  }

  reset(x, z, yaw) {
    Object.assign(this, {
      x, z, yaw,
      vx: 0, vz: 0,
      steerAngle: 0,
      speed: 0,
      forwardSpeed: 0,
      lateral: 0,
      yawRate: 0,
      accel: 0,
      impact: 0,
      onRoad: true,
      gear: 0,
      rpm: 900,
      drifting: false,
      slopeAccel: 0,
      groundY: drivingHeight(x, z)
    });
    const n = nearestRoad(x, z);
    this.onRoad = !!n && n.d <= (n.s.halfWidth ?? ROAD_HALF) + 0.8;
    this.stuckTime = 0;
    this.stuckAnchor = null;
    this.recoveryCooldown = Math.max(0, (this.recoveryCooldown || 0));
  }

  // inp = { throttle 0..1, brake 0..1, steer -1..1, handbrake boolean }
  update(inp, dt) {
    if (dt <= 0) return;
    // Sub-step for stable physics at any frame rate
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) this.step(inp, h);
    this.finish(inp, dt);
  }

  step(inp, h) {
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);

    // Velocity in the car's own frame: forward (vf) and right (vr)
    let vf = this.vx * sy + this.vz * cy;
    let vr = this.vx * cy - this.vz * sy;

    // ----- Longitudinal: throttle, brake, reverse, drag -----
    const T = inp.throttle;
    const B = inp.brake;
    const tune = this.tuning;
    const spec = this.spec;
    const topSpeed = spec.topSpeed * tune.topSpeed;
    let a = 0;
    if (T > 0) {
      if (vf < -0.5) {
        a += spec.brake * tune.brake * T; // pressing forward while reversing brakes first
      } else {
        const k = Math.max(0, vf) / topSpeed;
        a += spec.engine * tune.acceleration * T * Math.max(0, 1 - k * k);
      }
    }
    if (B > 0) {
      if (vf > 0.5) a -= spec.brake * tune.brake * B;
      else if (vf > -CAR.MAX_REV) a -= CAR.REVERSE * B;
    }
    a -= CAR.DRAG * vf * Math.abs(vf);
    // Rolling/off-road resistance must fade to zero at standstill. As a
    // constant sign() force it could exactly cancel engine torque on a
    // slope or grass (weakest car + low tuning), leaving the car stuck
    // at 000 km/h in N with full throttle — the reported immobilisation.
    const resist = Math.tanh(vf / 1.6);
    if (T === 0 && B === 0) a -= CAR.ROLL * resist;
    if (!this.onRoad) a -= spec.offroadDrag * resist; // grass/gravel drag (SUVs suffer less)
    a += this.slopeAccel; // gravity on hills: climbs cost speed, descents give it back

    const prev = vf;
    vf += a * h;
    if (T === 0 && B === 0 && prev !== 0 && Math.sign(prev) !== Math.sign(vf)) vf = 0; // no jitter at standstill

    if (inp.handbrake && Math.abs(vf) > 0.3) {
      const d = Math.min(Math.abs(vf), CAR.HANDBRAKE * h);
      vf -= Math.sign(vf) * d;
    }
    vf = Math.min(topSpeed * 1.05, Math.max(-CAR.MAX_REV, vf));
    this.accel = a;

    // ----- Steering: sharp at low speed, gentle at high speed -----
    const sp = Math.abs(vf);
    // Cap lateral acceleration so steering remains controllable at high speed.
    const maxSteer = Math.min(
      CAR.MAX_STEER_ANGLE * tune.steering * spec.steer,
      Math.atan((CAR.MAX_LATERAL_ACCEL * tune.steering * spec.steer * spec.wheelbase) / Math.max(sp * sp, 1))
    );
    // In the chase view (+Z forward), screen-right corresponds to negative world yaw.
    const target = -inp.steer * maxSteer;
    this.steerAngle += (target - this.steerAngle) * Math.min(1, h * 10);

    let yawRate = sp > 0.2 ? (vf * Math.tan(this.steerAngle)) / spec.wheelbase : 0;
    // Handbrake adds a controlled drift rotation in the same screen direction.
    if (inp.handbrake && sp > 6) {
      yawRate -= inp.steer * 0.7 * tune.drift * spec.drift * Math.min(1, sp / 22) * Math.sign(vf);
    }
    this.yawRate = yawRate;

    // ----- Lateral grip: tyres resist sliding sideways -----
    const wetGrip = 1 - this.wet * 0.38;
    const grip = (inp.handbrake ? 1.2 / (tune.drift * spec.drift) : this.onRoad ? spec.grip : spec.grip * 0.52) * wetGrip;
    vr *= Math.exp(-grip * h);

    // Rebuild world velocity from the body frame before the car turns
    this.vx = sy * vf + cy * vr;
    this.vz = cy * vf - sy * vr;

    // ----- Move, then resolve water and obstacles -----
    let nx = this.x + this.vx * h;
    let nz = this.z + this.vz * h;

    if (groundHeight(nx, nz) < -0.2) {
      // Water is a wall (bridges and shorelines are fine)
      this.vx *= -0.12;
      this.vz *= -0.12;
      this.impact = Math.min(1, this.impact + 0.3);
      nx = this.x;
      nz = this.z;
    }

    for (const c of [...nearbyColliders(nx, nz, spec.radius + 3), ...this.dynamicColliders]) {
      if (c.box) {
        // Circle vs oriented box: work in the box's local frame.
        const cos = Math.cos(c.yaw);
        const sin = Math.sin(c.yaw);
        const relX = nx - c.x;
        const relZ = nz - c.z;
        const localX = relX * cos - relZ * sin;
        const localZ = relX * sin + relZ * cos;
        const clampedX = Math.max(-c.halfW, Math.min(c.halfW, localX));
        const clampedZ = Math.max(-c.halfD, Math.min(c.halfD, localZ));
        let pushX = localX - clampedX;
        let pushZ = localZ - clampedZ;
        const dist = Math.hypot(pushX, pushZ);
        if (dist < spec.radius) {
          if (dist < 1e-4) {
            // Centre inside the box: push out along the shallowest axis.
            const penX = c.halfW - Math.abs(localX);
            const penZ = c.halfD - Math.abs(localZ);
            if (penX < penZ) { pushX = Math.sign(localX || 1); pushZ = 0; }
            else { pushX = 0; pushZ = Math.sign(localZ || 1); }
            const outX = clampedX + pushX * spec.radius;
            const outZ = clampedZ + pushZ * spec.radius;
            nx = c.x + outX * cos + outZ * sin;
            nz = c.z - outX * sin + outZ * cos;
          } else {
            pushX /= dist;
            pushZ /= dist;
            const outX = clampedX + pushX * spec.radius;
            const outZ = clampedZ + pushZ * spec.radius;
            nx = c.x + outX * cos + outZ * sin;
            nz = c.z - outX * sin + outZ * cos;
          }
          const worldPushX = pushX * cos + pushZ * sin;
          const worldPushZ = -pushX * sin + pushZ * cos;
          const vn = this.vx * worldPushX + this.vz * worldPushZ;
          if (vn < 0) {
            this.vx -= 1.12 * vn * worldPushX;
            this.vz -= 1.12 * vn * worldPushZ;
            this.impact = Math.min(1, this.impact + Math.abs(vn) * 0.05);
          }
        }
        continue;
      }
      let dx = nx - c.x;
      let dz = nz - c.z;
      const d = Math.hypot(dx, dz);
      const min = spec.radius + c.r;
      if (d < min) {
        if (d < 1e-4) {
          dx = 1;
          dz = 0;
        } else {
          dx /= d;
          dz /= d;
        }
        nx = c.x + dx * min;
        nz = c.z + dz * min;
        const vn = this.vx * dx + this.vz * dz;
        if (vn < 0) {
          this.vx -= 1.12 * vn * dx;
          this.vz -= 1.12 * vn * dz;
          this.impact = Math.min(1, this.impact + Math.abs(vn) * 0.05);
        }
      }
    }

    this.x = Math.min(LIMIT, Math.max(-LIMIT, nx));
    this.z = Math.min(LIMIT, Math.max(-LIMIT, nz));

    // Yaw is applied last, so tyres lag behind and the car can slide
    this.yaw += yawRate * h;
  }

  finish(inp, dt) {
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    this.speed = Math.hypot(this.vx, this.vz);
    this.forwardSpeed = this.vx * sy + this.vz * cy;
    this.lateral = this.vx * cy - this.vz * sy;

    this.groundY = drivingHeight(this.x, this.z);
    const n = nearestRoad(this.x, this.z);
    this.onRoad = !!n && n.d <= (n.s.halfWidth ?? ROAD_HALF) + 0.8;

    // Drifting is a driving feel, not a score.
    this.drifting = this.speed > 12 && Math.abs(this.lateral) > 3.2;

    // Slope gravity for the next step (sampled once per frame, not per sub-step)
    const aheadH = drivingHeight(this.x + sy * 6, this.z + cy * 6);
    const behindH = drivingHeight(this.x - sy * 6, this.z - cy * 6);
    this.slopeAccel = Math.max(-3.4, Math.min(3.4, -9.81 * (aheadH - behindH) / 12));

    this.impact *= Math.exp(-dt * 2.5);

    // Automatic gearbox scaled to this car's top speed and redline
    const sp = Math.abs(this.forwardSpeed);
    const gearTop = [0.16, 0.29, 0.44, 0.61, 0.8, 1.0].map((f) => f * this.spec.topSpeed);
    let gi = 0;
    while (gi < gearTop.length - 1 && sp > gearTop[gi]) gi++;
    const low = gi > 0 ? gearTop[gi - 1] : 0;
    const high = gearTop[gi];
    const frac = Math.min(1, Math.max(0, (sp - low) / (high - low)));
    this.gear = this.forwardSpeed < -0.5 ? -1
      : sp >= 0.8 ? gi + 1
      : inp.throttle > 0 ? 1
      : inp.brake > 0 ? -1
      : 0;
    this.rpm = sp < 0.3 ? 900 + inp.throttle * 700 : 900 + frac * (this.spec.redline - 900);

    // ----- Smart auto-unstuck -----
    // Genuine immobilisation only: a pedal is held, the car is barely
    // moving AND has not displaced, for a sustained period. Normal
    // braking/parking (no pedal, or still rolling) never triggers it.
    this.recoveryCooldown = Math.max(0, this.recoveryCooldown - dt);
    const pedalHeld = inp.throttle > 0 || inp.brake > 0;
    if (pedalHeld && !inp.handbrake && this.speed < 0.45) {
      if (!this.stuckAnchor) this.stuckAnchor = { x: this.x, z: this.z };
      const displaced = Math.hypot(this.x - this.stuckAnchor.x, this.z - this.stuckAnchor.z);
      if (displaced > 2.2) {
        this.stuckAnchor = { x: this.x, z: this.z };
        this.stuckTime = 0;
      } else {
        this.stuckTime += dt;
      }
      if (this.stuckTime > 2.6 && this.recoveryCooldown <= 0) {
        if (this.recover()) {
          this.recoveryCooldown = 8; // anti-loop: no repeated recovery
          this.stuckTime = 0;
          this.stuckAnchor = null;
        } else {
          this.stuckTime = 0;
        }
      }
    } else {
      this.stuckTime = 0;
      this.stuckAnchor = null;
    }
  }

  // Find the nearest valid, clear road pose and place the car on it,
  // facing along the road in whichever direction is closer to the
  // current heading. Candidates are validated for collider clearance
  // over the whole car footprint, dry ground and sane grade, so
  // recovery never drops the car inside a wall/ramp/building/water.
  findRecoveryPose() {
    const samples = getSamples();
    const routes = getRoutes();
    const candidates = [];
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      const d2 = (s.x - this.x) ** 2 + (s.z - this.z) ** 2;
      if (d2 < 500 * 500) candidates.push({ s, d2, i });
    }
    candidates.sort((a, b) => a.d2 - b.d2);
    const radius = this.spec.radius;
    for (const { s, i } of candidates.slice(0, 900)) {
      if (groundHeight(s.x, s.z) < -0.2 && !s.bridge) continue;
      const route = routes[s.route];
      const local = i - route.start;
      const prev = samples[route.start + Math.max(0, local - 2)];
      const next = samples[route.start + Math.min(route.count - 1, local + 2)];
      if (prev && next && Math.abs(next.y - prev.y) > 3.2) continue; // too steep
      // Footprint clearance: centre + four corners of the car.
      const fx = s.tx;
      const fz = s.tz;
      const rx = fz;
      const rz = -fx;
      let clear = true;
      for (const [along, side] of [[0, 0], [2.3, 0.95], [2.3, -0.95], [-2.3, 0.95], [-2.3, -0.95]]) {
        const px = s.x + fx * along + rx * side;
        const pz = s.z + fz * along + rz * side;
        for (const c of [...nearbyColliders(px, pz, radius + 3), ...this.dynamicColliders]) {
          if (c.box) {
            const cos = Math.cos(c.yaw);
            const sin = Math.sin(c.yaw);
            const relX = px - c.x;
            const relZ = pz - c.z;
            const lx = relX * cos - relZ * sin;
            const lz = relX * sin + relZ * cos;
            if (Math.abs(lx) < c.halfW + radius * 0.72 && Math.abs(lz) < c.halfD + radius * 0.72) {
              clear = false;
              break;
            }
          } else if (Math.hypot(px - c.x, pz - c.z) < c.r + radius * 0.72) {
            clear = false;
            break;
          }
        }
        if (!clear) break;
      }
      if (!clear) continue;
      const yawFwd = Math.atan2(s.tx, s.tz);
      const yawBack = yawFwd + Math.PI;
      const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const yaw = angDiff(yawFwd, this.yaw) <= angDiff(yawBack, this.yaw) ? yawFwd : yawBack;
      return { x: s.x, z: s.z, yaw, route: route.name };
    }
    return null;
  }

  recover() {
    const pose = this.findRecoveryPose();
    if (!pose) return null;
    this.reset(pose.x, pose.z, pose.yaw);
    this.recoveryCount++;
    return pose;
  }
}
