import * as THREE from 'three';
import { drivingHeight } from './roads.js';
import { buildDefender } from './defender.js';

// Six distinct procedural premium cars (original fictional designs).
// Front points along local +Z, wheel bottoms at y = 0. Each type has its own
// proportions, cabin, wheels and details — not recolors of one model.
const PROFILES = {
  sports: {
    length: 4.4, width: 1.9, wheelR: 0.37, wheelW: 0.3, axle: 1.4, track: 0.95,
    body: [[-2.12, 0.32], [-2.2, 0.62], [-1.9, 0.94], [-1.1, 1.0], [0.7, 1.0], [1.6, 0.86], [2.2, 0.55], [2.15, 0.32]],
    cabin: [[-1.12, 1.0], [-0.86, 1.28], [-0.5, 1.36], [0.15, 1.33], [0.65, 1.0]],
    cabinW: 1.5, spoiler: true, stripe: true
  },
  supercar: {
    length: 4.7, width: 2.04, wheelR: 0.36, wheelW: 0.34, axle: 1.48, track: 1.0,
    body: [[-2.3, 0.26], [-2.36, 0.58], [-2.05, 0.82], [-1.2, 0.88], [0.5, 0.84], [1.7, 0.66], [2.36, 0.42], [2.3, 0.26]],
    cabin: [[-1.25, 0.86], [-0.95, 1.1], [-0.45, 1.18], [0.25, 1.14], [0.85, 0.84]],
    cabinW: 1.56, wing: true, intakes: true, doors: true
  },
  muscle: {
    length: 5.0, width: 1.98, wheelR: 0.39, wheelW: 0.34, axle: 1.55, track: 0.97,
    body: [[-2.42, 0.36], [-2.5, 0.78], [-2.3, 0.98], [-1.5, 1.02], [0.2, 1.02], [1.9, 0.98], [2.48, 0.82], [2.42, 0.36]],
    cabin: [[-1.55, 1.02], [-1.3, 1.36], [-0.7, 1.42], [-0.05, 1.38], [0.35, 1.02]],
    cabinW: 1.62, chromeBumpers: true, roundLights: true, stripes: true, hoodScoop: true
  },
  suv: {
    length: 4.85, width: 2.0, wheelR: 0.42, wheelW: 0.32, axle: 1.5, track: 0.98,
    body: [[-2.36, 0.4], [-2.42, 0.95], [-2.2, 1.18], [0.9, 1.18], [1.95, 1.05], [2.42, 0.78], [2.36, 0.4]],
    cabin: [[-2.05, 1.18], [-1.95, 1.72], [-1.2, 1.8], [0.45, 1.78], [1.05, 1.18]],
    cabinW: 1.78, roofRails: true, runningBoards: true, grille: true
  },
  sedan: {
    length: 5.05, width: 1.92, wheelR: 0.37, wheelW: 0.28, axle: 1.58, track: 0.94,
    body: [[-2.45, 0.34], [-2.52, 0.72], [-2.25, 0.96], [-1.4, 1.0], [0.9, 0.98], [2.05, 0.88], [2.52, 0.62], [2.45, 0.34]],
    cabin: [[-1.6, 1.0], [-1.25, 1.38], [-0.5, 1.45], [0.45, 1.42], [1.05, 1.0]],
    cabinW: 1.66, chromeTrim: true, doorLines: true
  }
};

