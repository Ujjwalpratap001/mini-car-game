import * as THREE from 'three';
import { drivingHeight } from './roads.js';
import { buildDefender } from './defender.js';

// Builds a low, wide sports car from extruded profiles and detail meshes.
// The car's front points along local +Z. Wheel bottoms sit at y = 0.
export function buildCar(colorHex, vehicleType = 'sports') {
  if (vehicleType === 'defender') return buildDefender();
  const root = new THREE.Group();
  const tilt = new THREE.Group();   // body roll and pitch live here
  const shell = new THREE.Group();  // body, cabin and details
  root.add(tilt);
  tilt.add(shell);

  const paint = new THREE.MeshPhysicalMaterial({
    color: colorHex, metalness: 0.18, roughness: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.7 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x101e2c, metalness: 0.1, roughness: 0.06, clearcoat: 1,
    clearcoatRoughness: 0.02, envMapIntensity: 1.7
  });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 1, roughness: 0.18 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.4 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xcfeaff, emissiveIntensity: 2.6 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2b3d, emissive: 0xff0022, emissiveIntensity: 2.0 });

  function extrudeSide(shape, width, bevel) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 10
    });
    // Shape x runs along the car's length, extrusion becomes the width
    return geo.translate(0, 0, -width / 2).rotateY(-Math.PI / 2);
  }

  function mesh(geo, mat, pos, rot) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    if (pos) m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    shell.add(m);
    return m;
  }

  // Body side profile
  const body = new THREE.Shape();
  body.moveTo(-2.12, 0.32);
  body.lineTo(-2.2, 0.6);
  body.quadraticCurveTo(-2.2, 0.9, -1.9, 0.94);
  body.lineTo(-1.1, 1.0);
  body.lineTo(0.7, 1.0);
  body.quadraticCurveTo(1.25, 0.98, 1.6, 0.86);
  body.quadraticCurveTo(2.15, 0.74, 2.2, 0.55);
  body.lineTo(2.15, 0.32);
  body.closePath();
  mesh(extrudeSide(body, 1.9, 0.06), paint);

  // Glass cabin
  const cabin = new THREE.Shape();
  cabin.moveTo(-1.12, 1.0);
  cabin.lineTo(-0.86, 1.28);
  cabin.quadraticCurveTo(-0.5, 1.36, 0.15, 1.33);
  cabin.quadraticCurveTo(0.45, 1.27, 0.65, 1.0);
  cabin.closePath();
  mesh(extrudeSide(cabin, 1.5, 0), glass);

  // Details
  mesh(new THREE.BoxGeometry(0.1, 0.12, 3.5), dark, [-0.98, 0.34, 0]);
  mesh(new THREE.BoxGeometry(0.1, 0.12, 3.5), dark, [0.98, 0.34, 0]);
  mesh(new THREE.BoxGeometry(0.28, 0.02, 3.6), white, [0, 1.01, 0.1]);
  mesh(new THREE.BoxGeometry(0.5, 0.12, 0.06), headMat, [-0.62, 0.8, 2.14]);
  mesh(new THREE.BoxGeometry(0.5, 0.12, 0.06), headMat, [0.62, 0.8, 2.14]);
  mesh(new THREE.BoxGeometry(0.52, 0.1, 0.06), tailMat, [-0.66, 0.8, -2.17]);
  mesh(new THREE.BoxGeometry(0.52, 0.1, 0.06), tailMat, [0.66, 0.8, -2.17]);
  mesh(new THREE.BoxGeometry(0.8, 0.1, 0.05), dark, [0, 0.5, 2.16]);
  mesh(new THREE.BoxGeometry(1.9, 0.06, 0.32), paint, [0, 1.2, -1.85]);
  mesh(new THREE.BoxGeometry(0.06, 0.2, 0.1), dark, [-0.7, 1.1, -1.85]);
  mesh(new THREE.BoxGeometry(0.06, 0.2, 0.1), dark, [0.7, 1.1, -1.85]);
  mesh(new THREE.BoxGeometry(0.18, 0.12, 0.2), paint, [-1.0, 1.05, 0.4]);
  mesh(new THREE.BoxGeometry(0.18, 0.12, 0.2), paint, [1.0, 1.05, 0.4]);
  for (const x of [-0.45, 0.45]) {
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 10).rotateX(Math.PI / 2), chrome, [x, 0.4, -2.2]);
  }

  // Wheels: pivot (steering) > spin (rolling)
  const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 24).rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 16).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.32, 10).rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.9 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.5 });

  const wheels = [];
  for (const [x, z, front] of [[-0.95, 1.4, true], [0.95, 1.4, true], [-0.95, -1.4, false], [0.95, -1.4, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.37, z);
    const spin = new THREE.Group();
    pivot.add(spin);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, hubMat);
    const hub = new THREE.Mesh(hubGeo, chrome);
    for (const m of [tire, rim, hub]) {
      m.castShadow = true;
      spin.add(m);
    }
    // Five spokes + brake disc on the outer face
    const outer = x < 0 ? -0.16 : 0.16;
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.03, 20).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 0.85, roughness: 0.35 }));
    disc.position.x = outer * 0.7;
    spin.add(disc);
    for (let sp = 0; sp < 5; sp++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.09), chrome);
      const a = (sp / 5) * Math.PI * 2;
      spoke.position.set(outer, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      spoke.rotation.x = -a;
      spoke.castShadow = true;
      spin.add(spoke);
    }
    tilt.add(pivot);
    wheels.push({ pivot, spin, front, radius: 0.37 });
  }

  return {
    root, tilt, shell, wheels, body: null, paint,
    brakeMats: [tailMat], headMats: [headMat],
    exhausts: [[-0.45, 0.4, -2.32], [0.45, 0.4, -2.32]]
  };
}

