import { groundHeight, drivingHeight, nearestRoad } from './roads.js';
import { nearbyColliders } from './scenery.js';
import { ROAD_HALF } from './config.js';

// Arcade vehicle model. Tuned by feel, not by real-world data.
export const CAR = {
  WHEELBASE: 2.79,  // Defender 110 wheelbase in metres
  ENGINE: 10,       // max engine acceleration, m/s^2 at standstill
  BRAKE: 20,        // braking deceleration, m/s^2
  REVERSE: 6,       // reverse acceleration
  MAX_FWD: 82,      // top forward speed, m/s (about 295 km/h)
  MAX_REV: 14,      // top reverse speed, m/s
  DRAG: 0.0042,     // air drag (quadratic)
  ROLL: 0.5,        // rolling resistance
  HANDBRAKE: 9,     // handbrake deceleration, m/s^2
  RADIUS: 1.35,     // arcade obstacle radius, slightly larger for the 110 body
  MAX_LATERAL_ACCEL: 10,
  MAX_STEER_ANGLE: 0.4
};

const GEAR_TOP = [13, 24, 36, 50, 66, 82]; // speed where each gear runs out (m/s)

// Player tuning multipliers (1 = stock). Set from the settings sliders.
export const DEFAULT_TUNING = Object.freeze({
  acceleration: 1, topSpeed: 1, steering: 1, drift: 1,
  suspension: 1, brake: 1, nitro: 1
});
export function clampTuning(t = {}) {
  const out = { ...DEFAULT_TUNING };
  for (const k of Object.keys(DEFAULT_TUNING)) {
    const v = Number(t[k]);
    if (Number.isFinite(v)) out[k] = Math.min(1.6, Math.max(0.5, v));
  }
  return out;
}
const LIMIT = 1985; // Keep the car inside the extended 4 km world.