export function buildCar(colorHex, vehicleType = 'sports', accentHex = 0xffffff) {
  if (vehicleType === 'defender') {
    const d = buildDefender(colorHex);
    addContactShadow(d.root, 2.6, 5.4);
    return d;
  }
  const P = PROFILES[vehicleType] || PROFILES.sports;
  const root = new THREE.Group();
  root.name = `Velocity_${vehicleType}`;
  const tilt = new THREE.Group();
  const shell = new THREE.Group();
  root.add(tilt);
  tilt.add(shell);
  addContactShadow(root, P.width + 0.7, P.length + 0.9);

  const paint = new THREE.MeshPhysicalMaterial({
    color: colorHex, metalness: 0.32, roughness: 0.26,
    clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.7
  });
  const accent = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.45, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.72 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x10202f, metalness: 0.15, roughness: 0.04, clearcoat: 1,
    clearcoatRoughness: 0.02, envMapIntensity: 2.0
  });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 1, roughness: 0.14 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xcfeaff, emissiveIntensity: 2.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2b3d, emissive: 0xff0022, emissiveIntensity: 1.9 });

  function mesh(geo, mat, pos, rot, parent = shell) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    if (pos) m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    parent.add(m);
    return m;
  }

  // Lofted body: superellipse cross-sections swept along the car. Width
  // tapers at nose/tail and swells over the wheel arches, so the car reads
  // as a sculpted body in plan view instead of an extruded slab.
  function loft(sections, radial = 24, expX = 0.62, expY = 0.78) {
    const pos = [];
    const idx = [];
    sections.forEach((s) => {
      const cy = (s.y0 + s.y1) / 2;
      const hy = (s.y1 - s.y0) / 2;
      for (let i = 0; i < radial; i++) {
        const a = (i / radial) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const x = s.w * Math.sign(ca) * Math.pow(Math.abs(ca), expX);
        const y = cy + hy * Math.sign(sa) * Math.pow(Math.abs(sa), expY);
        pos.push(x, y, s.z);
      }
    });
    for (let sIdx = 0; sIdx < sections.length - 1; sIdx++) {
      for (let i = 0; i < radial; i++) {
        const a = sIdx * radial + i;
        const b = sIdx * radial + ((i + 1) % radial);
        const c = a + radial;
        const d = b + radial;
        idx.push(a, c, b, b, c, d);
      }
    }
    // End caps (fan to section centre)
    const cap = (sIdx, flip) => {
      const s = sections[sIdx];
      const ci = pos.length / 3;
      pos.push(0, (s.y0 + s.y1) / 2, s.z);
      for (let i = 0; i < radial; i++) {
        const a = sIdx * radial + i;
        const b = sIdx * radial + ((i + 1) % radial);
        if (flip) idx.push(ci, b, a); else idx.push(ci, a, b);
      }
    };
    cap(0, true);
    cap(sections.length - 1, false);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  const halfL = P.length / 2;
  const halfW = P.width / 2;
  const beltY = Math.max(...P.body.map((p) => p[1]));
  const groundClear = vehicleType === 'suv' ? 0.3 : 0.17;

  // Body sections from the side profile, with plan-view taper + fender swell
  const bodySections = [];
  const STEPS = 26;
  const profileTop = (z) => {
    const pts = P.body;
    for (let i = 1; i < pts.length; i++) {
      if (z <= pts[i][0]) {
        const [z0, y0] = pts[i - 1];
        const [z1, y1] = pts[i];
        const t = Math.min(1, Math.max(0, (z - z0) / (z1 - z0 || 0.0001)));
        return y0 + (y1 - y0) * (t * t * (3 - 2 * t));
      }
    }
    return pts[pts.length - 1][1];
  };
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const z = -halfL + t * P.length;
    const endTaper = 0.8 + 0.2 * Math.sin(Math.min(1, Math.min(t, 1 - t) * 4.2) * Math.PI / 2);
    const fender = 1 + 0.035 * Math.exp(-Math.pow((Math.abs(z) - P.axle) / 0.55, 2));
    const noseDrop = z > halfL * 0.55 ? 1 - (z - halfL * 0.55) / (halfL * 0.45) * 0.06 : 1;
    bodySections.push({
      z,
      w: halfW * endTaper * fender * noseDrop,
      y0: groundClear + 0.16 * Math.pow(Math.abs(t - 0.5) * 2, 3),
      y1: profileTop(z)
    });
  }
  mesh(loft(bodySections), paint);

  // Glasshouse: narrower loft, painted roof panel, pillars and chrome beltline
  const cabinZ0 = P.cabin[0][0];
  const cabinZ1 = P.cabin[P.cabin.length - 1][0];
  const cabinTop = (z) => {
    const pts = P.cabin;
    for (let i = 1; i < pts.length; i++) {
      if (z <= pts[i][0]) {
        const [z0, y0] = pts[i - 1];
        const [z1, y1] = pts[i];
        const t = Math.min(1, Math.max(0, (z - z0) / (z1 - z0 || 0.0001)));
        return y0 + (y1 - y0) * (t * t * (3 - 2 * t));
      }
    }
    return pts[pts.length - 1][1];
  };
  const cabinSections = [];
  const roofSections = [];
  const CSTEPS = 18;
  for (let i = 0; i <= CSTEPS; i++) {
    const t = i / CSTEPS;
    const z = cabinZ0 + t * (cabinZ1 - cabinZ0);
    const taper = 0.72 + 0.28 * Math.sin(Math.min(1, Math.min(t, 1 - t) * 3.4) * Math.PI / 2);
    const top = cabinTop(z);
    cabinSections.push({ z, w: (P.cabinW / 2) * taper, y0: beltY - 0.14, y1: top });
    if (t > 0.14 && t < 0.9) {
      roofSections.push({ z, w: (P.cabinW / 2) * taper * 0.94, y0: top - 0.075, y1: top + 0.012 });
    }
  }
  mesh(loft(cabinSections, 22, 0.58, 0.72), glass);
  if (roofSections.length > 2) mesh(loft(roofSections, 18, 0.6, 0.9), paint);
  const roofY = Math.max(...P.cabin.map((p) => p[1]));

  // Side details: skirt, crease, door shut-lines, handles, mirrors, intakes
  for (const side of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.07, 0.16, P.length * 0.72), dark, [side * (halfW - 0.04), 0.3, 0]);
    const crease = mesh(new THREE.BoxGeometry(0.025, 0.035, P.length * 0.66),
      vehicleType === 'sedan' || vehicleType === 'suv' ? chrome : accent,
      [side * (halfW + 0.005), beltY - 0.24, -0.05]);
    crease.rotation.x = vehicleType === 'supercar' ? 0.06 : 0;
    for (const z of [0.62, -0.5]) {
      mesh(new THREE.BoxGeometry(0.018, beltY - 0.42, 0.028), dark,
        [side * (halfW + 0.002), (beltY + 0.34) / 2, z]);
    }
    for (const z of [0.32, -0.78]) {
      mesh(new THREE.BoxGeometry(0.035, 0.045, 0.3), chrome, [side * (halfW + 0.015), beltY - 0.15, z]);
    }
    // Mirror on a short stem with glass face
    const mirrorZ = cabinZ1 - 0.28;
    mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), dark, [side * (halfW + 0.05), beltY + 0.13, mirrorZ]);
    const mirror = mesh(new THREE.SphereGeometry(0.13, 14, 10), paint,
      [side * (halfW + 0.15), beltY + 0.17, mirrorZ]);
    mirror.scale.set(0.55, 0.72, 1.25);
    const mirrorGlass = mesh(new THREE.SphereGeometry(0.105, 12, 8), glass,
      [side * (halfW + 0.16), beltY + 0.17, mirrorZ - 0.09]);
    mirrorGlass.scale.set(0.4, 0.62, 0.9);
    if (P.intakes) {
      const intake = mesh(new THREE.BoxGeometry(0.07, 0.36, 1.0), dark, [side * (halfW - 0.03), 0.56, -1.18]);
      intake.rotation.x = 0.1;
      mesh(new THREE.BoxGeometry(0.05, 0.07, 1.0), accent, [side * (halfW + 0.005), 0.78, -1.18]);
    }
    if (P.runningBoards) {
      mesh(new THREE.BoxGeometry(0.26, 0.07, 2.3), dark, [side * (halfW + 0.07), 0.34, 0]);
    }
    if (P.roofRails) {
      mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 8).rotateX(Math.PI / 2), chrome,
        [side * 0.7, roofY + 0.06, -0.55]);
      for (const z of [-1.65, 0.55]) {
        mesh(new THREE.BoxGeometry(0.06, 0.09, 0.12), dark, [side * 0.7, roofY + 0.01, z]);
      }
    }
    // B-pillar + window chrome
    mesh(new THREE.BoxGeometry(0.03, roofY - beltY - 0.02, 0.09), dark,
      [side * (P.cabinW / 2 - 0.015), (roofY + beltY) / 2, -0.18]);
  }

  // Front / rear treatment
  const capsule = (w, h, d) => {
    const s = new THREE.Shape();
    const r = h / 2;
    s.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5);
    s.absarc(w / 2 - r, 0, r, Math.PI * 1.5, Math.PI / 2);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 10 });
  };
  if (P.roundLights) {
    for (const side of [-1, 1]) {
      mesh(new THREE.TorusGeometry(0.185, 0.035, 8, 22), chrome, [side * 0.68, 0.82, halfL - 0.03]);
      mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.07, 20).rotateX(Math.PI / 2), headMat, [side * 0.68, 0.82, halfL - 0.04]);
      mesh(capsule(0.58, 0.14, 0.05), tailMat, [side * 0.6, 0.82, -halfL - 0.02]);
    }
    mesh(new THREE.BoxGeometry(1.18, 0.36, 0.07), dark, [0, 0.7, halfL - 0.03]);
    for (let i = 0; i < 5; i++) {
      mesh(new THREE.BoxGeometry(1.1, 0.035, 0.03), chrome, [0, 0.56 + i * 0.075, halfL + 0.005]);
    }
  } else {
    const lightW = vehicleType === 'supercar' ? 0.66 : 0.56;
    for (const side of [-1, 1]) {
      const housing = mesh(capsule(lightW + 0.1, 0.17, 0.06), dark,
        [side * (halfW - 0.4), beltY - 0.17, halfL - 0.1]);
      housing.rotation.y = side * -0.16;
      const lens = mesh(capsule(lightW, 0.11, 0.05), headMat,
        [side * (halfW - 0.4), beltY - 0.17, halfL - 0.07]);
      lens.rotation.y = side * -0.16;
      const drl = mesh(new THREE.BoxGeometry(lightW * 0.9, 0.028, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xbfe4ff, emissiveIntensity: 2.6 }),
        [side * (halfW - 0.4), beltY - 0.11, halfL - 0.045]);
      drl.rotation.y = side * -0.16;
    }
    // Full-width tail light bar (sedan / SUV / supercar) or split lamps
    if (vehicleType === 'sports') {
      for (const side of [-1, 1]) {
        mesh(capsule(0.56, 0.12, 0.05), tailMat, [side * (halfW - 0.4), beltY - 0.2, -halfL - 0.01]);
      }
    } else {
      mesh(capsule(P.width * 0.78, 0.11, 0.05), tailMat, [0, beltY - 0.19, -halfL - 0.01]);
    }
    // Grille + lower intake + splitter
    const grilleH = vehicleType === 'suv' ? 0.44 : 0.22;
    mesh(capsule(vehicleType === 'suv' ? 1.3 : 1.0, grilleH, 0.06), P.grille ? chrome : dark,
      [0, vehicleType === 'suv' ? 0.76 : 0.48, halfL - 0.08]);
    if (P.grille) {
      for (let i = 0; i < 4; i++) {
        mesh(new THREE.BoxGeometry(0.07, grilleH * 0.86, 0.04), dark, [-0.45 + i * 0.3, 0.76, halfL - 0.03]);
      }
    }
    mesh(new THREE.BoxGeometry(P.width * 0.92, 0.07, 0.34), dark, [0, 0.2, halfL - 0.08]);
    for (const side of [-1, 1]) {
      mesh(capsule(0.34, 0.16, 0.05), dark, [side * (halfW - 0.3), 0.42, halfL - 0.06]);
    }
  }
  if (P.chromeBumpers) {
    for (const zSign of [1, -1]) {
      const bumper = mesh(capsule(P.width * 0.96, 0.17, 0.14), chrome, [0, 0.4, zSign * (halfL - 0.02)]);
      if (zSign < 0) bumper.rotation.y = Math.PI;
    }
  }
  // Bonnet creases / stripes follow the beltline height
  if (P.stripes) {
    for (const x of [-0.26, 0.26]) {
      const hoodStripe = mesh(new THREE.BoxGeometry(0.3, 0.02, 1.5), accent, [x, beltY - 0.015, 1.55]);
      hoodStripe.rotation.x = 0.045;
      mesh(new THREE.BoxGeometry(0.3, 0.02, 0.8), accent, [x, beltY + 0.005, -2.0]);
    }
  }
  if (P.stripe) { const st = mesh(new THREE.BoxGeometry(0.26, 0.02, 1.6), accent, [0, beltY - 0.06, 1.35]); st.rotation.x = 0.09; }
  if (P.hoodScoop) {
    const scoop = mesh(new THREE.BoxGeometry(0.6, 0.15, 0.85), dark, [0, beltY + 0.05, 1.32]);
    scoop.rotation.x = -0.05;
    mesh(new THREE.BoxGeometry(0.48, 0.09, 0.06), new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 1 }),
      [0, beltY + 0.06, 1.74]);
  }
  if (P.spoiler) {
    const wing = mesh(new THREE.BoxGeometry(1.8, 0.055, 0.36), paint, [0, 1.2, -1.9]);
    wing.rotation.x = 0.1;
    for (const x of [-0.66, 0.66]) mesh(new THREE.BoxGeometry(0.06, 0.22, 0.12), dark, [x, 1.08, -1.9]);
    for (const x of [-0.92, 0.92]) mesh(new THREE.BoxGeometry(0.03, 0.2, 0.4), dark, [x, 1.2, -1.9]);
  }
  if (P.wing) {
    const wing = mesh(new THREE.BoxGeometry(1.95, 0.05, 0.44), dark, [0, 1.18, -2.06]);
    wing.rotation.x = 0.12;
    mesh(new THREE.BoxGeometry(1.95, 0.028, 0.1), accent, [0, 1.22, -2.26]);
    for (const x of [-0.55, 0.55]) mesh(new THREE.BoxGeometry(0.07, 0.32, 0.18), dark, [x, 1.0, -2.03]);
    for (const x of [-0.99, 0.99]) mesh(new THREE.BoxGeometry(0.03, 0.24, 0.48), dark, [x, 1.18, -2.06]);
    mesh(new THREE.BoxGeometry(1.68, 0.3, 0.14), dark, [0, 0.34, -halfL + 0.03]);
    for (let i = 0; i < 5; i++) {
      mesh(new THREE.BoxGeometry(0.035, 0.26, 0.2), dark, [-0.6 + i * 0.3, 0.3, -halfL - 0.02]);
    }
  }
  // Rear plate + front plate
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 });
  mesh(new THREE.BoxGeometry(0.52, 0.14, 0.03), plateMat, [0, 0.58, -halfL - 0.04]);
  mesh(new THREE.BoxGeometry(0.52, 0.14, 0.03), plateMat, [0, 0.34, halfL + 0.01]);

  // Supercar butterfly doors (opened in the garage showcase)
  const doors = [];
  if (P.doors) {
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(side * (halfW - 0.14), 1.0, 0.55);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 1.35), paint);
      door.position.set(side * 0.06, -0.24, -0.58);
      door.castShadow = true;
      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 1.1), glass);
      doorGlass.position.set(side * 0.06, 0.14, -0.58);
      const doorAccent = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.06, 1.5), accent);
      doorAccent.position.set(side * 0.06, -0.47, -0.58);
      hinge.add(door, doorGlass, doorAccent);
      shell.add(hinge);
      doors.push({ hinge, side });
    }
  }

  // Exhausts with dark inner bore
  const exhaustXs = vehicleType === 'supercar' ? [-0.3, 0.3] : [-0.52, 0.52];
  for (const x of exhaustXs) {
    mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.26, 14).rotateX(Math.PI / 2), chrome, [x, 0.36, -halfL - 0.03]);
    mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.27, 12).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 0.9 }), [x, 0.36, -halfL - 0.035]);
  }

  // Wheels: torus tyre with sidewall rings, inset rim, thin spokes, brake disc.
  // Dark arch liner + painted arch trim sell the wheel-arch opening.
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.94 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: vehicleType === 'muscle' ? 0xc8ccd2 : 0x3a4048, metalness: 0.9, roughness: 0.28
  });
  const spokeMat = vehicleType === 'supercar'
    ? new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.85, roughness: 0.3 })
    : chrome;
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xe03a4d, roughness: 0.45 });
  const R = P.wheelR;
  const tireGeo = new THREE.TorusGeometry(R - P.wheelW * 0.32, P.wheelW * 0.36, 12, 30).rotateY(Math.PI / 2);
  const sidewallGeo = new THREE.TorusGeometry(R * 0.82, 0.018, 6, 30).rotateY(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(R * 0.62, R * 0.62, P.wheelW * 0.72, 22).rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(R * 0.52, R * 0.52, 0.035, 22).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(R * 0.16, R * 0.16, P.wheelW * 0.8, 14).rotateZ(Math.PI / 2);
  const archGeo = new THREE.TorusGeometry(R * 1.13, 0.055, 8, 24, Math.PI);
  const linerGeo = new THREE.CylinderGeometry(R * 1.16, R * 1.16, 0.06, 24).rotateZ(Math.PI / 2);
  const linerMat = new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 1 });
  const wheels = [];
  for (const [x, z, front] of [[-P.track, P.axle, true], [P.track, P.axle, true], [-P.track, -P.axle, false], [P.track, -P.axle, false]]) {
    const side = Math.sign(x);
    const liner = new THREE.Mesh(linerGeo, linerMat);
    liner.position.set(x - side * 0.1, R, z);
    tilt.add(liner);
    const arch = new THREE.Mesh(archGeo, vehicleType === 'suv' || vehicleType === 'muscle' ? dark : paint);
    arch.position.set(side * (halfW - 0.015), R, z);
    arch.rotation.y = Math.PI / 2;
    arch.castShadow = true;
    tilt.add(arch);

    const pivot = new THREE.Group();
    pivot.position.set(x, R, z);
    const spin = new THREE.Group();
    pivot.add(spin);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const disc = new THREE.Mesh(discGeo,
      new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 0.85, roughness: 0.35 }));
    const hub = new THREE.Mesh(hubGeo, rimMat);
    tire.castShadow = rim.castShadow = true;
    disc.position.x = side * P.wheelW * 0.18;
    spin.add(tire, rim, disc, hub);
    const ring = new THREE.Mesh(sidewallGeo, new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.9 }));
    ring.position.x = side * (P.wheelW / 2 - 0.01);
    spin.add(ring);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.07, R * 0.42, R * 0.3), caliperMat);
    caliper.position.set(side * P.wheelW * 0.3, R * 0.18, -R * 0.34);
    spin.add(caliper);
    const spokes = vehicleType === 'supercar' ? 10 : vehicleType === 'suv' ? 6 : 5;
    for (let sp = 0; sp < spokes; sp++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, R * 1.02, 0.055), spokeMat);
      const a = (sp / spokes) * Math.PI * 2;
      spoke.position.set(side * (P.wheelW / 2 - 0.02), Math.cos(a) * R * 0.32, Math.sin(a) * R * 0.32);
      spoke.rotation.x = -a;
      spoke.castShadow = true;
      spin.add(spoke);
    }
    tilt.add(pivot);
    wheels.push({ pivot, spin, front, radius: R });
  }

  return {
    root, tilt, shell, wheels, body: null, paint, doors,
    brakeMats: [tailMat], headMats: [headMat],
    exhausts: exhaustXs.map((x) => [x, 0.36, -halfL - 0.18]),
    setDoors(open01) {
      for (const d of doors) d.hinge.rotation.z = d.side * open01 * 0.82;
    }
  };
}

