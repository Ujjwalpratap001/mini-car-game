import * as THREE from 'three';
import CAMPUS_MAP from '../data/gla-campus.json';
import { groundHeight, nearestRoad } from './roads.js';
import { addCollider } from './scenery.js';
import { GLA_CAMPUS_ORIGIN } from './config.js';

function pxToWorld(px, py) {
  return {
    x: GLA_CAMPUS_ORIGIN.x + (px - CAMPUS_MAP.frame.origin_px[0]) * CAMPUS_MAP.frame.metres_per_px,
    z: GLA_CAMPUS_ORIGIN.z + (py - CAMPUS_MAP.frame.origin_px[1]) * CAMPUS_MAP.frame.metres_per_px
  };
}

function makeWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d8cbb7';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 12; y < 122; y += 24) {
    for (let x = 10; x < 122; x += 28) {
      ctx.fillStyle = '#344e61';
      ctx.fillRect(x, y, 18, 15);
      ctx.fillStyle = 'rgba(220,238,248,.42)';
      ctx.fillRect(x + 2, y + 2, 14, 3);
      ctx.fillStyle = '#b9a88e';
      ctx.fillRect(x - 2, y + 15, 22, 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function makeSignTexture(title, subtitle) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c2030';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#70d9e8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.fillStyle = '#f4fbff';
  ctx.font = '900 82px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 112);
  ctx.fillStyle = '#8fe9ee';
  ctx.font = '700 34px Arial';
  ctx.fillText(subtitle, 512, 184);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addRoadSign(scene, x, z, yaw, title, subtitle, side = 1) {
  const nx = Math.cos(yaw) * side;
  const nz = -Math.sin(yaw) * side;
  const signX = x + nx * 15;
  const signZ = z + nz * 15;
  const group = new THREE.Group();
  group.position.set(signX, groundHeight(signX, signZ), signZ);
  group.rotation.y = yaw;

  const postMat = new THREE.MeshStandardMaterial({ color: 0x424b54, metalness: 0.55, roughness: 0.55 });
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeSignTexture(title, subtitle), roughness: 0.55 });
  for (const offset of [-3.1, 3.1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.7, 0.28), postMat);
    post.position.set(offset, 2.35, 0);
    post.castShadow = true;
    group.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.65, 0.28), postMat);
  board.position.set(0, 4.05, 0);
  board.castShadow = true;
  group.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.85, 1.36), boardMat);
  face.position.set(0, 4.05, 0.15);
  group.add(face);
  scene.add(group);
}

function addCampusGate(scene) {
  const spawn = pxToWorld(CAMPUS_MAP.spawn.point_px[0], CAMPUS_MAP.spawn.point_px[1]);
  const p0 = pxToWorld(CAMPUS_MAP.roads[0].points[0][0], CAMPUS_MAP.roads[0].points[0][1]);
  const dx = spawn.x - p0.x;
  const dz = spawn.z - p0.z;
  const yaw = Math.atan2(dx, dz);
  const normalX = Math.cos(yaw);
  const normalZ = -Math.sin(yaw);
  const centerY = groundHeight(spawn.x, spawn.z);
  const gate = new THREE.Group();
  gate.position.set(spawn.x, centerY, spawn.z);
  gate.rotation.y = yaw;

  const stone = new THREE.MeshStandardMaterial({ color: 0xe0d1b8, roughness: 0.82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x273c4b, metalness: 0.15, roughness: 0.6 });
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 1.5), stone);
    pillar.position.set(side * 8.2, 3.1, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    gate.add(pillar);
    addCollider(spawn.x + normalX * side * 8.2, spawn.z + normalZ * side * 8.2, 1.35);
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(17.2, 1.25, 1.5), stone);
  arch.position.set(0, 6.45, 0);
  arch.castShadow = true;
  gate.add(arch);

  const logo = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.05, 0.18), dark);
  logo.position.set(0, 6.45, 0.86);
  gate.add(logo);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 0.82),
    new THREE.MeshStandardMaterial({ map: makeSignTexture('GLA UNIVERSITY', 'MATHURA  •  MAIN CAMPUS'), roughness: 0.5 }));
  face.position.set(0, 6.45, 0.97);
  gate.add(face);
  scene.add(gate);
}

