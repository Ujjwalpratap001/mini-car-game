import * as THREE from 'three';
import { groundHeight, nearestRoad } from './roads.js';
import { addCollider, addBoxCollider } from './scenery.js';
import { concreteMaps } from './textures.js';

// Discoverable places that make the world feel lived-in: Braj Village,
// Palm Avenue residential street, highway fuel station + café, lake pier,
// summit viewpoint and autumn groves. All procedural, colliders registered.

function signTexture(title, sub, bg = '#0d2b45', fg = '#ffffff', accent = '#f2c230') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = '900 52px Arial';
  ctx.fillText(title, 256, sub ? 72 : 98);
  if (sub) {
    ctx.font = '700 34px Arial';
    ctx.fillStyle = accent;
    ctx.fillText(sub, 256, 124);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function addSign(parent, title, sub, x, z, yaw, w = 7) {
  const y = groundHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(w, w * 0.31, 0.22),
    new THREE.MeshStandardMaterial({ map: signTexture(title, sub), roughness: 0.5 }));
  board.position.y = 3.4;
  board.castShadow = true;
  group.add(board);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.6, roughness: 0.4 });
  for (const off of [-w * 0.36, w * 0.36]) {
    const wx = x + Math.cos(yaw) * off;
    const wz = z - Math.sin(yaw) * off;
    const baseY = groundHeight(wx, wz) - y;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 3.2 - baseY + 0.6, 7), postMat);
    post.position.set(off, (3.2 + baseY - 0.6) / 2, 0);
    group.add(post);
  }
  parent.add(group);
  addCollider(x, z, 0.6);
  return group;
}

function house(parent, x, z, yaw, wallColor, roofColor, scale = 1) {
  const y = groundHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  g.scale.setScalar(scale);
  const wall = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.75 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fd4ea, roughness: 0.18, metalness: 0.25, emissive: 0xffd98a, emissiveIntensity: 0.18
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.7, 1.6, 7.2),
    new THREE.MeshStandardMaterial({ color: 0x9a8d76, roughness: 0.95 }));
  plinth.position.y = -0.55; // foundation skirt: never floats on a slope
  plinth.receiveShadow = true;
  g.add(plinth);
  const body = new THREE.Mesh(new THREE.BoxGeometry(8, 4.6, 6.5), wall);
  body.position.y = 2.3;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.1, 3.0, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, 0.82);
  roof.position.y = 6.1;
  roof.castShadow = true;
  g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.3, 0.12), trim);
  door.position.set(0, 1.15, 3.3);
  g.add(door);
  for (const wx of [-2.5, 2.5]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 0.12), glass);
    win.position.set(wx, 2.7, 3.3);
    g.add(win);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.16), trim);
    frame.position.set(wx, 3.36, 3.32);
    g.add(frame);
  }
  const porch = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 1.7), roofMat);
  porch.position.set(0, 2.75, 3.9);
  porch.castShadow = true;
  g.add(porch);
  for (const px of [-2.1, 2.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.7, 6), trim);
    post.position.set(px, 1.35, 4.6);
    g.add(post);
  }
  parent.add(g);
  addBoxCollider(x, z, 4.1 * scale, 3.4 * scale, yaw);
  return g;
}

