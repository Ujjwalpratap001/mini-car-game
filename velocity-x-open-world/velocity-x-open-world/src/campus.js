import * as THREE from 'three';
import CAMPUS_MAP from '../data/gla-campus.js';
import { groundHeight, nearestRoad, getRoutes, getSamples } from './roads.js';
import { addCollider } from './scenery.js';
import { GLA_CAMPUS_ORIGIN } from './config.js';

const WHITE = 0xf1eee7;
const IVORY = 0xe9e2d5;
const STONE = 0xd5c8b3;
const GLASS = 0x31566c;

function pxToWorld(px, py) {
  return {
    x: GLA_CAMPUS_ORIGIN.x + (px - CAMPUS_MAP.frame.origin_px[0]) * CAMPUS_MAP.frame.metres_per_px,
    z: GLA_CAMPUS_ORIGIN.z + (py - CAMPUS_MAP.frame.origin_px[1]) * CAMPUS_MAP.frame.metres_per_px
  };
}

function box(parent, name, width, height, depth, material, x, y, z, castShadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e6dfd3';
  ctx.fillRect(0, 0, 512, 512);

  // Four-storey facade module: cool reflective windows, light stone frames and slab bands.
  for (let row = 0; row < 4; row++) {
    const y = 28 + row * 120;
    ctx.fillStyle = '#c8c0b3';
    ctx.fillRect(0, y + 88, 512, 12);
    for (let col = 0; col < 4; col++) {
      const x = 26 + col * 124;
      ctx.fillStyle = '#b9b1a6';
      ctx.fillRect(x - 6, y - 7, 100, 88);
      ctx.fillStyle = '#253f53';
      ctx.fillRect(x, y, 88, 72);
      const reflection = ctx.createLinearGradient(x, y, x + 88, y + 72);
      reflection.addColorStop(0, 'rgba(231,244,250,.62)');
      reflection.addColorStop(0.28, 'rgba(126,169,191,.18)');
      reflection.addColorStop(1, 'rgba(13,36,54,.15)');
      ctx.fillStyle = reflection;
      ctx.fillRect(x + 3, y + 3, 82, 66);
      ctx.fillStyle = '#dcd3c6';
      ctx.fillRect(x + 42, y, 4, 72);
      ctx.fillRect(x, y + 34, 88, 4);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.fillRect(x + 5, y + 4, 3, 60);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function facadeMaterial(texture, color, repeatX, repeatY) {
  const map = texture.clone();
  map.repeat.set(Math.max(1, repeatX), Math.max(1, repeatY));
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color || WHITE),
    map,
    roughness: 0.82,
    metalness: 0.03
  });
}

function makeSignTexture(title, subtitle, dark = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = dark ? '#103927' : '#f3eee4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#d8b65c';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.fillStyle = dark ? '#fffdf3' : '#143e2c';
  ctx.textAlign = 'center';
  ctx.font = '900 82px Arial';
  ctx.fillText(title, 512, 112);
  ctx.fillStyle = dark ? '#e4c66d' : '#6b715e';
  ctx.font = '700 34px Arial';
  ctx.fillText(subtitle, 512, 184);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addBoard(parent, title, subtitle, width, height, x, y, z, dark = true) {
  const frame = new THREE.MeshStandardMaterial({ color: 0x25372f, metalness: 0.22, roughness: 0.62 });
  box(parent, title + '_SignFrame', width + 0.5, height + 0.5, 0.28, frame, x, y, z);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: makeSignTexture(title, subtitle, dark),
      roughness: 0.55,
      side: THREE.DoubleSide
    })
  );
  face.name = title + '_SignFace';
  face.position.set(x, y, z + 0.17);
  parent.add(face);
}

function addRoadSign(scene, point, yaw, title, subtitle, side = 1) {
  const group = new THREE.Group();
  const nx = Math.cos(yaw) * side;
  const nz = -Math.sin(yaw) * side;
  const signX = point.x + nx * 12;
  const signZ = point.z + nz * 12;
  group.position.set(signX, groundHeight(signX, signZ), signZ);
  group.rotation.y = yaw;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4b5352, metalness: 0.5, roughness: 0.58 });
  const boardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeSignTexture(title, subtitle),
    roughness: 0.55
  });
  for (const offset of [-2.6, 2.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.1, 0.25), postMat);
    post.position.set(offset, 2.05, 0);
    post.castShadow = true;
    group.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(6.3, 1.45, 0.24), postMat);
  board.position.set(0, 3.65, 0);
  group.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.2), boardMat);
  face.position.set(0, 3.65, 0.14);
  group.add(face);
  scene.add(group);
}