export class Vehicle {
  constructor(tuning) {
    this.tuning = clampTuning(tuning);
    this.reset(0, 0, 0);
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
      nitro: 0.65,        // 0..1 tank
      nitroActive: false,
      drifting: false,
      driftScore: 0,      // banked total
      driftCombo: 0,      // current chain multiplier
      driftChain: 0,      // points in the current chain
      groundY: drivingHeight(x, z)
    });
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
    const topSpeed = CAR.MAX_FWD * tune.topSpeed * (this.nitroActive ? 1.22 : 1);
    let a = 0;
    if (T > 0) {
      if (vf < -0.5) {
        a += CAR.BRAKE * tune.brake * T; // pressing forward while reversing brakes first
      } else {
        const k = Math.max(0, vf) / topSpeed;
        a += CAR.ENGINE * tune.acceleration * T * Math.max(0, 1 - k * k);
      }
    }
    if (this.nitroActive && vf > -0.5) a += 7.5 * tune.nitro;
    if (B > 0) {
      if (vf > 0.5) a -= CAR.BRAKE * tune.brake * B;
      else if (vf > -CAR.MAX_REV) a -= CAR.REVERSE * B;
    }
    a -= CAR.DRAG * vf * Math.abs(vf);
    if (T === 0 && B === 0 && vf !== 0) a -= CAR.ROLL * Math.sign(vf);
    if (!this.onRoad && vf !== 0) a -= 3 * Math.sign(vf); // grass and gravel drag

    const prev = vf;
    vf += a * h;
    if (T === 0 && prev !== 0 && Math.sign(prev) !== Math.sign(vf)) vf = 0; // no jitter at standstill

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
      CAR.MAX_STEER_ANGLE * tune.steering,
      Math.atan((CAR.MAX_LATERAL_ACCEL * tune.steering * CAR.WHEELBASE) / Math.max(sp * sp, 1))
    );
    // In the chase view (+Z forward), screen-right corresponds to negative world yaw.
    const target = -inp.steer * maxSteer;
    this.steerAngle += (target - this.steerAngle) * Math.min(1, h * 10);

    let yawRate = sp > 0.2 ? (vf * Math.tan(this.steerAngle)) / CAR.WHEELBASE : 0;
    // Handbrake adds a controlled drift rotation in the same screen direction.
    if (inp.handbrake && sp > 6) {
      yawRate -= inp.steer * 0.7 * tune.drift * Math.min(1, sp / 22) * Math.sign(vf);
    }
    this.yawRate = yawRate;

    // ----- Lateral grip: tyres resist sliding sideways -----
    const grip = inp.handbrake ? 1.2 / tune.drift : this.onRoad ? 7 : 3.5;
    vr *= Math.exp(-grip * h);

    // Rebuild world velocity from the body frame before the car turns
    this.vx = sy * vf + cy * vr;
    this.vz = cy * vf - sy * vr;

    // ----- Move, then resolve water and obstacles -----
    let nx = this.x + this.vx * h;
    let nz = this.z + this.vz * h;

    if (groundHeight(nx, nz) < -0.2) {
      // Water is a wall (bridges and shorelines are fine)
      this.vx *= -0.3;
      this.vz *= -0.3;
      this.impact = Math.min(1, this.impact + 0.3);
      nx = this.x;
      nz = this.z;
    }

    for (const c of nearbyColliders(nx, nz, CAR.RADIUS + 3)) {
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
        if (dist < CAR.RADIUS) {
          if (dist < 1e-4) {
            // Centre inside the box: push out along the shallowest axis.
            const penX = c.halfW - Math.abs(localX);
            const penZ = c.halfD - Math.abs(localZ);
            if (penX < penZ) { pushX = Math.sign(localX || 1); pushZ = 0; }
            else { pushX = 0; pushZ = Math.sign(localZ || 1); }
            const outX = clampedX + pushX * CAR.RADIUS;
            const outZ = clampedZ + pushZ * CAR.RADIUS;
            nx = c.x + outX * cos + outZ * sin;
            nz = c.z - outX * sin + outZ * cos;
          } else {
            pushX /= dist;
            pushZ /= dist;
            const outX = clampedX + pushX * CAR.RADIUS;
            const outZ = clampedZ + pushZ * CAR.RADIUS;
            nx = c.x + outX * cos + outZ * sin;
            nz = c.z - outX * sin + outZ * cos;
          }
          const worldPushX = pushX * cos + pushZ * sin;
          const worldPushZ = -pushX * sin + pushZ * cos;
          const vn = this.vx * worldPushX + this.vz * worldPushZ;
          if (vn < 0) {
            this.vx -= 1.25 * vn * worldPushX;
            this.vz -= 1.25 * vn * worldPushZ;
            this.impact = Math.min(1, this.impact + Math.abs(vn) * 0.05);
          }
        }
        continue;
      }
      let dx = nx - c.x;
      let dz = nz - c.z;
      const d = Math.hypot(dx, dz);
      const min = CAR.RADIUS + c.r;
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
          this.vx -= 1.3 * vn * dx;
          this.vz -= 1.3 * vn * dz;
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

    // Nitro: drains while boosting, refills slowly and faster while drifting.
    const wantsNitro = !!inp.nitro && inp.throttle > 0 && this.forwardSpeed > 2;
    this.nitroActive = wantsNitro && this.nitro > 0.01;
    if (this.nitroActive) this.nitro = Math.max(0, this.nitro - dt * 0.3);
    else this.nitro = Math.min(1, this.nitro + dt * (this.drifting ? 0.09 : 0.035));

    // Drift scoring: sideways slip at speed builds a combo chain.
    this.drifting = this.speed > 12 && Math.abs(this.lateral) > 3.2;
    if (this.drifting) {
      this.driftCombo = Math.min(5, this.driftCombo + dt * 0.7);
      this.driftChain += Math.abs(this.lateral) * this.speed * dt * (1 + this.driftCombo);
    } else if (this.driftChain > 0) {
      this.driftScore += Math.round(this.driftChain);
      this.driftChain = 0;
      this.driftCombo = 0;
    }

    this.impact *= Math.exp(-dt * 2.5);

    // Simple automatic gearbox and RPM model for the HUD
    const sp = Math.abs(this.forwardSpeed);
    let gi = 0;
    while (gi < GEAR_TOP.length - 1 && sp > GEAR_TOP[gi]) gi++;
    const low = gi > 0 ? GEAR_TOP[gi - 1] : 0;
    const high = GEAR_TOP[gi];
    const frac = Math.min(1, Math.max(0, (sp - low) / (high - low)));
    this.gear = this.forwardSpeed < -0.5 ? -1 : sp < 0.8 ? 0 : gi + 1;
    this.rpm = sp < 0.3 ? 900 + inp.throttle * 600 : 900 + frac * 6100;
  }
}
