import * as THREE from 'three';
import { getRoutes, getSamples, groundHeight } from './roads.js';
import { addBoxCollider } from './scenery.js';
import { facadeTexture, roofMaps, concreteMaps, contactShadowMaterial } from './textures.js';

// World expansion beyond the campus: a cable-stayed bridge over the lake
// crossing, guardrails + lighting on the fast roads, and a small city
// district on the City Loop. All procedural, instanced where repeated.

function routeSamples(name) {
  const route = getRoutes().find((r) => r.name === name);
  if (!route) return [];
  const samples = getSamples();
  return Array.from({ length: route.count }, (_, k) => samples[route.start + k]);
}

function cityWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8d97a5';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const lit = ((row * 7 + col * 13) % 5) === 0;
      ctx.fillStyle = lit ? '#ffd98a' : '#22384c';
      ctx.fillRect(14 + col * 40, 14 + row * 30, 26, 19);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildCity(scene) {
  const group = new THREE.Group();
  group.name = 'VelocityX_City';
  scene.add(group);
  const texture = facadeTexture('city');
  const texture2 = facadeTexture('academic');
  const palette = [0xb8c0cc, 0x9fb4c8, 0xcbb59a, 0xa8b8a4, 0xc4a4a4, 0x8fa3b8];
  let seed = 9182;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Blocks inside and around the City Loop rectangle (-700..-420, 330..500).
  const spots = [];
  for (let gx = 0; gx < 5; gx++) {
    for (let gz = 0; gz < 3; gz++) {
      spots.push([-665 + gx * 52, 375 + gz * 42]);
    }
  }
  spots.push([-735, 380], [-735, 450], [-385, 380], [-385, 450], [-560, 545], [-650, 545], [-470, 545]);

  spots.forEach(([x, z], i) => {
    const w = 22 + random() * 16;
    const d = 20 + random() * 14;
    const h = 18 + random() * 52 + (i % 7 === 0 ? 26 : 0);
    const map = (i % 3 === 0 ? texture2 : texture).clone();
    map.repeat.set(Math.max(0.8, w / 14), Math.max(0.8, h / 14.4));
    map.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      color: palette[i % palette.length], map, roughness: 0.78, metalness: 0.08
    });
    const y = groundHeight(x, z);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    tower.position.set(x, y + h / 2 - 0.5, z);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    // Sidewalk slab + contact shadow + glazed shop podium at street level
    const walk = new THREE.Mesh(
      new THREE.BoxGeometry(w + 9, 0.35, d + 9),
      new THREE.MeshStandardMaterial({ ...concreteMaps(), roughness: 0.95 })
    );
    walk.position.set(x, y - 0.1, z);
    walk.receiveShadow = true;
    group.add(walk);
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(w + 16, d + 16), contactShadowMaterial(0.8));
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(x, y + 0.12, z);
    contact.renderOrder = 1;
    group.add(contact);
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(w + 3.5, 4.6, d + 3.5),
      new THREE.MeshStandardMaterial({ color: 0x2c4256, metalness: 0.4, roughness: 0.16, envMapIntensity: 1.3 })
    );
    podium.position.set(x, y + 1.8, z);
    podium.castShadow = podium.receiveShadow = true;
    group.add(podium);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w + 5, 0.35, d + 5),
      new THREE.MeshStandardMaterial({ color: [0xb5462f, 0x1f6f5c, 0xc9a24d, 0x2f5f8f][i % 4], roughness: 0.7 })
    );
    awning.position.set(x, y + 4.25, z);
    group.add(awning);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1, 1.1, d + 1),
      new THREE.MeshStandardMaterial({ ...roofMaps(), roughness: 0.95 })
    );
    roof.position.set(x, y + h + 0.05, z);
    group.add(roof);
    if (h > 48) {
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff2233, emissiveIntensity: 2.4 })
      );
      beacon.position.set(x, y + h + 2.2, z);
      group.add(beacon);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.14, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x333a42, roughness: 0.6 })
      );
      mast.position.set(x, y + h + 1.1, z);
      group.add(mast);
    }
    addBoxCollider(x, z, w / 2, d / 2, 0);
  });

  // A simple "CITY" gateway sign on the City Link approach.
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#0d2b45';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#54a8ff';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('VELOCITY CITY', 256, 82);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(11, 2.6, 0.3),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
  );
  const sx = -600;
  const sz = 318;
  sign.position.set(sx, groundHeight(sx, sz) + 5.4, sz);
  group.add(sign);
  for (const off of [-4.6, 4.6]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 4.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.6, roughness: 0.4 })
    );
    post.position.set(sx + off, groundHeight(sx, sz) + 2.2, sz);
    group.add(post);
  }
}