function addMainAcademicBuilding(parent, center, baseY, texture) {
  const building = new THREE.Group();
  building.name = 'GLA_Main_Academic_Admin_Building';
  building.position.set(center.x, baseY, center.z);
  parent.add(building);

  const wall = facadeMaterial(texture, '#eee9df', 5.8, 4.4);
  const wingWall = facadeMaterial(texture, '#e8e2d8', 2.2, 4.1);
  const stone = new THREE.MeshStandardMaterial({ color: 0xe5ded2, roughness: 0.86 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xf8f5ed, roughness: 0.72 });
  const darkGlass = new THREE.MeshStandardMaterial({
    color: 0x31566b, roughness: 0.2, metalness: 0.16,
    emissive: 0x102838, emissiveIntensity: 0.16
  });

  // Broad, symmetrical white academic facade based on the GLA building reference.
  box(building, 'MainBuilding_Podium', 70, 1.25, 41, stone, 0, 0.62, 0);
  box(building, 'MainBuilding_CentralBlock', 24, 20, 35, wall, 0, 11.25, -1);
  box(building, 'MainBuilding_WestWing', 21, 17.5, 32, wingWall, -22, 9.95, -1.5);
  box(building, 'MainBuilding_EastWing', 21, 17.5, 32, wingWall, 22, 9.95, -1.5);
  box(building, 'MainBuilding_WestCorner', 6, 18.5, 34, stone, -33, 10.45, -1);
  box(building, 'MainBuilding_EastCorner', 6, 18.5, 34, stone, 33, 10.45, -1);

  // Crisp roof edges and floor bands keep the facade from reading as one plain box.
  for (const x of [-22, 0, 22]) {
    const width = x === 0 ? 24 : 21;
    const depth = x === 0 ? 35 : 32;
    const top = x === 0 ? 21.25 : 18.7;
    box(building, 'MainBuilding_RoofCap', width + 1.2, 0.8, depth + 1.2, trim, x, top, -1);
    for (let floor = 1; floor <= 3; floor++) {
      const y = floor * 4.5 + 1.8;
      box(building, 'MainBuilding_FacadeBand', width + 0.7, 0.22, depth + 0.5, trim, x, y, -1);
    }
  }

  // The entrance portico, glazed lobby and classical columns echo the photo on the billboard.
  box(building, 'MainEntrance_GlassLobby', 13, 6.4, 0.65, darkGlass, 0, 4.5, 17.2);
  box(building, 'MainEntrance_Canopy', 22, 1.15, 8.5, trim, 0, 8.0, 21.0);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const x = i * 2.7;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 7.1, 14), trim);
    column.name = 'MainEntrance_Column';
    column.position.set(x, 4.35, 23.8);
    column.castShadow = true;
    building.add(column);
    const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.34, 14), stone);
    capital.position.set(x, 7.9, 23.8);
    building.add(capital);
  }

  const arch = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.42, 10, 32, Math.PI), trim);
  arch.name = 'MainEntrance_Arch';
  arch.position.set(0, 8.9, 18.1);
  building.add(arch);

  const pedimentShape = new THREE.Shape();
  pedimentShape.moveTo(-8, 0);
  pedimentShape.lineTo(8, 0);
  pedimentShape.lineTo(0, 4.2);
  pedimentShape.closePath();
  const pediment = new THREE.Mesh(
    new THREE.ShapeGeometry(pedimentShape),
    new THREE.MeshStandardMaterial({ color: 0xf5f1e8, roughness: 0.82, side: THREE.DoubleSide })
  );
  pediment.position.set(0, 20.5, 16.7);
  pediment.castShadow = true;
  building.add(pediment);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    trim
  );
  dome.name = 'MainBuilding_CentralDome';
  dome.scale.set(1.35, 0.72, 1);
  dome.position.set(0, 21.55, -1);
  dome.castShadow = true;
  building.add(dome);

  // Crest and clear university name above the entrance.
  addBoard(building, 'GLA UNIVERSITY', 'MATHURA  •  MAIN ACADEMIC BLOCK', 17, 2.2, 0, 13.2, 17.95, true);

  // Short, broad steps lead to the glass entrance.
  for (let step = 0; step < 4; step++) {
    box(
      building, 'MainEntrance_Step',
      18 - step * 1.2, 0.28, 1.15, stone,
      0, 0.28 + step * 0.23, 25.7 + step * 1.05
    );
  }

  const boundsRadius = Math.hypot(35, 21) + 1;
  return { name: 'GLA University Main Academic Block', x: center.x, z: center.z, radius: boundsRadius };
}