let contactShadowTex = null;
function addContactShadow(root, w, l) {
  if (typeof document === 'undefined') return null; // headless tests
  if (!contactShadowTex) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    contactShadowTex = new THREE.CanvasTexture(canvas);
  }
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  shadow.renderOrder = 2;
  root.add(shadow);
  return shadow;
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
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.2, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x0d2b45, emissive: 0x1e6fb8, emissiveIntensity: 0.9 }));
  screen.position.set(0.18, -0.38, -0.88);
  screen.rotation.x = -0.18;
  g.add(screen);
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

// Places the car at tyre contact height; suspension pitch/roll from accel,
// steering load and terrain. Headlight/brake emissives follow state.
export function syncCar(car, v, dt, hidden, input = {}, headlightsOn = false) {
  car.root.visible = !hidden;
  car.root.position.set(v.x, v.groundY, v.z);
  car.root.rotation.y = v.yaw;

  const sy = Math.sin(v.yaw);
  const cy = Math.cos(v.yaw);
  const fh = drivingHeight(v.x + sy * 2.2, v.z + cy * 2.2);
  const bh = drivingHeight(v.x - sy * 2.2, v.z - cy * 2.2);
  const lh = drivingHeight(v.x + cy * 1.4, v.z - sy * 1.4);
  const rh = drivingHeight(v.x - cy * 1.4, v.z + sy * 1.4);
  const terrainPitch = -Math.atan2(fh - bh, 4.4);
  const terrainRoll = Math.atan2(lh - rh, 2.8) * 0.7;
  const stiffness = v.tuning?.suspension ?? 1;
  const compliance = 1 / stiffness;
  const accelPitch = THREE.MathUtils.clamp(-v.accel * 0.0021 * compliance, -0.045, 0.045);
  const targetPitch = THREE.MathUtils.clamp(terrainPitch + accelPitch, -0.2, 0.2);
  const targetRoll = THREE.MathUtils.clamp(
    terrainRoll - v.yawRate * Math.min(v.speed, 35) * 0.0024 * compliance, -0.09, 0.09);
  const pitchBlend = 1 - Math.exp(-dt * 4.5 * stiffness);
  const rollBlend = 1 - Math.exp(-dt * 5 * stiffness);
  car.tilt.rotation.x += (targetPitch - car.tilt.rotation.x) * pitchBlend;
  car.tilt.rotation.z += (targetRoll - car.tilt.rotation.z) * rollBlend;
  // Gentle idle/settle bob so the car never feels glued to the ground
  car.tilt.position.y = Math.sin(performance.now() * 0.02) * 0.004 * Math.min(1, v.speed / 8);

  for (const w of car.wheels) {
    w.spin.rotation.x -= (v.forwardSpeed * dt) / (w.radius || 0.37);
    if (w.front) w.pivot.rotation.y = v.steerAngle;
  }

  const braking = (input.brake ?? 0) > 0 && v.forwardSpeed > 0.5;
  for (const mat of car.brakeMats || []) {
    mat.emissiveIntensity += ((braking ? 3.6 : 1.4) - mat.emissiveIntensity) * Math.min(1, dt * 14);
  }
  for (const mat of car.headMats || []) {
    const target = headlightsOn ? 4.2 : 1.6;
    mat.emissiveIntensity += (target - mat.emissiveIntensity) * Math.min(1, dt * 8);
  }
}