function buildCampusTrees(scene, buildingInfo) {
  const minX = pxToWorld(0, 0).x;
  const maxX = pxToWorld(1441, 0).x;
  const minZ = pxToWorld(0, 0).z;
  const maxZ = pxToWorld(0, 732).z;
  const trees = [];
  let seed = 2718;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const target = 210;

  for (let tries = 0; tries < 10000 && trees.length < target; tries++) {
    const x = minX + random() * (maxX - minX);
    const z = minZ + random() * (maxZ - minZ);
    const road = nearestRoad(x, z);
    if (road && road.d < (road.s.halfWidth ?? 5.5) + 9) continue;
    if (buildingInfo.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius + 9)) continue;
    const height = groundHeight(x, z);
    const scale = 0.75 + random() * 0.55;
    const yaw = random() * Math.PI * 2;
    trees.push({ x, z, y: height, scale, yaw, color: new THREE.Color().setHSL(0.25 + random() * 0.06, 0.42, 0.24 + random() * 0.12) });
    addCollider(x, z, 0.62 * scale);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 3.2, 7).translate(0, 1.6, 0);
  const crownGeo = new THREE.IcosahedronGeometry(2.2, 1).translate(0, 4.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4430, roughness: 0.95 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, trees.length));
  const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, Math.max(1, trees.length));
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scaleVector = new THREE.Vector3();
  const color = new THREE.Color();

  trees.forEach((tree, i) => {
    position.set(tree.x, tree.y, tree.z);
    rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), tree.yaw);
    scaleVector.set(tree.scale, tree.scale, tree.scale);
    matrix.compose(position, rotation, scaleVector);
    trunkMesh.setMatrixAt(i, matrix);
    crownMesh.setMatrixAt(i, matrix);
    crownMesh.setColorAt(i, color.copy(tree.color));
  });
  trunkMesh.count = trees.length;
  crownMesh.count = trees.length;
  trunkMesh.instanceMatrix.needsUpdate = true;
  crownMesh.instanceMatrix.needsUpdate = true;
  if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
  trunkMesh.castShadow = crownMesh.castShadow = true;
  trunkMesh.receiveShadow = crownMesh.receiveShadow = true;
  scene.add(trunkMesh, crownMesh);
  return trees.length;
}

export function buildCampus(scene) {
  const group = new THREE.Group();
  group.name = 'GLA_University_Campus';
  scene.add(group);

  // Small lawn patches add colour without hiding the campus road network.
  for (const area of CAMPUS_MAP.green_areas || []) {
    const shape = new THREE.Shape();
    area.points.forEach((point, index) => {
      const w = pxToWorld(point[0], point[1]);
      if (index === 0) shape.moveTo(w.x, -w.z);
      else shape.lineTo(w.x, -w.z);
    });
    const lawn = new THREE.Mesh(new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: 0x70a94d, roughness: 1, side: THREE.DoubleSide }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 8.08;
    lawn.receiveShadow = true;
    group.add(lawn);
  }

  const sharedTexture = makeWindowTexture();
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x77736d, roughness: 0.88 });
  const buildingInfo = [];

  for (const building of CAMPUS_MAP.buildings) {
    const center = pxToWorld(building.center_px[0], building.center_px[1]);
    const baseY = groundHeight(center.x, center.z);
    const facadeTexture = sharedTexture.clone();
    facadeTexture.repeat.set(Math.max(1, building.width_m / 4), Math.max(1, building.height_m / 4));
    facadeTexture.needsUpdate = true;
    const wall = new THREE.MeshStandardMaterial({
      color: new THREE.Color(building.color),
      map: facadeTexture,
      roughness: 0.86
    });
    const materials = [wall, wall, roofMat, roofMat, wall, wall];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(building.width_m, building.height_m, building.depth_m), materials);
    mesh.name = 'GLA_' + building.name.replace(/[^a-z0-9]+/gi, '_');
    mesh.position.set(center.x, baseY + building.height_m / 2, center.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    if (building.height_m >= 14) {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 1.8, 2.6, 12),
        new THREE.MeshStandardMaterial({ color: 0x56636a, roughness: 0.72 })
      );
      tank.position.set(center.x + building.width_m * 0.25, baseY + building.height_m + 1.3, center.z);
      tank.castShadow = true;
      group.add(tank);
    }

    const radius = Math.hypot(building.width_m / 2, building.depth_m / 2) * 0.85;
    addCollider(center.x, center.z, radius);
    buildingInfo.push({ name: building.name, x: center.x, z: center.z, radius });
  }

  addCampusGate(scene);
  addRoadSign(scene, 130, 8, 0.04, 'DELHI ROAD', 'GLA UNIVERSITY  •  1.6 KM', 1);
  addRoadSign(scene, 760, 38, 0.45, 'GLA UNIVERSITY', 'MAIN GATE  •  KEEP LEFT', 1);

  const treeCount = buildCampusTrees(group, buildingInfo);
  return { buildings: buildingInfo.length, trees: treeCount };
}