function palms(parent, spots) {
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.4, 8.6, 7).translate(0, 4.3, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c42, roughness: 0.95 });
  const frondGeo = new THREE.ConeGeometry(0.62, 5.6, 5).translate(0, 2.8, 0);
  const frondMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, spots.length));
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, Math.max(1, spots.length * 11));
  const nuts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.95 }), Math.max(1, spots.length));
  const frondColor = new THREE.Color();
  const dummy = new THREE.Object3D();
  let fi = 0;
  spots.forEach(([x, z, lean], i) => {
    const y = groundHeight(x, z);
    dummy.position.set(x, y, z);
    dummy.rotation.set(lean || 0, i * 1.7, (lean || 0) * 0.6);
    dummy.scale.setScalar(0.9 + (i % 5) * 0.09);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    const topX = x + Math.sin(dummy.rotation.z) * 8.2 * dummy.scale.x;
    const topY = y + 8.5 * dummy.scale.x;
    for (let f = 0; f < 11; f++) {
      const a = (f / 11) * Math.PI * 2 + i * 0.7;
      const droop = 0.95 + (f % 3) * 0.22;
      dummy.position.set(topX, topY, z);
      dummy.rotation.set(Math.cos(a) * droop, 0, Math.sin(a) * droop);
      dummy.scale.set(0.72, 1, 0.18);
      dummy.updateMatrix();
      fronds.setMatrixAt(fi, dummy.matrix);
      fronds.setColorAt(fi, frondColor.setHSL(0.33 + (f % 4) * 0.015, 0.52, 0.26 + (f % 3) * 0.05));
      fi++;
    }
    dummy.position.set(topX, topY - 0.35, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 0.8, 1);
    dummy.updateMatrix();
    nuts.setMatrixAt(i, dummy.matrix);
    addCollider(x, z, 0.55);
  });
  trunks.count = spots.length;
  fronds.count = fi;
  nuts.count = spots.length;
  trunks.instanceMatrix.needsUpdate = true;
  fronds.instanceMatrix.needsUpdate = true;
  nuts.instanceMatrix.needsUpdate = true;
  if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
  trunks.castShadow = fronds.castShadow = true;
  parent.add(trunks, fronds, nuts);
}

function parkedCar(parent, x, z, yaw, color) {
  const y = groundHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y + 0.05, z);
  g.rotation.y = yaw;
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.2, roughness: 0.35, clearcoat: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x14222f, roughness: 0.15, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 4.4), paint);
  body.position.y = 0.62;
  body.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.55, 2.2), glass);
  cabin.position.set(0, 1.16, -0.15);
  cabin.castShadow = true;
  g.add(body, cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16).rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.92 });
  for (const [wx, wz] of [[-0.88, 1.42], [0.88, 1.42], [-0.88, -1.42], [0.88, -1.42]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    g.add(w);
  }
  parent.add(g);
  addBoxCollider(x, z, 1.0, 2.3, yaw);
}