// Cockpit dashboard. Attached to the camera, so it stays in view in cockpit mode.
export function buildDashboard() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.8 });
  const cover = new THREE.MeshStandardMaterial({ color: 0x1f232b, roughness: 0.7 });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 0.42), dark);
  dash.position.set(0, -0.5, -0.9);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.5), cover);
  top.position.set(0, -0.33, -0.9);
  g.add(dash, top);

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 10, 28), dark);
  wheel.position.set(-0.3, -0.72, -0.6);
  wheel.rotation.x = -0.35;
  g.add(wheel);

  for (const x of [-0.95, 0.95]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.12), cover);
    pillar.position.set(x, -0.2, -0.9);
    g.add(pillar);
  }
  return g;
}


// Places the car at the tyre contact height and smoothly damps chassis motion.
export function syncCar(car, v, dt, hidden, input = {}) {
  car.root.visible = !hidden;
  car.root.position.set(v.x, v.groundY, v.z);
  car.root.rotation.y = v.yaw;

  // Interpolated road heights prevent the chassis from reacting to individual road samples.
  const sy = Math.sin(v.yaw);
  const cy = Math.cos(v.yaw);
  const fh = drivingHeight(v.x + sy * 2.2, v.z + cy * 2.2);
  const bh = drivingHeight(v.x - sy * 2.2, v.z - cy * 2.2);
  const terrainPitch = -Math.atan2(fh - bh, 4.4);
  // Suspension tuning: stiffer = less body movement, faster settling.
  const stiffness = v.tuning?.suspension ?? 1;
  const compliance = 1 / stiffness;
  const accelPitch = THREE.MathUtils.clamp(-v.accel * 0.0018 * compliance, -0.04, 0.04);
  const targetPitch = THREE.MathUtils.clamp(terrainPitch + accelPitch, -0.16, 0.16);
  const targetRoll = THREE.MathUtils.clamp(
    -v.yawRate * Math.min(v.speed, 35) * 0.0022 * compliance,
    -0.07,
    0.07
  );

  const pitchBlend = 1 - Math.exp(-dt * 4.5 * stiffness);
  const rollBlend = 1 - Math.exp(-dt * 5 * stiffness);
  car.tilt.rotation.x += (targetPitch - car.tilt.rotation.x) * pitchBlend;
  car.tilt.rotation.z += (targetRoll - car.tilt.rotation.z) * rollBlend;

  for (const w of car.wheels) {
    w.spin.rotation.x -= (v.forwardSpeed * dt) / (w.radius || 0.37);
    if (w.front) w.pivot.rotation.y = v.steerAngle;
  }

  // Brake lights flare under braking; headlights stay on for the sunset world.
  const braking = (input.brake ?? 0) > 0 && v.forwardSpeed > 0.5;
  for (const mat of car.brakeMats || []) {
    mat.emissiveIntensity += ((braking ? 3.4 : 1.3) - mat.emissiveIntensity) * Math.min(1, dt * 14);
  }
  for (const mat of car.headMats || []) mat.emissiveIntensity = 2.1;
}