function addGenericAcademicBlock(parent, building, center, baseY, texture, rotation = 0) {
  const group = new THREE.Group();
  group.name = 'GLA_' + building.name.replace(/[^a-z0-9]+/gi, '_');
  group.position.set(center.x, baseY, center.z);
  group.rotation.y = rotation;
  parent.add(group);

  const width = building.width_m;
  const depth = building.depth_m;
  const height = building.height_m;
  const body = facadeMaterial(texture, building.color, width / 9, height / 5);
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9e2d7, roughness: 0.86 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: GLASS, metalness: 0.13, roughness: 0.22 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x777d7c, roughness: 0.9 });
  const floors = Math.max(1, building.floors || Math.round(height / 3.6));

  box(group, 'Block_Podium', width + 2.2, 0.8, depth + 2.2, cream, 0, 0.4, 0);
  box(group, 'Block_MainVolume', width, height, depth, body, 0, height / 2 + 0.8, 0);
  box(group, 'Block_RoofParapet', width + 0.8, 0.65, depth + 0.8, roof, 0, height + 1.12, 0);

  // Recessed stair tower and roof-service core create a recognisable campus-block silhouette.
  const towerWidth = Math.min(6, width * 0.16);
  box(group, 'Block_StairTower', towerWidth, height + 1.6, depth * 0.72,
    facadeMaterial(texture, '#d8d1c5', 1, height / 5),
    -width * 0.34, (height + 1.6) / 2 + 0.8, -depth * 0.08);
  box(group, 'Block_RooftopService', Math.min(9, width * 0.22), 1.5, Math.min(8, depth * 0.28),
    cream, width * 0.22, height + 1.9, -depth * 0.16);

  // Sunshades at each floor, plus vertical fins along the street-facing side.
  const floorHeight = height / floors;
  for (let floor = 1; floor < floors; floor++) {
    const y = 0.8 + floor * floorHeight;
    box(group, 'Block_FloorSunshade', width + 0.7, 0.18, 0.72, cream, 0, y, depth / 2 + 0.12);
  }
  const finCount = Math.max(3, Math.floor(width / 9));
  for (let i = 0; i <= finCount; i++) {
    const x = -width / 2 + (width * i) / finCount;
    box(group, 'Block_VerticalFacadeFin', 0.22, height + 0.25, 0.42, cream, x, height / 2 + 0.82, depth / 2 + 0.16);
  }

  // Ground-floor entrance and a small canopy distinguish each block from a plain cuboid.
  box(group, 'Block_GlazedEntrance', Math.min(8, width * 0.35), 3.2, 0.5, darkGlass,
    0, 2.45, depth / 2 + 0.22);
  box(group, 'Block_EntranceCanopy', Math.min(12, width * 0.55), 0.45, 3.2, cream,
    0, 4.35, depth / 2 + 1.4);

  const signWidth = Math.min(18, Math.max(8, width * 0.55));
  addBoard(group, building.name.toUpperCase(), 'GLA UNIVERSITY  •  MATHURA', signWidth, 1.25,
    0, Math.min(height - 2, 10), depth / 2 + 0.48, true);

  if (height >= 14) {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.55, 2.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x758188, metalness: 0.25, roughness: 0.7 })
    );
    tank.name = 'Block_RooftopWaterTank';
    tank.position.set(width * 0.22, height + 2.25, -depth * 0.22);
    tank.castShadow = true;
    group.add(tank);
  }

  return {
    name: building.name,
    x: center.x,
    z: center.z,
    radius: Math.hypot(width / 2, depth / 2) + 2
  };
}