function buildCableStayedBridge(scene) {
  const samples = routeSamples('LAKESIDE BRIDGE').filter((s) => s.bridge);
  if (samples.length < 20) return;
  const group = new THREE.Group();
  group.name = 'CableStayedBridge';
  scene.add(group);
  const steel = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 0.45, roughness: 0.32 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x5a6672, metalness: 0.6, roughness: 0.4 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xf2f6fa, metalness: 0.35, roughness: 0.35 });

  // Two pylons at the thirds of the water crossing, cables fanning to the deck.
  const pylonAt = [Math.floor(samples.length * 0.33), Math.floor(samples.length * 0.68)];
  const cablePoints = [];
  for (const idx of pylonAt) {
    const s = samples[idx];
    const nx = -s.tz;
    const nz = s.tx;
    for (const side of [-1, 1]) {
      const px = s.x + nx * side * (s.halfWidth + 1.6);
      const pz = s.z + nz * side * (s.halfWidth + 1.6);
      // Tapered H-frame pylon legs (boxes read as structure at distance)
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.7, 48, 2.6), steel);
      pylon.position.set(px, s.y + 17, pz);
      pylon.rotation.y = Math.atan2(s.tx, s.tz);
      pylon.castShadow = true;
      group.add(pylon);
      const pylonCap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 3.0), steelDark);
      pylonCap.position.set(px, s.y + 41.4, pz);
      pylonCap.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(pylonCap);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.4, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff2233, emissiveIntensity: 2.6 })
      );
      beacon.position.set(px, s.y + 42.4, pz);
      group.add(beacon);
      const top = new THREE.Vector3(px, s.y + 38.5, pz);
      for (let k = -9; k <= 9; k++) {
        if (k === 0) continue;
        const deck = samples[Math.max(0, Math.min(samples.length - 1, idx + k * 7))];
        cablePoints.push(top.clone());
        cablePoints.push(new THREE.Vector3(
          deck.x + nx * side * (deck.halfWidth + 0.4), deck.y + 1.1, deck.z + nz * side * (deck.halfWidth + 0.4)
        ));
      }
    }
    for (const beamY of [12, 30]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry((s.halfWidth + 2.4) * 2, 1.5, 1.4), steel);
      beam.position.set(s.x, s.y + beamY, s.z);
      beam.rotation.y = Math.atan2(s.tx, s.tz) + Math.PI / 2;
      beam.castShadow = true;
      group.add(beam);
    }
  }
  // Cables as instanced cylinders: 1 px lines vanish at driving distance.
  const cableCount = cablePoints.length / 2;
  const cables = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.07, 0.07, 1, 5).translate(0, 0.5, 0),
    cableMat, Math.max(1, cableCount));
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < cableCount; i++) {
    const a = cablePoints[i * 2];
    const b = cablePoints[i * 2 + 1];
    const dir = b.clone().sub(a);
    const len = dir.length();
    dummy.position.copy(a);
    dummy.quaternion.setFromUnitVectors(up, dir.normalize());
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    cables.setMatrixAt(i, dummy.matrix);
  }
  cables.count = cableCount;
  cables.instanceMatrix.needsUpdate = true;
  cables.frustumCulled = false;
  group.add(cables);
  // Deck edge girders + railing posts along the whole crossing
  const girderSegs = [];
  for (let k = 0; k + 4 < samples.length; k += 4) {
    const a = samples[k];
    const b = samples[k + 4];
    for (const side of [-1, 1]) {
      girderSegs.push([
        [a.x - a.tz * side * (a.halfWidth + 0.7), a.y + 0.55, a.z + a.tx * side * (a.halfWidth + 0.7)],
        [b.x - b.tz * side * (b.halfWidth + 0.7), b.y + 0.55, b.z + b.tx * side * (b.halfWidth + 0.7)]
      ]);
    }
  }
  const girders = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.45, 1.0, 1), steelDark, Math.max(1, girderSegs.length));
  girderSegs.forEach(([a, b], i) => {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    dummy.quaternion.identity();
    dummy.rotation.set(Math.atan2(a[1] - b[1], Math.hypot(dx, dz) || 1), Math.atan2(dx, dz), 0, 'YXZ');
    dummy.scale.set(1, 1, Math.hypot(dx, dz, b[1] - a[1]) || 1);
    dummy.updateMatrix();
    girders.setMatrixAt(i, dummy.matrix);
  });
  girders.count = girderSegs.length;
  girders.instanceMatrix.needsUpdate = true;
  girders.frustumCulled = false;
  group.add(girders);
}