export function buildPlaces(scene) {
  const group = new THREE.Group();
  group.name = 'VelocityPlaces';
  scene.add(group);

  // ---------- Palm Avenue residential street (south of Velocity City) ----------
  const palmSpots = [];
  for (let x = -692; x <= -438; x += 26) {
    palmSpots.push([x, 532, 0.03], [x + 13, 558, -0.03]);
  }
  palms(group, palmSpots);
  const houseWalls = [0xf3e3c2, 0xe8dcc4, 0xd9e6dd, 0xf0d9c8, 0xdce8f2, 0xf6ead2];
  const houseRoofs = [0x9c3d2c, 0x6b4a36, 0x3a5a6e, 0x7d4a2d];
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f6426, roughness: 0.95, flatShading: true });
  const walkMat = new THREE.MeshStandardMaterial({ ...concreteMaps(), roughness: 0.95 });
  for (const wz of [533, 557]) {
    for (let sx = -696; sx <= -436; sx += 13) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.22, 3.2), walkMat);
      walk.position.set(sx, groundHeight(sx, wz) + 0.14, wz);
      walk.rotation.z = Math.atan2(groundHeight(sx + 6, wz) - groundHeight(sx - 6, wz), 12);
      walk.receiveShadow = true;
      group.add(walk);
    }
  }
  for (let i = 0; i < 7; i++) {
    const hx = -678 + i * 38;
    house(group, hx, 588, Math.PI, houseWalls[i % houseWalls.length], houseRoofs[i % houseRoofs.length], 1.05);
    house(group, hx + 19, 502, 0, houseWalls[(i + 3) % houseWalls.length], houseRoofs[(i + 1) % houseRoofs.length], 1.0);
    for (const hz of [572, 518]) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(15, 1.15, 1.1), hedgeMat);
      hedge.position.set(hx, groundHeight(hx, hz) + 0.55, hz);
      hedge.castShadow = true;
      group.add(hedge);
    }
  }
  // Street lamps + parked cars along the avenue
  {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3d4a4a, metalness: 0.65, roughness: 0.4 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffd98a, emissiveIntensity: 1.8 });
    for (let i = 0; i < 9; i++) {
      const lx = -690 + i * 32;
      const lz = i % 2 ? 531 : 559;
      const ly = groundHeight(lx, lz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.2, 7), poleMat);
      pole.position.set(lx, ly + 3.6, lz);
      pole.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.3), headMat);
      head.position.set(lx, ly + 7.25, lz + (lz < 545 ? 0.8 : -0.8));
      group.add(pole, head);
    }
    parkedCar(group, -640, 538, Math.PI / 2, 0xc8ccd2);
    parkedCar(group, -560, 552, -Math.PI / 2, 0x8fa3b8);
    parkedCar(group, -492, 538, Math.PI / 2, 0xf2c230);
  }
  addSign(group, 'PALM AVENUE', 'VELOCITY CITY', -706, 512, Math.PI / 2, 8);

  // City parking lot at the east end of Palm Avenue
  {
    const lot = new THREE.Mesh(
      new THREE.BoxGeometry(46, 2.6, 30),
      new THREE.MeshStandardMaterial({ ...concreteMaps(), roughness: 0.95 }));
    lot.position.set(-388, groundHeight(-388, 552) - 1.12, 552);
    lot.receiveShadow = true;
    group.add(lot);
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.8 });
    for (let i = 0; i < 7; i++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 6), lineMat);
      line.position.set(-406 + i * 6, groundHeight(-406 + i * 6, 543) + 0.2, 543);
      group.add(line);
    }
    parkedCar(group, -400, 543, 0, 0xc8ccd2);
    parkedCar(group, -388, 543, 0, 0x24586b);
    parkedCar(group, -376, 561, Math.PI, 0xb3202e);
    addSign(group, 'CITY PARKING', 'FREE · OPEN ALL DAY', -388, 530, 0, 7);
  }

  // ---------- Braj Village ----------
  {
    const cx = -575;
    const cz = 185;
    const villageHouses = [
      [-618, 150, 0.5], [-596, 132, 0.15], [-556, 134, -0.2], [-528, 156, -0.6],
      [-622, 205, 1.25], [-500, 210, -1.2], [-560, 238, Math.PI], [-600, 240, Math.PI + 0.2]
    ];
    villageHouses.forEach(([x, z, yaw], i) => {
      house(group, x, z, yaw, houseWalls[(i + 2) % houseWalls.length], houseRoofs[i % houseRoofs.length], 0.92);
    });
    // Village well + chhatri pavilion. The well used to sit at the exact
    // centre of Village Lane (-575,185) with a 2.6 m collider, blocking
    // the only driving route; it now stands on a stone plaza beside the
    // pavilion, clear of the lane, spawn and recovery paths.
    const wellX = cx + 34;
    const wellZ = cz - 27;
    const wy = groundHeight(wellX, wellZ);
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.6, 0.5, 20),
      new THREE.MeshStandardMaterial({ ...concreteMaps(), roughness: 0.95 }));
    plaza.position.set(wellX, wy + 0.08, wellZ);
    plaza.receiveShadow = true;
    group.add(plaza);
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.4, 1.1, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xa89a82, roughness: 0.95, side: THREE.DoubleSide }));
    well.position.set(wellX, wy + 0.8, wellZ);
    well.castShadow = true;
    group.add(well);
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(2.0, 18),
      new THREE.MeshStandardMaterial({ color: 0x1d6d86, roughness: 0.15 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(wellX, wy + 1.07, wellZ);
    group.add(water);
    addCollider(wellX, wellZ, 2.6);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe9e2d5, roughness: 0.8 });
    for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.4, 8), pillarMat);
      pillar.position.set(cx + 16 + px, groundHeight(cx + 16 + px, cz - 14 + pz) + 2.2, cz - 14 + pz);
      pillar.castShadow = true;
      group.add(pillar);
    }
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(5.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xc9a24d, roughness: 0.45, metalness: 0.35 }));
    dome.position.set(cx + 16, groundHeight(cx + 16, cz - 14) + 4.4, cz - 14);
    dome.castShadow = true;
    group.add(dome);
    // Fields + haystacks west of the village
    const fieldColors = [[0x7fae4c, 0x67963c], [0xc9b458, 0xb39a42], [0x5d8f3e, 0x4c7a32], [0xa8b054, 0x8f9a44]];
    for (let i = 0; i < 4; i++) {
      const fx = -738 + (i % 2) * 62;
      const fz = 76 + Math.floor(i / 2) * 54;
      const geo = new THREE.PlaneGeometry(58, 50, 14, 12);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const cols = new Float32Array(pos.count * 3);
      const ca = new THREE.Color(fieldColors[i][0]);
      const cb = new THREE.Color(fieldColors[i][1]);
      const cc = new THREE.Color();
      for (let v = 0; v < pos.count; v++) {
        const wx = fx + pos.getX(v);
        const wz = fz + pos.getZ(v);
        pos.setY(v, groundHeight(wx, wz) + 0.14);
        cc.copy(Math.floor((pos.getX(v) + 29) / 3.2) % 2 ? ca : cb);
        cols[v * 3] = cc.r; cols[v * 3 + 1] = cc.g; cols[v * 3 + 2] = cc.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const field = new THREE.Mesh(geo,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
      field.position.set(fx, 0, fz);
      field.receiveShadow = true;
      group.add(field);
    }
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xd8b96a, roughness: 1, flatShading: true });
    for (const [hx, hz] of [[-668, 128], [-642, 104], [-688, 168]]) {
      const hay = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.6, 9), hayMat);
      hay.position.set(hx, groundHeight(hx, hz) + 1.7, hz);
      hay.castShadow = true;
      group.add(hay);
      addCollider(hx, hz, 2.4);
    }
    palms(group, [[-640, 196, 0.04], [-512, 196, -0.04], [-575, 128, 0], [-548, 252, 0.03]]);
    addSign(group, 'BRAJ VILLAGE', 'WELCOME', -618, 164, Math.PI / 2 + 0.3, 8);
  }

  // ---------- Highway Fuel & Café on Delhi Road ----------
  {
    const fx = 505;
    const fz = 66;
    const fy = groundHeight(fx, fz);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(58, 3.0, 40),
      new THREE.MeshStandardMaterial({ ...concreteMaps(), roughness: 0.95 }));
    slab.position.set(fx, fy - 1.3, fz);
    slab.receiveShadow = true;
    group.add(slab);
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(34, 0.7, 18),
      new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.4, metalness: 0.2 }));
    canopy.position.set(fx - 6, fy + 6.4, fz - 4);
    canopy.castShadow = true;
    group.add(canopy);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(34.2, 0.85, 18.2),
      new THREE.MeshStandardMaterial({ color: 0xe03a4d, roughness: 0.45 }));
    stripe.position.set(fx - 6, fy + 6.05, fz - 4);
    group.add(stripe);
    const postMat = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 0.7, roughness: 0.35 });
    for (const [px, pz] of [[-20, -11], [8, -11], [-20, 3], [8, 3]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 6.2, 8), postMat);
      post.position.set(fx + px, fy + 3.1, fz + pz);
      post.castShadow = true;
      group.add(post);
      addCollider(fx + px, fz + pz, 0.7);
    }
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.4 });
    const pumpScreen = new THREE.MeshStandardMaterial({ color: 0x0d2b45, emissive: 0x54a8ff, emissiveIntensity: 0.8 });
    for (const px of [-16, -6, 4]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.7, 0.7), pumpMat);
      pump.position.set(fx + px, fy + 1.0, fz - 4);
      pump.castShadow = true;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.06), pumpScreen);
      screen.position.set(fx + px, fy + 1.35, fz - 4.38);
      group.add(pump, screen);
      addCollider(fx + px, fz - 4, 0.9);
    }
    // Café shop building
    const shop = new THREE.Mesh(
      new THREE.BoxGeometry(20, 6.5, 13),
      new THREE.MeshStandardMaterial({ color: 0xf1e6d0, roughness: 0.85 }));
    shop.position.set(fx + 17, fy + 3.25, fz + 8);
    shop.castShadow = shop.receiveShadow = true;
    group.add(shop);
    const shopGlass = new THREE.Mesh(
      new THREE.BoxGeometry(17, 3.4, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x2c5a74, roughness: 0.12, metalness: 0.35, emissive: 0xffd98a, emissiveIntensity: 0.25 }));
    shopGlass.position.set(fx + 17, fy + 2.4, fz + 1.4);
    group.add(shopGlass);
    const shopRoof = new THREE.Mesh(
      new THREE.BoxGeometry(21, 0.6, 14),
      new THREE.MeshStandardMaterial({ color: 0x9c3d2c, roughness: 0.7 }));
    shopRoof.position.set(fx + 17, fy + 6.8, fz + 8);
    group.add(shopRoof);
    addBoxCollider(fx + 17, fz + 8, 10, 6.5, 0);
    addSign(group, 'VELOCITY FUEL', 'CAFÉ · OPEN 24×7', fx - 24, fz - 20, 0, 11);
    parkedCar(group, fx + 12, fz - 10, Math.PI / 2, 0xf2c230);
    palms(group, [[fx - 27, fz + 14, 0.03], [fx + 29, fz - 14, -0.03]]);
  }

  // ---------- Mirror Lake pier + viewpoint ----------
  {
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.9 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(52, 0.5, 5), deckMat);
    deck.position.set(-196, 1.35, 250);
    deck.castShadow = deck.receiveShadow = true;
    group.add(deck);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.95 });
    for (let i = 0; i < 7; i++) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.4, 7), postMat);
        post.position.set(-218 + i * 7.5, 0, 250 + side * 2.2);
        group.add(post);
      }
    }
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(52, 0.12, 0.12), postMat);
      rail.position.set(-196, 2.55, 250 + side * 2.4);
      group.add(rail);
    }
    addSign(group, 'MIRROR LAKE', 'SUNSET POINT', -166, 238, Math.PI / 2, 8);
    palms(group, [[-160, 228, 0.05], [-158, 272, -0.04], [-146, 250, 0]]);
  }

  // ---------- Summit viewpoint ----------
  {
    const vx = 618;
    const vz = 662;
    const vy = groundHeight(vx, vz);
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 12.5, 4.5, 22),
      new THREE.MeshStandardMaterial({ ...concreteMaps(), roughness: 0.95 }));
    platform.position.set(vx, vy - 1.3, vz);
    platform.receiveShadow = true;
    group.add(platform);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.65, roughness: 0.4 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(a - Math.PI) < 0.45) continue; // gap where the road arrives
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.25, 6), railMat);
      post.position.set(vx + Math.cos(a) * 10.4, vy + 1.5, vz + Math.sin(a) * 10.4);
      group.add(post);
    }
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.3, 1.7, 10).rotateX(Math.PI / 2.6),
      new THREE.MeshStandardMaterial({ color: 0xc9a24d, metalness: 0.8, roughness: 0.3 }));
    scope.position.set(vx + 6, vy + 2.1, vz + 5);
    scope.rotation.y = 0.8;
    group.add(scope);
    addSign(group, 'SUMMIT VIEW', 'VELOCITY PEAK', vx - 8, vz - 9, -0.7, 8);
  }

  // ---------- Autumn groves (mountain + lakeview colour) ----------
  {
    const spots = [];
    let seed = 777;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1600 && spots.length < 430; i++) {
      const nearSummit = rnd() < 0.55;
      const x = nearSummit ? 330 + rnd() * 460 : -300 + rnd() * 340;
      const z = nearSummit ? 430 + rnd() * 330 : -40 + rnd() * 500;
      const h = groundHeight(x, z);
      if (h < 2 || h > 105) continue;
      const nr = nearestRoad(x, z);
      if (nr && nr.d < 11) continue;
      spots.push([x, h, z]);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 3.2, 6).translate(0, 1.6, 0);
    const canopyGeo = new THREE.IcosahedronGeometry(2.5, 1);
    canopyGeo.scale(1, 0.82, 1);
    canopyGeo.translate(0, 5.1, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x5a4130, roughness: 0.95 }), Math.max(1, spots.length));
    const canopies = new THREE.InstancedMesh(canopyGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true }), Math.max(1, spots.length));
    const dummy = new THREE.Object3D();
    const colors = [0xd97b2f, 0xc4532a, 0xe0a83c, 0xa83e2a, 0x7fae4c];
    const c = new THREE.Color();
    let placed = 0;
    for (const [x, h, z] of spots) {
      dummy.position.set(x, h, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      const s = 0.85 + rnd() * 0.7;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      canopies.setMatrixAt(placed, dummy.matrix);
      canopies.setColorAt(placed, c.set(colors[placed % colors.length]));
      placed++;
    }
    trunks.count = canopies.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.castShadow = canopies.castShadow = true;
    trunks.frustumCulled = canopies.frustumCulled = false;
    group.add(trunks, canopies);
  }

  return group;
}
