import * as THREE from 'three';

// Chase, close and cockpit views. Camera yaw lags behind the car while steering,
// so turns feel weighty and drifts look natural.
const MODES = [
  { name: 'CHASE CAM', dist: 7.8, height: 2.7, look: 1.2, fov: 62, follow: 6 },
  { name: 'CLOSE CAM', dist: 4.6, height: 1.7, look: 1.0, fov: 68, follow: 9 },
  { name: 'COCKPIT', cockpit: true, fov: 72, follow: 40 }
];

function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = 0;
    this.yaw = 0;
    this.fov = MODES[0].fov;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.tmpA = new THREE.Vector3();
    this.tmpB = new THREE.Vector3();
    this.snap = true;
  }

  get current() {
    return MODES[this.mode];
  }

  cycle() {
    this.mode = (this.mode + 1) % MODES.length;
    this.snap = true;
    return MODES[this.mode].name;
  }

  update(v, dt, groundFn) {
    const m = this.current;
    if (this.snap) this.yaw = v.yaw;

    const yawFollow = m.cockpit ? 40 : 4.5;
    this.yaw += angleDiff(this.yaw, v.yaw) * (1 - Math.exp(-yawFollow * dt));

    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const sp = v.speed;

    let px, py, pz, lx, ly, lz;
    if (m.cockpit) {
      px = v.x + fx * 0.35;
      py = v.groundY + 1.2;
      pz = v.z + fz * 0.35;
      lx = v.x + fx * 40;
      ly = v.groundY + 1.05;
      lz = v.z + fz * 40;
    } else {
      const d = m.dist + Math.min(2.5, sp * 0.02);
      px = v.x - fx * d;
      py = v.groundY + m.height + Math.min(0.6, sp * 0.004);
      pz = v.z - fz * d;
      const ahead = m.look * 5 + Math.min(12, sp * 0.14);
      lx = v.x + fx * ahead;
      ly = v.groundY + m.look;
      lz = v.z + fz * ahead;
    }

    // Never dip below the ground
    const clearance = groundFn(px, pz) + 1.0;
    if (py < clearance) py = clearance;

    const a = this.snap ? 1 : 1 - Math.exp(-m.follow * dt);
    this.pos.lerp(this.tmpA.set(px, py, pz), a);
    const b = this.snap ? 1 : 1 - Math.exp(-m.follow * 1.5 * dt);
    this.look.lerp(this.tmpB.set(lx, ly, lz), b);
    this.snap = false;

    this.camera.position.copy(this.pos);
    // Subtle high-speed / nitro shake on top of impact shake.
    const speedShake = Math.max(0, (sp - 48) / 60) * 0.05 + (v.nitroActive ? 0.045 : 0);
    const shake = v.impact * 0.12 + speedShake;
    if (shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.lookAt(this.look);

    // FOV widens with speed for a sense of velocity
    const targetFov = m.fov + Math.min(14, sp * 0.14) + (v.nitroActive ? 5 : 0);
    this.fov += (targetFov - this.fov) * (1 - Math.exp(-3 * dt));
    if (Math.abs(this.camera.fov - this.fov) > 0.02) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