function buildGuardrailsAndLights(scene) {
  const fastRoutes = ['HIGHWAY RING', 'DELHI ROAD', 'COASTAL HIGHWAY', 'LAKESIDE BRIDGE', 'AGRA-DELHI ROAD (NH-19)'];
  const postPositions = [];
  const railSegments = [];
  const lampPositions = [];
  for (const name of fastRoutes) {
    const samples = routeSamples(name);
    samples.forEach((s, k) => {
      // No guardrails across the GLA Main Gate junction / campus approach.
      if (Math.hypot(s.x - 920, s.z - 30) < 120) return;
      const nx = -s.tz;
      const nz = s.tx;
      const off = (s.halfWidth ?? 5.5) + 1.1;
      if (k % 6 === 0) {
        for (const side of [-1, 1]) {
          postPositions.push([s.x + nx * side * off, s.y, s.z + nz * side * off]);
        }
      }
      if (k % 6 === 0 && k + 6 < samples.length) {
        const next = samples[k + 6];
        const nnx = -next.tz;
        const nnz = next.tx;
        for (const side of [-1, 1]) {
          railSegments.push([
            [s.x + nx * side * off, s.y + 0.75, s.z + nz * side * off],
            [next.x + nnx * side * off, next.y + 0.75, next.z + nnz * side * off]
          ]);
        }
      }
      if (k % 26 === 0) {
        const side = (k / 26) % 2 === 0 ? 1 : -1;
        lampPositions.push({
          x: s.x + nx * side * (off + 1.4), y: s.y, z: s.z + nz * side * (off + 1.4),
          tx: s.tx, tz: s.tz, side
        });
      }
    });
  }

  const dummy = new THREE.Object3D();
  const posts = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.8, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.6, roughness: 0.4 }),
    Math.max(1, postPositions.length)
  );
  postPositions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y + 0.55, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  posts.count = postPositions.length;
  posts.instanceMatrix.needsUpdate = true;
  posts.frustumCulled = false;
  scene.add(posts);

  const rails = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.08, 0.32, 1),
    new THREE.MeshStandardMaterial({ color: 0xc3ccd6, metalness: 0.65, roughness: 0.32 }),
    Math.max(1, railSegments.length)
  );
  railSegments.forEach(([a, b], i) => {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    dummy.rotation.set(Math.atan2(a[1] - b[1], len), Math.atan2(dx, dz), 0, 'YXZ');
    dummy.scale.set(1, 1, Math.hypot(len, b[1] - a[1]));
    dummy.updateMatrix();
    rails.setMatrixAt(i, dummy.matrix);
  });
  rails.count = railSegments.length;
  rails.instanceMatrix.needsUpdate = true;
  rails.frustumCulled = false;
  scene.add(rails);

  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.13, 0.2, 8.6, 7).translate(0, 4.3, 0),
    new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.7, roughness: 0.36 }),
    Math.max(1, lampPositions.length)
  );
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.5, 0.16, 1.5),
    new THREE.MeshStandardMaterial({
      color: 0xf6e6bc, emissive: 0xffd98a, emissiveIntensity: 1.6, roughness: 0.3
    }),
    Math.max(1, lampPositions.length)
  );
  lampPositions.forEach((lamp, i) => {
    dummy.position.set(lamp.x, lamp.y + 0.3, lamp.z);
    dummy.rotation.set(0, Math.atan2(lamp.tx, lamp.tz), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    const nx = -lamp.tz * lamp.side;
    const nz = lamp.tx * lamp.side;
    dummy.position.set(lamp.x - nx * 1.1, lamp.y + 8.75, lamp.z - nz * 1.1);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  });
  poles.count = heads.count = lampPositions.length;
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  poles.frustumCulled = heads.frustumCulled = false;
  scene.add(poles, heads);
}

function gantrySign(text, sub) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b5d3b';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 92px Arial';
  ctx.fillText(text, 512, 118);
  ctx.font = '700 54px Arial';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(sub, 512, 200);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildGantries(scene) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b959e, metalness: 0.65, roughness: 0.35 });
  const placements = [
    { route: 'DELHI ROAD', at: 0.45, text: 'GLA UNIVERSITY', sub: 'MATHURA  •  KEEP LEFT' },
    { route: 'COASTAL HIGHWAY', at: 0.35, text: 'VELOCITY CITY', sub: 'LAKESIDE BRIDGE  →' },
    { route: 'HIGHWAY RING', at: 0.62, text: 'DELHI ROAD', sub: 'GLA UNIVERSITY  →' }
  ];
  for (const p of placements) {
    const samples = routeSamples(p.route);
    if (!samples.length) continue;
    const s = samples[Math.floor(samples.length * p.at)];
    const group = new THREE.Group();
    group.position.set(s.x, s.y, s.z);
    group.rotation.y = Math.atan2(s.tx, s.tz);
    const span = (s.halfWidth ?? 5.5) * 2 + 4;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 7.6, 8), steel);
      post.position.set(side * span / 2, 3.8, 0);
      post.castShadow = true;
      group.add(post);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(span, 0.5, 0.5), steel);
    truss.position.y = 7.4;
    group.add(truss);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(15, span - 2), 3.4, 0.25),
      new THREE.MeshStandardMaterial({ map: gantrySign(p.text, p.sub), roughness: 0.45 })
    );
    board.position.y = 5.4;
    board.castShadow = true;
    group.add(board);
    scene.add(group);
  }
}

export function buildExpansion(scene) {
  buildCity(scene);
  buildCableStayedBridge(scene);
  buildGuardrailsAndLights(scene);
  buildGantries(scene);
}