function addFountainAndPlaza(parent, center, baseY) {
  const plaza = new THREE.Group();
  plaza.name = 'GLA_MainEntrance_Plaza';
  plaza.position.set(center.x, baseY, center.z + 42);
  parent.add(plaza);

  const paving = new THREE.MeshStandardMaterial({ color: 0xc9c4b7, roughness: 0.92 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x8b918d, roughness: 0.78 });
  const water = new THREE.MeshStandardMaterial({
    color: 0x4ca7b2, roughness: 0.18, metalness: 0.12,
    transparent: true, opacity: 0.88
  });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 0.65, 48), paving);
  ring.position.y = 0.36;
  ring.receiveShadow = true;
  plaza.add(ring);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.5, 0.85, 48), darkStone);
  basin.position.y = 0.9;
  basin.castShadow = true;
  plaza.add(basin);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(7.45, 7.45, 0.18, 48), water);
  pool.position.y = 1.38;
  plaza.add(pool);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(7.9, 0.28, 10, 48), paving);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 1.42;
  plaza.add(lip);
  const jet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.24, 3.5, 10),
    new THREE.MeshStandardMaterial({ color: 0xc7e8ec, emissive: 0x184c5b, emissiveIntensity: 0.5 })
  );
  jet.position.y = 3.05;
  plaza.add(jet);
  const central = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), water);
  central.position.y = 4.85;
  plaza.add(central);

  // Radial paving spokes and low garden planters.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const path = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 12), paving);
    path.position.set(Math.sin(a) * 14, 0.13, Math.cos(a) * 14);
    path.rotation.y = a;
    plaza.add(path);
  }
  const planter = new THREE.MeshStandardMaterial({ color: 0x526f3c, roughness: 1 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(7, 0.7, 3), planter);
    bed.position.set(Math.sin(a) * 17, 0.35, Math.cos(a) * 17);
    bed.rotation.y = a;
    plaza.add(bed);
  }
  addCollider(center.x, center.z + 42, 9.2);
}

function addSportsGround(parent) {
  // The satellite reference shows a large open green field beside the eastern building cluster.
  const center = pxToWorld(1190, 175);
  const y = groundHeight(center.x, center.z) + 0.1;
  const field = new THREE.Group();
  field.name = 'GLA_Campus_Open_Sports_Ground';
  field.position.set(center.x, y, center.z);
  parent.add(field);

  const grass = new THREE.MeshStandardMaterial({ color: 0x4f884a, roughness: 1, side: THREE.DoubleSide });
  const fieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(112, 70), grass);
  fieldMesh.rotation.x = -Math.PI / 2;
  field.add(fieldMesh);

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xdbe5d2, roughness: 1 });
  const line = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, d), lineMat);
    m.position.set(x, 0.04, z);
    field.add(m);
  };
  line(96, 0.18, 0, -29);
  line(96, 0.18, 0, 29);
  line(0.18, 58, -48, 0);
  line(0.18, 58, 48, 0);
  line(0.15, 58, 0, 0);
  const circle = new THREE.Mesh(new THREE.TorusGeometry(8, 0.11, 6, 40), lineMat);
  circle.rotation.x = Math.PI / 2;
  circle.position.y = 0.06;
  field.add(circle);
}

