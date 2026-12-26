import * as THREE from 'three';

// Pooled driving effects: tyre smoke, skid marks, off-road dust and exhaust haze.
// Everything is pre-allocated and reused; nothing is created per frame.
const SMOKE_COUNT = 220;
const SKID_COUNT = 700;

function smokeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(235,238,242,0.85)');
  grad.addColorStop(0.55, 'rgba(210,215,222,0.38)');
  grad.addColorStop(1, 'rgba(200,205,212,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DrivingEffects {
  constructor(scene) {
    this.scene = scene;
    this.smoke = [];
    this.smokeIndex = 0;
    this.smokeTimer = 0;
    const smokeMat = new THREE.SpriteMaterial({
      map: smokeTexture(), transparent: true, opacity: 0.55, depthWrite: false
    });
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const sprite = new THREE.Sprite(smokeMat.clone());
      sprite.visible = false;
      sprite.scale.set(1, 1, 1);
      scene.add(sprite);
      this.smoke.push({ sprite, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
    }

    // Skid marks: one instanced mesh used as a ring buffer of dark quads.
    this.skidIndex = 0;
    this.skidTimer = 0;
    this.skids = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.34, 1.6).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x14161a, transparent: true, opacity: 0.55, depthWrite: false }),
      SKID_COUNT
    );
    this.skids.frustumCulled = false;
    this.skids.renderOrder = 2;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < SKID_COUNT; i++) this.skids.setMatrixAt(i, zero);
    this.skids.instanceMatrix.needsUpdate = true;
    scene.add(this.skids);
    this.dummy = new THREE.Object3D();

    this.time = 0;
  }

  spawnSmoke(x, y, z, strength) {
    const p = this.smoke[this.smokeIndex];
    this.smokeIndex = (this.smokeIndex + 1) % SMOKE_COUNT;
    p.life = p.maxLife = 0.7 + Math.random() * 0.7;
    p.sprite.visible = true;
    p.sprite.position.set(x + (Math.random() - 0.5) * 0.4, y + 0.25, z + (Math.random() - 0.5) * 0.4);
    p.sprite.scale.setScalar(0.8 + strength * 0.5);
    p.sprite.material.opacity = 0.32 + strength * 0.25;
    p.vx = (Math.random() - 0.5) * 1.6;
    p.vy = 1.1 + Math.random() * 0.9;
    p.vz = (Math.random() - 0.5) * 1.6;
  }

  addSkid(x, y, z, yaw) {
    this.dummy.position.set(x, y + 0.04, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();
    this.skids.setMatrixAt(this.skidIndex, this.dummy.matrix);
    this.skidIndex = (this.skidIndex + 1) % SKID_COUNT;
    this.skids.instanceMatrix.needsUpdate = true;
  }

  // v = Vehicle, exhaustOffsets = local [x,y,z] pairs on the car model
  update(v, dt, exhaustOffsets = [[-0.45, 0.4, -2.25], [0.45, 0.4, -2.25]]) {
    this.time += dt;
    const sy = Math.sin(v.yaw);
    const cy = Math.cos(v.yaw);
    const toWorld = ([lx, ly, lz]) => [
      v.x + lx * cy + lz * sy,
      v.groundY + ly,
      v.z - lx * sy + lz * cy
    ];

    const sliding = v.drifting || (Math.abs(v.lateral) > 2.4 && v.speed > 9);
    this.smokeTimer -= dt;
    this.skidTimer -= dt;
    if (sliding) {
      const strength = Math.min(1, Math.abs(v.lateral) / 9);
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.03;
        for (const side of [-0.85, 0.85]) {
          const [x, y, z] = toWorld([side, 0.15, -1.45]);
          this.spawnSmoke(x, y, z, strength);
        }
      }
      if (this.skidTimer <= 0) {
        this.skidTimer = 0.045;
        const velYaw = Math.atan2(v.vx, v.vz);
        for (const side of [-0.85, 0.85]) {
          const [x, y, z] = toWorld([side, 0.02, -1.45]);
          this.addSkid(x, y, z, velYaw);
        }
      }
    }

    for (const p of this.smoke) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const grow = 1 + dt * 1.9;
      p.sprite.scale.multiplyScalar(grow);
      p.sprite.material.opacity = Math.min(p.sprite.material.opacity, (p.life / p.maxLife) * 0.55);
    }

    // Dust kicked up off-road, and a soft exhaust haze under hard throttle
    if (!v.onRoad && v.speed > 7 && this.smokeTimer <= 0) {
      this.smokeTimer = 0.05;
      for (const side of [-0.85, 0.85]) {
        const [x, y, z] = toWorld([side, 0.2, -1.5]);
        this.spawnSmoke(x, y, z, 0.55);
      }
    }
  }
}