function addCampusGate(scene) {
  const spawn = pxToWorld(CAMPUS_MAP.spawn.point_px[0], CAMPUS_MAP.spawn.point_px[1]);
  const p0 = pxToWorld(CAMPUS_MAP.roads[0].points[0][0], CAMPUS_MAP.roads[0].points[0][1]);
  const dx = spawn.x - p0.x;
  const dz = spawn.z - p0.z;
  const yaw = Math.atan2(dx, dz);
  const normalX = Math.cos(yaw);
  const normalZ = -Math.sin(yaw);
  const gate = new THREE.Group();
  gate.name = 'GLA_University_Main_Entrance_Gate';
  gate.position.set(spawn.x, groundHeight(spawn.x, spawn.z), spawn.z);
  gate.rotation.y = yaw;

  const stone = new THREE.MeshStandardMaterial({ color: 0xe6dece, roughness: 0.84 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x163d2c, metalness: 0.12, roughness: 0.62 });
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.8, 1.8), stone);
    pillar.name = 'MainGate_StonePillar';
    pillar.position.set(side * 9.2, 3.4, 0);
    pillar.castShadow = true;
    gate.add(pillar);
    addCollider(spawn.x + normalX * side * 9.2, spawn.z + normalZ * side * 9.2, 1.4);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 2.3), dark);
    cap.position.set(side * 9.2, 6.95, 0);
    gate.add(cap);
  }
  box(gate, 'MainGate_Arch', 19.5, 1.3, 1.8, stone, 0, 7.0, 0);
  box(gate, 'MainGate_CentralPlaque', 10.8, 1.25, 0.28, dark, 0, 7.0, 1.0);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(10.3, 0.92),
    new THREE.MeshStandardMaterial({ map: makeSignTexture('GLA UNIVERSITY', 'MAIN CAMPUS  •  MATHURA'), side: THREE.DoubleSide })
  );
  face.position.set(0, 7.0, 1.16);
  gate.add(face);

  // A restrained sliding gate and security cabins make this read as an actual campus entry.
  const barMat = new THREE.MeshStandardMaterial({ color: 0xd9dfe0, metalness: 0.72, roughness: 0.28 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xb52e31, roughness: 0.6 });
  for (const side of [-1, 1]) {
    const cabin = new THREE.Group();
    cabin.position.set(side * 16.2, 0, 0);
    box(cabin, 'Gate_SecurityCabin', 4.2, 3.1, 4.2,
      new THREE.MeshStandardMaterial({ color: 0xe9e7dc, roughness: 0.76 }), 0, 1.55, 0);
    box(cabin, 'Gate_CabinWindow', 3.2, 1.35, 0.12, barMat, 0, 2.0, 2.14);
    box(cabin, 'Gate_CabinRoof', 4.6, 0.28, 4.6, dark, 0, 3.22, 0);
    gate.add(cabin);
    const barrier = new THREE.Group();
    barrier.position.set(side * 7.3, 0.9, -1.8);
    box(barrier, 'Gate_BoomBarrier', 7.2, 0.18, 0.18, stripeMat, -side * 3.6, 0, 0);
    for (let i = 0; i < 7; i++) {
      const reflectorX = -side * (6.6 - i * 1.0);
      box(barrier, 'Gate_Barrier_Reflector', 0.18, 0.2, 0.42, barMat, reflectorX, 0.02, 0);
    }
    gate.add(barrier);
  }
  scene.add(gate);
}

function addStreetLights(parent) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.72, roughness: 0.36 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xf6e6bc, emissive: 0xffd98a, emissiveIntensity: 1.1,
    metalness: 0.05, roughness: 0.25
  });
  const routes = getRoutes();
  const samples = getSamples();
  let count = 0;

  for (const route of routes) {
    if (route.name === 'DELHI ROAD' || route.name === 'HIGHWAY RING' ||
        route.name === 'LAKE ROAD' || route.name === 'LAKESIDE BRIDGE' ||
        route.name === 'MOUNTAIN PASS' || route.name === 'FOREST TRAIL' ||
        route.name === 'COUNTRY LINK' || route.name === 'HIGHWAY (ASSUMED)') continue;

    for (let k = 26; k < route.count - 8; k += 42) {
      const s = samples[route.start + k];
      const side = count % 2 === 0 ? 1 : -1;
      const nx = -s.tz * side;
      const nz = s.tx * side;
      const x = s.x + nx * 8.3;
      const z = s.z + nz * 8.3;
      const y = groundHeight(x, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 7.1, 8), poleMat);
      pole.position.set(x, y + 3.55, z);
      pole.castShadow = true;
      parent.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.13, 0.13), poleMat);
      arm.position.set(x - nx * 0.65, y + 7.0, z - nz * 0.65);
      arm.rotation.y = Math.atan2(s.tx, s.tz);
      parent.add(arm);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.42), lampMat);
      lamp.position.set(x - nx * 1.2, y + 6.85, z - nz * 1.2);
      lamp.rotation.y = Math.atan2(s.tx, s.tz);
      parent.add(lamp);
      count++;
      if (count >= 24) return;
    }
  }
}

function buildCampusTrees(parent, buildingInfo) {
  const minX = pxToWorld(0, 0).x;
  const maxX = pxToWorld(1441, 0).x;
  const minZ = pxToWorld(0, 0).z;
  const maxZ = pxToWorld(0, 732).z;
  const trees = [];
  let seed = 2718;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const target = 170;

  for (let tries = 0; tries < 12000 && trees.length < target; tries++) {
    const x = minX + random() * (maxX - minX);
    const z = minZ + random() * (maxZ - minZ);
    const road = nearestRoad(x, z);
    if (road && road.d < (road.s.halfWidth ?? 5.5) + 10) continue;
    if (buildingInfo.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius + 10)) continue;
    const height = groundHeight(x, z);
    const scale = 0.72 + random() * 0.64;
    const yaw = random() * Math.PI * 2;
    trees.push({
      x, z, y: height, scale, yaw,
      color: new THREE.Color().setHSL(0.25 + random() * 0.07, 0.4, 0.23 + random() * 0.14)
    });
    addCollider(x, z, 0.58 * scale);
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
  parent.add(trunkMesh, crownMesh);

  // A few tall palms give the main road and forecourt a landscaped university feel.
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x477644, roughness: 0.88 });
  const trunkMatPalm = new THREE.MeshStandardMaterial({ color: 0x79583d, roughness: 0.95 });
  const palms = [
    [pxToWorld(560, 330), -1.1], [pxToWorld(600, 365), -0.6],
    [pxToWorld(710, 390), 0.2], [pxToWorld(930, 270), 1.7],
    [pxToWorld(965, 315), 1.4], [pxToWorld(1150, 400), 0.9]
  ];
  for (const [p, yaw] of palms) {
    const y = groundHeight(p.x, p.z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 8.5, 8), trunkMatPalm);
    trunk.position.set(p.x, y + 4.25, p.z);
    trunk.rotation.z = -0.08;
    parent.add(trunk);
    for (let leaf = 0; leaf < 7; leaf++) {
      const a = yaw + (leaf / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.62, 6.5, 5), palmMat);
      frond.position.set(p.x + Math.cos(a) * 2.3, y + 8.3, p.z + Math.sin(a) * 2.3);
      frond.rotation.z = Math.PI / 2 - Math.sin(a) * 0.5;
      frond.rotation.x = Math.cos(a) * 0.5;
      parent.add(frond);
    }
    addCollider(p.x, p.z, 0.72);
  }

  return trees.length + palms.length;
}

export function buildCampus(scene) {
  const campus = new THREE.Group();
  campus.name = 'GLA_University_Campus';
  scene.add(campus);

  // Paved sidewalks and the green open areas are aligned to the uploaded map.
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x6f9b53, roughness: 1, side: THREE.DoubleSide });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xcac4b5, roughness: 0.95 });
  for (const area of CAMPUS_MAP.green_areas || []) {
    const shape = new THREE.Shape();
    area.points.forEach((point, index) => {
      const w = pxToWorld(point[0], point[1]);
      if (index === 0) shape.moveTo(w.x, -w.z);
      else shape.lineTo(w.x, -w.z);
    });
    shape.closePath();
    const lawn = new THREE.Mesh(new THREE.ShapeGeometry(shape), lawnMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 8.1;
    lawn.receiveShadow = true;
    campus.add(lawn);
  }

  const sharedTexture = makeWindowTexture();
  const buildingInfo = [];
  for (const building of CAMPUS_MAP.buildings) {
    const center = pxToWorld(building.center_px[0], building.center_px[1]);
    const baseY = groundHeight(center.x, center.z);
    const isMain = building.name.includes('Academic / Admin');

    if (isMain) {
      const main = addMainAcademicBuilding(campus, center, baseY, sharedTexture);
      addCollider(main.x, main.z, main.radius);
      buildingInfo.push(main);
      addFountainAndPlaza(campus, center, baseY);
      continue;
    }

    const rotations = {
      'GLAIPS & IPR': 0.18,
      'GLA ITM': -0.14,
      'D Block': 0.08,
      'E Block': -0.12,
      'C Block Mess': 0.05,
      'Mess E & F Block': -0.1,
      'G Block': 0.03,
      'GLA Staff Residence 1': 0.4,
      'GLA Staff Residence 2': 0.35,
      'Yamuna Hostel': -0.12,
      'ITM Canteen': 0.24
    };
    const info = addGenericAcademicBlock(campus, building, center, baseY, sharedTexture,
      rotations[building.name] || 0);
    buildingInfo.push(info);
    addCollider(info.x, info.z, info.radius);
  }

  addSportsGround(campus);
  addCampusGate(scene);

  // Signs sit on the actual approach and campus roads, not out in the empty world.
  addRoadSign(scene, pxToWorld(300, 300), 0.55, 'GLA ROAD', 'MAIN CAMPUS  •  FOLLOW THE ROAD');
  addRoadSign(scene, pxToWorld(1040, 330), 1.52, 'G BLOCK ROAD', 'ACADEMIC BLOCKS  •  KEEP LEFT');

  addStreetLights(campus);
  const treeCount = buildCampusTrees(campus, buildingInfo);
  return { buildings: buildingInfo.length, trees: treeCount, landmarks: 3 };
}
