import * as THREE from 'three';
import CAMPUS_MAP from '../data/gla-campus.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundHeight, nearestRoad, getRoutes, getSamples } from './roads.js';
import { addCollider, addBoxCollider } from './scenery.js';
import { GLA_CAMPUS_ORIGIN } from './config.js';
import {
  facadeTexture, roofMaps, grassMaps, courtMaps, concreteMaps, wallMaps,
  contactShadowMaterial
} from './textures.js';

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

const _facadeCache = {};
function makeWindowTexture(variant = 'academic') {
  if (!_facadeCache[variant]) _facadeCache[variant] = facadeTexture(variant);
  return _facadeCache[variant];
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

  const wall = facadeMaterial(texture, '#f5efe2', 1.8, 1.4);
  const wingWall = facadeMaterial(texture, '#efe7d8', 1.6, 1.25);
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
  box(building, 'MainBuilding_WestCorner', 6, 18.5, 34, wingWall, -33, 10.45, -1);
  box(building, 'MainBuilding_EastCorner', 6, 18.5, 34, wingWall, 33, 10.45, -1);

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
  return { name: 'GLA University Main Academic Block', x: center.x, z: center.z, radius: boundsRadius, halfW: 36, halfD: 22, rotation: 0 };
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
  const variant = { hostel: 'hostel', residence: 'residence', mess: 'mess', canteen: 'mess' }[building.type] || 'academic';
  const body = facadeMaterial(makeWindowTexture(variant), building.color, width / 14, Math.max(0.35, height / 14.4));
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9e2d7, roughness: 0.86 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: GLASS, metalness: 0.35, roughness: 0.12, envMapIntensity: 1.3 });
  const roof = new THREE.MeshStandardMaterial({ ...roofMaps(), roughness: 0.95 });
  const floors = Math.max(1, building.floors || Math.round(height / 3.6));

  box(group, 'Block_Podium', width + 2.2, 0.8, depth + 2.2, cream, 0, 0.4, 0);
  // Dark stone plinth + soft contact shadow ground the building visually
  box(group, 'Block_Plinth', width + 0.5, 1.1, depth + 0.5,
    new THREE.MeshStandardMaterial({ color: 0x8d8474, roughness: 0.95 }), 0, 0.55, 0);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 14, depth + 14), contactShadowMaterial(0.85));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.06;
  contact.renderOrder = 1;
  group.add(contact);
  if (width > 46 && depth > 34) {
    // Large GLA academic/hostel blocks are courtyard buildings: four wings
    // around a hollow centre, as seen in the satellite references.
    const wing = 13;
    box(group, 'Block_CourtyardWingN', width, height, wing, body, 0, height / 2 + 0.8, -depth / 2 + wing / 2);
    box(group, 'Block_CourtyardWingS', width, height, wing, body, 0, height / 2 + 0.8, depth / 2 - wing / 2);
    box(group, 'Block_CourtyardWingW', wing, height, depth - wing * 2, body, -width / 2 + wing / 2, height / 2 + 0.8, 0);
    box(group, 'Block_CourtyardWingE', wing, height, depth - wing * 2, body, width / 2 - wing / 2, height / 2 + 0.8, 0);
    const court = new THREE.Mesh(
      new THREE.PlaneGeometry(width - wing * 2, depth - wing * 2),
      new THREE.MeshStandardMaterial({ color: 0x6f9b53, roughness: 1 })
    );
    court.rotation.x = -Math.PI / 2;
    court.position.y = 0.86;
    court.receiveShadow = true;
    group.add(court);
    box(group, 'Block_RoofParapet', width + 0.8, 0.65, wing + 0.8, roof, 0, height + 1.12, -depth / 2 + wing / 2);
    box(group, 'Block_RoofParapet', width + 0.8, 0.65, wing + 0.8, roof, 0, height + 1.12, depth / 2 - wing / 2);
  } else {
    box(group, 'Block_MainVolume', width, height, depth, body, 0, height / 2 + 0.8, 0);
    box(group, 'Block_RoofParapet', width + 0.8, 0.65, depth + 0.8, roof, 0, height + 1.12, 0);
  }
  if (building.type === 'temple') {
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(Math.min(width, depth) * 0.32, height * 0.95, 8),
      new THREE.MeshStandardMaterial({ color: 0xd8b65c, metalness: 0.35, roughness: 0.45 })
    );
    spire.name = 'Temple_Spire';
    spire.position.y = height + height * 0.47;
    spire.castShadow = true;
    group.add(spire);
  }
  if (building.type === 'mess' || building.type === 'canteen') {
    // Shaded outdoor seating strip in front of food buildings.
    box(group, 'Food_Awning', Math.min(width * 0.8, 26), 0.22, 4.6,
      new THREE.MeshStandardMaterial({ color: 0xb52e31, roughness: 0.7 }),
      0, 3.4, depth / 2 + 2.6);
  }

  // Recessed stair tower and roof-service core create a recognisable campus-block silhouette.
  const towerWidth = Math.min(6, width * 0.16);
  box(group, 'Block_StairTower', towerWidth, height + 1.6, depth * 0.72,
    facadeMaterial(makeWindowTexture(variant), '#d8d1c5', 0.45, Math.max(0.35, height / 14.4)),
    -width * 0.34, (height + 1.6) / 2 + 0.8, -depth * 0.08);
  box(group, 'Block_RooftopService', Math.min(9, width * 0.22), 1.5, Math.min(8, depth * 0.28),
    cream, width * 0.22, height + 1.9, -depth * 0.16);

  // Sunshades at each floor, plus vertical fins along the street-facing side.
  const floorHeight = height / floors;
  for (let floor = 1; floor < floors; floor++) {
    const y = 0.8 + floor * floorHeight;
    box(group, 'Block_FloorSunshade', width + 0.7, 0.18, 0.72, cream, 0, y, depth / 2 + 0.12);
  }
  const finCount = Math.max(3, Math.floor(width / 16));
  for (let i = 0; i <= finCount; i++) {
    const x = -width / 2 + (width * i) / finCount;
    box(group, 'Block_VerticalFacadeFin', 0.22, height + 0.25, 0.42, cream, x, height / 2 + 0.82, depth / 2 + 0.16);
  }

  // Ground-floor entrance and a small canopy distinguish each block from a plain cuboid.
  box(group, 'Block_GlazedEntrance', Math.min(8, width * 0.35), 3.2, 0.5, darkGlass,
    0, 2.45, depth / 2 + 0.22);
  box(group, 'Block_EntranceCanopy', Math.min(12, width * 0.55), 0.45, 3.2, cream,
    0, 4.35, depth / 2 + 1.4);

  const signWidth = Math.min(22, Math.max(9, width * 0.6));
  const subtitle = {
    academic: 'GLA UNIVERSITY  •  MATHURA', hostel: 'GLA UNIVERSITY  •  HOSTEL',
    mess: 'GLA UNIVERSITY  •  MESS', canteen: 'GLA UNIVERSITY  •  CANTEEN',
    residence: 'GLA UNIVERSITY  •  STAFF RESIDENCE', temple: 'GLA UNIVERSITY  •  TEMPLE'
  }[building.type] || 'GLA UNIVERSITY  •  MATHURA';
  addBoard(group, building.name.toUpperCase(), subtitle, signWidth, 1.35,
    0, Math.min(height - 1.5, 11), depth / 2 + 0.48, true);

  if (building.type === 'hostel' || building.type === 'residence') {
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xd9cfba, roughness: 0.9 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x4c5250, metalness: 0.5, roughness: 0.5 });
    for (let floor = 1; floor < floors; floor++) {
      const y = 0.8 + floor * floorHeight;
      box(group, 'Hostel_BalconySlab', width * 0.92, 0.18, 1.5, slabMat, 0, y - 0.4, depth / 2 + 0.75);
      box(group, 'Hostel_BalconyRail', width * 0.92, 0.08, 0.08, railMat, 0, y + 0.55, depth / 2 + 1.45);
    }
  }
  if (building.type === 'academic' && width > 40) {
    // Rooftop solar array: tilted dark-blue panels on frames
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x1d3a5f, metalness: 0.55, roughness: 0.22, envMapIntensity: 1.4
    });
    for (let i = 0; i < 4; i++) {
      const panel = box(group, 'Roof_SolarPanel', 7, 0.12, 4.2, panelMat,
        -width * 0.3 + i * (width * 0.2), height + 2.1, depth * 0.18);
      panel.rotation.x = -0.42;
    }
  }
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
    radius: Math.hypot(width / 2, depth / 2) + 2,
    halfW: width / 2 + 0.6,
    halfD: depth / 2 + 0.6,
    rotation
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

function addGrounds(parent) {
  const grass = new THREE.MeshStandardMaterial({ ...grassMaps(), roughness: 1, side: THREE.DoubleSide });
  grass.map.repeat.set(14, 14);
  const mown = new THREE.MeshStandardMaterial({ ...grassMaps({ stripes: true, base: '#527f36' }), roughness: 1, side: THREE.DoubleSide });
  mown.map.repeat.set(10, 10);
  const courtMat = new THREE.MeshStandardMaterial({ ...courtMaps('#8a5f43'), roughness: 0.95, side: THREE.DoubleSide });
  courtMat.map.repeat.set(4, 4);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xe8eee0, roughness: 1 });
  for (const area of CAMPUS_MAP.green_areas || []) {
    let mesh;
    let cx;
    let cz;
    let rx;
    let rz;
    if (area.points) {
      const shape = new THREE.Shape();
      area.points.forEach((point, i) => {
        const w = pxToWorld(point[0], point[1]);
        if (i === 0) shape.moveTo(w.x, -w.z);
        else shape.lineTo(w.x, -w.z);
      });
      shape.closePath();
      mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mown);
      mesh.rotation.x = -Math.PI / 2;
      const pts = area.points.map(([a, b]) => pxToWorld(a, b));
      cx = pts.reduce((sum, q) => sum + q.x, 0) / pts.length;
      cz = pts.reduce((sum, q) => sum + q.z, 0) / pts.length;
      rx = (Math.max(...pts.map((q) => q.x)) - Math.min(...pts.map((q) => q.x))) / 2;
      rz = (Math.max(...pts.map((q) => q.z)) - Math.min(...pts.map((q) => q.z))) / 2;
      mesh.position.y = groundHeight(cx, cz) + 0.14;
    } else {
      const c = pxToWorld(area.center[0], area.center[1]);
      cx = c.x;
      cz = c.z;
      [rx, rz] = area.radius;
      mesh = new THREE.Mesh(
        new THREE.CircleGeometry(1, 40),
        area.kind === 'court' ? courtMat : (area.kind === 'cricket' || area.kind === 'football' ? mown : grass)
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.set(rx, rz, 1);
      mesh.position.set(cx, groundHeight(cx, cz) + 0.14, cz);
    }
    mesh.name = 'GLA_' + area.name.replace(/[^a-z0-9]+/gi, '_');
    mesh.receiveShadow = true;
    parent.add(mesh);

    const y = groundHeight(cx, cz) + 0.2;
    const line = (w, d, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), lineMat);
      m.position.set(x, y, z);
      parent.add(m);
    };
    if (area.kind === 'cricket') {
      const pitch = new THREE.Mesh(
        new THREE.BoxGeometry(20, 0.06, 3.2),
        new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 1 })
      );
      pitch.position.set(cx, y, cz);
      parent.add(pitch);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rx * 0.92, 0.16, 6, 56), lineMat);
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(1, rz / rx, 1);
      ring.position.set(cx, y, cz);
      parent.add(ring);
    } else if (area.kind === 'football') {
      line(rx * 1.7, 0.22, cx, cz - rz * 0.82);
      line(rx * 1.7, 0.22, cx, cz + rz * 0.82);
      line(0.22, rz * 1.64, cx - rx * 0.85, cz);
      line(0.22, rz * 1.64, cx + rx * 0.85, cz);
      line(0.18, rz * 1.64, cx, cz);
      const circle = new THREE.Mesh(new THREE.TorusGeometry(9, 0.14, 6, 36), lineMat);
      circle.rotation.x = Math.PI / 2;
      circle.position.set(cx, y, cz);
      parent.add(circle);
      for (const side of [-1, 1]) {
        const goal = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 2.4, 7.3),
          new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.5 })
        );
        goal.position.set(cx + side * rx * 0.85, y + 1.2, cz);
        parent.add(goal);
      }
    } else if (area.kind === 'court') {
      line(rx * 1.8, 0.18, cx, cz - rz * 0.9);
      line(rx * 1.8, 0.18, cx, cz + rz * 0.9);
      line(0.18, rz * 1.8, cx, cz);
    } else if (area.kind === 'helipad') {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(rx * 0.8, 32),
        new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.9, side: THREE.DoubleSide })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(cx, y + 0.02, cz);
      parent.add(pad);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rx * 0.62, 0.3, 6, 40), lineMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, y + 0.05, cz);
      parent.add(ring);
    }
  }
}

function addParking(parent) {
  const asphalt = new THREE.MeshStandardMaterial({ ...concreteMaps('#4a4f55', 'rgba(20,22,26,0.6)'), roughness: 0.97, side: THREE.DoubleSide });
  asphalt.map.repeat.set(8, 8);
  const bayMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.7 });
  const carBodies = [];
  const bayLines = [];
  const palette = [0xd8dde3, 0x8a939e, 0x34506e, 0x7a2e35, 0x2e4a3a, 0xc7cdd4, 0x1f2733];
  let seed = 5511;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const lot of CAMPUS_MAP.parking || []) {
    const c = pxToWorld(lot.center[0], lot.center[1]);
    const [w, d] = lot.size;
    const y = groundHeight(c.x, c.z) + 0.16;
    const slab = new THREE.Mesh(new THREE.PlaneGeometry(w, d), asphalt);
    slab.rotation.x = -Math.PI / 2;
    slab.rotation.z = -(lot.rotation || 0);
    slab.position.set(c.x, y, c.z);
    slab.receiveShadow = true;
    slab.name = 'GLA_' + lot.name.replace(/[^a-z0-9]+/gi, '_');
    parent.add(slab);
    const cos = Math.cos(lot.rotation || 0);
    const sin = Math.sin(lot.rotation || 0);
    const toWorld = (lx, lz) => [c.x + lx * cos + lz * sin, c.z - lx * sin + lz * cos];
    const bays = Math.floor(w / 5.4);
    for (let i = 0; i < bays; i++) {
      const lx = -w / 2 + 3 + i * 5.4;
      for (const rowZ of [-d / 2 + 5, d / 2 - 5]) {
        const [bx, bz] = toWorld(lx, rowZ);
        bayLines.push({ x: bx, y: y + 0.04, z: bz, yaw: lot.rotation || 0 });
        if (random() < 0.52) {
          const [px2, pz2] = toWorld(lx + 2.4, rowZ);
          carBodies.push({
            x: px2, z: pz2, y: groundHeight(px2, pz2) + 0.18,
            yaw: (lot.rotation || 0) + (rowZ < 0 ? 0 : Math.PI),
            color: palette[Math.floor(random() * palette.length)]
          });
          addCollider(px2, pz2, 1.9);
        }
      }
    }
  }
  if (bayLines.length) {
    const bayMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.04, 5.4), bayMat, bayLines.length);
    const bayDummy = new THREE.Object3D();
    bayLines.forEach((bay, i) => {
      bayDummy.position.set(bay.x, bay.y, bay.z);
      bayDummy.rotation.set(0, bay.yaw, 0);
      bayDummy.scale.set(1, 1, 1);
      bayDummy.updateMatrix();
      bayMesh.setMatrixAt(i, bayDummy.matrix);
    });
    bayMesh.instanceMatrix.needsUpdate = true;
    bayMesh.frustumCulled = false;
    parent.add(bayMesh);
  }
  if (!carBodies.length) return;
  const bodyMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.78, 0.62, 4.3).translate(0, 0.55, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.35 }),
    carBodies.length
  );
  const cabinMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.58, 0.55, 2.1).translate(0, 1.08, -0.15),
    new THREE.MeshStandardMaterial({ color: 0x16222e, roughness: 0.18, metalness: 0.2 }),
    carBodies.length
  );
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  carBodies.forEach((car, i) => {
    dummy.position.set(car.x, car.y, car.z);
    dummy.rotation.set(0, car.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bodyMesh.setMatrixAt(i, dummy.matrix);
    cabinMesh.setMatrixAt(i, dummy.matrix);
    bodyMesh.setColorAt(i, color.set(car.color));
  });
  bodyMesh.instanceMatrix.needsUpdate = true;
  cabinMesh.instanceMatrix.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
  bodyMesh.castShadow = cabinMesh.castShadow = true;
  parent.add(bodyMesh, cabinMesh);
}

function addBoundaryWall(parent) {
  // Frontage wall either side of the Main Gate plus the northern edge.
  // (Full perimeter walls would block the real east/south road exits.)
  const segments = [
    [[-14, -16], [-34, -120]], [[-34, -120], [-20, -230]],
    [[-20, -230], [180, -255]], [[180, -255], [430, -240]],
    [[-14, 22], [-6, 130]], [[-6, 130], [30, 240]]
  ];
  const pieces = [];
  for (const [a, b] of segments) {
    const wa = pxToWorld(a[0], a[1]);
    const wb = pxToWorld(b[0], b[1]);
    const len = Math.hypot(wb.x - wa.x, wb.z - wa.z);
    const steps = Math.max(2, Math.round(len / 14));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const x = wa.x + (wb.x - wa.x) * t;
      const z = wa.z + (wb.z - wa.z) * t;
      pieces.push({
        x, y: groundHeight(x, z), z,
        yaw: Math.atan2(wb.x - wa.x, wb.z - wa.z), len: len / steps + 0.3
      });
      addCollider(x, z, 1.6);
    }
  }
  const dummy = new THREE.Object3D();
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 2.5, 1),
    new THREE.MeshStandardMaterial({ ...wallMaps(), roughness: 0.92 }),
    pieces.length
  );
  const caps = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.8, 0.28, 1),
    new THREE.MeshStandardMaterial({ color: 0x8a4a3a, roughness: 0.85 }),
    pieces.length
  );
  pieces.forEach((piece, i) => {
    dummy.rotation.set(0, piece.yaw, 0);
    dummy.scale.set(1, 1, piece.len);
    dummy.position.set(piece.x, piece.y + 1.25, piece.z);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    dummy.position.set(piece.x, piece.y + 2.62, piece.z);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  });
  walls.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  walls.castShadow = walls.receiveShadow = true;
  walls.frustumCulled = caps.frustumCulled = false;
  parent.add(walls, caps);
}

function addFootpaths(parent) {
  // Paved footpath slabs flanking the campus roads (instanced).
  const slabs = [];
  const routes = getRoutes();
  const samples = getSamples();
  for (const route of routes) {
    if (route.name === 'DELHI ROAD' || route.name === 'HIGHWAY RING' ||
        route.name === 'COASTAL HIGHWAY' || route.name === 'CITY LOOP' ||
        route.name === 'CITY LINK' || route.name === 'LAKE ROAD' ||
        route.name === 'LAKESIDE BRIDGE' || route.name === 'MOUNTAIN PASS' ||
        route.name === 'FOREST TRAIL' || route.name === 'COUNTRY LINK' ||
        route.name.startsWith('AGRA-DELHI')) continue;
    for (let k = 2; k < route.count - 2; k += 3) {
      const s = samples[route.start + k];
      const nx = -s.tz;
      const nz = s.tx;
      const off = (s.halfWidth ?? 4) + 1.15;
      for (const side of [-1, 1]) {
        slabs.push({
          x: s.x + nx * side * off, y: s.y + 0.24, z: s.z + nz * side * off,
          yaw: Math.atan2(s.tx, s.tz)
        });
      }
    }
  }
  if (!slabs.length) return;
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.7, 0.12, 6.2),
    new THREE.MeshStandardMaterial({ ...concreteMaps(), roughness: 0.95 }),
    slabs.length
  );
  const dummy = new THREE.Object3D();
  slabs.forEach((slab, i) => {
    dummy.position.set(slab.x, slab.y, slab.z);
    dummy.rotation.set(0, slab.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
}

function addCampusGate(scene) {
  const gatePoint = CAMPUS_MAP.gate?.point_px || CAMPUS_MAP.spawn.point_px;
  const spawn = pxToWorld(gatePoint[0], gatePoint[1]);
  const yaw = CAMPUS_MAP.gate?.yaw ?? -Math.PI / 2;
  const normalX = Math.cos(yaw);
  const normalZ = -Math.sin(yaw);
  const gate = new THREE.Group();
  gate.name = 'GLA_University_Main_Entrance_Gate';
  gate.position.set(spawn.x, groundHeight(spawn.x, spawn.z), spawn.z);
  gate.rotation.y = yaw;

  const stone = new THREE.MeshStandardMaterial({ ...wallMaps(), roughness: 0.86 });
  const stonePlain = new THREE.MeshStandardMaterial({ color: 0xe8dfca, roughness: 0.82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x123c2a, metalness: 0.15, roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24d, metalness: 0.65, roughness: 0.32 });
  for (const side of [-1, 1]) {
    // Stepped stone pylons: plinth, shaft, capital — a landmark, not posts.
    box(gate, 'MainGate_Plinth', 3.4, 1.1, 3.4, stonePlain, side * 10.4, 0.55, 0);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9.6, 2.4), stone);
    pillar.name = 'MainGate_StonePillar';
    pillar.position.set(side * 10.4, 4.8, 0);
    pillar.castShadow = pillar.receiveShadow = true;
    gate.add(pillar);
    addCollider(spawn.x + normalX * side * 10.4, spawn.z + normalZ * side * 10.4, 1.7);
    box(gate, 'MainGate_PillarBand', 2.7, 0.5, 2.7, gold, side * 10.4, 8.55, 0);
    box(gate, 'MainGate_PillarCap', 3.1, 0.55, 3.1, dark, side * 10.4, 9.85, 0);
    // Vertical green banner on each pylon face
    box(gate, 'MainGate_Banner', 1.15, 5.6, 0.1, dark, side * 10.4, 5.2, 1.26);
    box(gate, 'MainGate_BannerTrim', 1.15, 0.35, 0.12, gold, side * 10.4, 2.55, 1.26);
    // Globe lamp on the capital (emissive: reads at dusk/night, blooms on High)
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffdf9e, emissiveIntensity: 1.6 })
    );
    globe.position.set(side * 10.4, 10.55, 0);
    gate.add(globe);
    // Trimmed hedge + flower bed flanking the approach
    const hedge = box(gate, 'MainGate_Hedge', 7.5, 0.95, 1.5,
      new THREE.MeshStandardMaterial({ color: 0x2f5c2a, roughness: 0.95 }), side * 15.5, 0.48, 3.4);
    hedge.castShadow = true;
    box(gate, 'MainGate_FlowerBed', 7.5, 0.32, 0.9,
      new THREE.MeshStandardMaterial({ color: 0x6d4a63, roughness: 0.9 }), side * 15.5, 0.16, 4.6);
  }
  // Twin arch beams with gold trim and a large sign readable from Delhi Road
  box(gate, 'MainGate_Arch', 23.2, 1.7, 2.2, stonePlain, 0, 9.35, 0);
  box(gate, 'MainGate_ArchTrim', 23.2, 0.32, 2.35, gold, 0, 8.42, 0);
  box(gate, 'MainGate_ArchTop', 15, 0.8, 1.8, dark, 0, 10.55, 0);
  box(gate, 'MainGate_CentralPlaque', 14.6, 1.55, 0.3, dark, 0, 9.35, 1.18);
  const signMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('GLA UNIVERSITY', 'MAIN CAMPUS  •  MATHURA'),
    emissive: 0xffffff, emissiveMap: makeSignTexture('GLA UNIVERSITY', 'MAIN CAMPUS  •  MATHURA'),
    emissiveIntensity: 0.35, side: THREE.DoubleSide
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(14.1, 1.35), signMat);
  face.position.set(0, 9.35, 1.35);
  gate.add(face);
  const faceBack = face.clone();
  faceBack.position.z = -1.35;
  faceBack.rotation.y = Math.PI;
  gate.add(faceBack);
  // Zebra crossing + speed breaker on the approach (local +z faces Delhi Road)
  const paint = new THREE.MeshStandardMaterial({ color: 0xe8ebee, roughness: 0.8 });
  for (let i = -4; i <= 4; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 3.6), paint);
    stripe.position.set(i * 1.9, 0.42, 9.5);
    stripe.receiveShadow = true;
    gate.add(stripe);
  }
  const breaker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 15, 10, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.9 })
  );
  breaker.rotation.z = Math.PI / 2;
  breaker.rotation.y = Math.PI / 2;
  breaker.position.set(0, 0.38, 14.5);
  gate.add(breaker);
  for (let i = -3; i <= 3; i += 2) {
    box(gate, 'Gate_BreakerStripe', 1.6, 0.1, 0.62,
      new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 }), i * 2.1, 0.66, 14.5);
  }
  const barMat = new THREE.MeshStandardMaterial({ color: 0xd9dfe0, metalness: 0.72, roughness: 0.28 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xb52e31, roughness: 0.6 });
  for (const side of [-1, 1]) {
    const cabin = new THREE.Group();
    cabin.position.set(side * 18.4, 0, 0);
    box(cabin, 'Gate_SecurityCabin', 4.2, 3.1, 4.2,
      new THREE.MeshStandardMaterial({ color: 0xe9e7dc, roughness: 0.76 }), 0, 1.55, 0);
    box(cabin, 'Gate_CabinWindow', 3.2, 1.35, 0.12, barMat, 0, 2.0, 2.14);
    box(cabin, 'Gate_CabinRoof', 4.6, 0.28, 4.6, dark, 0, 3.22, 0);
    gate.add(cabin);
    addCollider(spawn.x + normalX * side * 18.4, spawn.z + normalZ * side * 18.4, 2.6);
    // Boom barriers are raised (vertical) so the entrance stays driveable.
    const barrier = new THREE.Group();
    barrier.position.set(side * 8.6, 0.9, -1.8);
    box(barrier, 'Gate_BoomBarrier_Raised', 0.18, 6.4, 0.18, stripeMat, 0, 3.2, 0);
    gate.add(barrier);
  }
  scene.add(gate);
}

function addStreetLights(parent) {
  const routes = getRoutes();
  const samples = getSamples();
  const lamps = [];
  for (const route of routes) {
    if (route.name === 'DELHI ROAD' || route.name === 'HIGHWAY RING' ||
        route.name === 'COASTAL HIGHWAY' || route.name === 'CITY LOOP' ||
        route.name === 'CITY LINK' || route.name === 'LAKE ROAD' ||
        route.name === 'LAKESIDE BRIDGE' || route.name === 'MOUNTAIN PASS' ||
        route.name === 'FOREST TRAIL' || route.name === 'COUNTRY LINK' ||
        route.name.startsWith('AGRA-DELHI')) continue;
    for (let k = 18; k < route.count - 8; k += 30) {
      const s = samples[route.start + k];
      const side = lamps.length % 2 === 0 ? 1 : -1;
      const nx = -s.tz * side;
      const nz = s.tx * side;
      const off = (s.halfWidth ?? 4) + 2.6;
      const x = s.x + nx * off;
      const z = s.z + nz * off;
      lamps.push({ x, y: groundHeight(x, z), z, nx, nz, yaw: Math.atan2(s.tx, s.tz) });
      if (lamps.length >= 90) break;
    }
    if (lamps.length >= 90) break;
  }
  if (!lamps.length) return;
  const dummy = new THREE.Object3D();
  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.13, 0.2, 7.1, 8).translate(0, 3.55, 0),
    new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.72, roughness: 0.36 }),
    lamps.length
  );
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.9, 0.16, 0.42),
    new THREE.MeshStandardMaterial({
      color: 0xf6e6bc, emissive: 0xffd98a, emissiveIntensity: 1.1, roughness: 0.25
    }),
    lamps.length
  );
  lamps.forEach((lamp, i) => {
    dummy.rotation.set(0, lamp.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(lamp.x, lamp.y, lamp.z);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lamp.x - lamp.nx * 1.2, lamp.y + 6.85, lamp.z - lamp.nz * 1.2);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  poles.castShadow = true;
  poles.frustumCulled = heads.frustumCulled = false;
  parent.add(poles, heads);
}

function buildCampusTrees(parent, buildingInfo) {
  const minX = pxToWorld(-60, 0).x;
  const maxX = pxToWorld(930, 0).x;
  const minZ = pxToWorld(0, -260).z;
  const maxZ = pxToWorld(0, 430).z;
  const trees = [];
  let seed = 2718;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const target = 300;

  for (let tries = 0; tries < 30000 && trees.length < target; tries++) {
    const x = minX + random() * (maxX - minX);
    const z = minZ + random() * (maxZ - minZ);
    const road = nearestRoad(x, z);
    if (road && road.d < (road.s.halfWidth ?? 5.5) + 10) continue;
    if (buildingInfo.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius + 10)) continue;
    const height = groundHeight(x, z);
    const scale = 0.95 + random() * 0.75;
    const yaw = random() * Math.PI * 2;
    trees.push({
      x, z, y: height, scale, yaw,
      color: new THREE.Color().setHSL(0.25 + random() * 0.07, 0.5, 0.13 + random() * 0.08)
    });
    addCollider(x, z, 0.58 * scale);
  }

  const trunkGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.2, 0.34, 3.4, 7).translate(0, 1.7, 0),
    new THREE.CylinderGeometry(0.09, 0.14, 1.9, 5).rotateZ(0.55).translate(0.55, 3.6, 0.1),
    new THREE.CylinderGeometry(0.09, 0.14, 1.7, 5).rotateZ(-0.5).rotateY(1.2).translate(-0.5, 3.5, -0.2)
  ]);
  // Layered, flattened canopy blobs read as a real tree crown, not a lollipop.
  const blob = (r, x, y, z) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1, 0.72, 1);
    g.translate(x, y, z);
    return g;
  };
  const crownGeo = mergeGeometries([
    blob(2.35, 0, 4.6, 0), blob(1.65, 1.25, 5.5, 0.5),
    blob(1.5, -1.3, 5.3, -0.4), blob(1.25, 0.15, 6.15, -0.7)
  ]);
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
  const blobMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(7.5, 7.5).rotateX(-Math.PI / 2),
    contactShadowMaterial(0.8), Math.max(1, trees.length));
  trees.forEach((tree, i) => {
    position.set(tree.x, tree.y + 0.07, tree.z);
    scaleVector.set(tree.scale, 1, tree.scale);
    matrix.compose(position, new THREE.Quaternion(), scaleVector);
    blobMesh.setMatrixAt(i, matrix);
  });
  blobMesh.count = trees.length;
  blobMesh.instanceMatrix.needsUpdate = true;
  blobMesh.renderOrder = 1;
  parent.add(blobMesh);
  trunkMesh.castShadow = crownMesh.castShadow = true;
  trunkMesh.receiveShadow = crownMesh.receiveShadow = true;
  parent.add(trunkMesh, crownMesh);

  // A few tall palms give the main road and forecourt a landscaped university feel.
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x477644, roughness: 0.88 });
  const trunkMatPalm = new THREE.MeshStandardMaterial({ color: 0x79583d, roughness: 0.95 });
  const palms = [
    [pxToWorld(30, 30), -1.1], [pxToWorld(90, -20), -0.6],
    [pxToWorld(210, -60), 0.2], [pxToWorld(430, 60), 1.7],
    [pxToWorld(600, -40), 1.4], [pxToWorld(790, -20), 0.9]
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

function addCampusFurniture(parent) {
  // Benches, trimmed hedges and direction signs along the main campus roads.
  const routes = getRoutes();
  const samples = getSamples();
  const benchSpots = [];
  const hedgeSpots = [];
  for (const route of routes) {
    if (!/GLA ROAD|GLNA|G BLOCK|WINGS|MAIN GATE/i.test(route.name)) continue;
    for (let k = 6; k < route.count - 6; k += 14) {
      const sm = samples[route.start + k];
      const nx = -sm.tz;
      const nz = sm.tx;
      const off = (sm.halfWidth ?? 4) + 3.4;
      const side = (k / 14) % 2 === 0 ? 1 : -1;
      const clear = (x, z) => {
        if (Math.hypot(x - 920, z - 30) < 150) return false;
        const n = nearestRoad(x, z);
        return !n || n.d > (n.s.halfWidth ?? 5.5) + 2.2;
      };
      const bx = sm.x + nx * side * off;
      const bz = sm.z + nz * side * off;
      const hx = sm.x - nx * side * off;
      const hz = sm.z - nz * side * off;
      if (clear(bx, bz)) benchSpots.push({ x: bx, y: sm.y, z: bz, yaw: Math.atan2(sm.tx, sm.tz) });
      if (clear(hx, hz)) hedgeSpots.push({ x: hx, y: sm.y, z: hz, yaw: Math.atan2(sm.tx, sm.tz) });
    }
  }
  const dummy = new THREE.Object3D();
  if (benchSpots.length) {
    const seat = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.1, 0.12, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x8a5f3d, roughness: 0.85 }), benchSpots.length);
    const legs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.9, 0.45, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3c4248, metalness: 0.5, roughness: 0.5 }), benchSpots.length);
    benchSpots.forEach((b, i) => {
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(b.x, b.y + 0.62, b.z);
      dummy.updateMatrix();
      seat.setMatrixAt(i, dummy.matrix);
      dummy.position.set(b.x, b.y + 0.34, b.z);
      dummy.updateMatrix();
      legs.setMatrixAt(i, dummy.matrix);
    });
    seat.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
    seat.castShadow = true;
    seat.frustumCulled = legs.frustumCulled = false;
    parent.add(seat, legs);
  }
  if (hedgeSpots.length) {
    const hedges = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.3, 0.85, 7),
      new THREE.MeshStandardMaterial({ color: 0x2e5a29, roughness: 0.95 }), hedgeSpots.length);
    hedgeSpots.forEach((h, i) => {
      dummy.rotation.set(0, h.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(h.x, h.y + 0.55, h.z);
      dummy.updateMatrix();
      hedges.setMatrixAt(i, dummy.matrix);
    });
    hedges.instanceMatrix.needsUpdate = true;
    hedges.castShadow = true;
    hedges.frustumCulled = false;
    parent.add(hedges);
  }
  // Direction signs at key junctions (estimated positions, real place names)
  const signs = [
    [46, -34, 'ACADEMIC BLOCKS', 'AB-1 → AB-11'],
    [300, -60, 'GLA ITM', 'LIBRARY • CANTEEN'],
    [560, 40, 'CRICKET GROUND', 'KC • NINAD'],
    [700, -60, 'G BLOCK', 'ROUNDABOUT'],
    [430, 150, 'HOSTELS', 'BK • GODAVARI • BI'],
    [120, 60, 'MAIN GATE', 'DELHI ROAD']
  ];
  for (const [lx, lz, title, sub] of signs) {
    const p = pxToWorld(lx, lz);
    const y = groundHeight(p.x, p.z);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 3.1, 7),
      new THREE.MeshStandardMaterial({ color: 0x4a5553, metalness: 0.6, roughness: 0.4 }));
    post.position.set(p.x, y + 1.55, p.z);
    parent.add(post);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 1.05, 0.12),
      new THREE.MeshStandardMaterial({ map: makeSignTexture(title, sub), roughness: 0.5 }));
    board.position.set(p.x, y + 2.9, p.z);
    board.castShadow = true;
    parent.add(board);
  }
}

export function buildCampus(scene) {
  const campus = new THREE.Group();
  campus.name = 'GLA_University_Campus';
  scene.add(campus);

  const sharedTexture = makeWindowTexture();
  const buildingInfo = [];
  for (const building of CAMPUS_MAP.buildings) {
    const center = pxToWorld(building.center_px[0], building.center_px[1]);
    const baseY = groundHeight(center.x, center.z);
    const isMain = building.name === 'Academic Block 1';

    if (isMain) {
      const main = addMainAcademicBuilding(campus, center, baseY, sharedTexture);
      addBoxCollider(main.x, main.z, main.halfW, main.halfD, main.rotation);
      buildingInfo.push(main);
      continue;
    }

    const info = addGenericAcademicBlock(campus, building, center, baseY, sharedTexture,
      building.rotation || 0);
    buildingInfo.push(info);
    addBoxCollider(info.x, info.z, info.halfW, info.halfD, info.rotation);
  }

  addGrounds(campus);
  addParking(campus);
  addBoundaryWall(campus);
  addFootpaths(campus);
  addCampusFurniture(campus);
  addCampusGate(scene);

  // Entrance plaza fountain just inside the Main Gate.
  const gate = pxToWorld(0, 0);
  addFountainAndPlaza(campus, { x: gate.x + 42, z: gate.z - 2 }, groundHeight(gate.x + 42, gate.z + 40));

  // Road signs on the real approach and named campus roads.
  addRoadSign(scene, pxToWorld(-38, 62), 2.75, 'DELHI ROAD', 'AGRA-DELHI ROAD  •  NH-19', -1);
  addRoadSign(scene, pxToWorld(60, -34), 1.05, 'GLA ROAD', 'MAIN CAMPUS  •  ACADEMIC BLOCKS');
  addRoadSign(scene, pxToWorld(560, -72), 1.45, 'G BLOCK ROAD', 'G BLOCK  •  CRICKET GROUND');
  addRoadSign(scene, pxToWorld(300, 215), 0.9, 'GLNA ROAD', 'POLYTECHNIC  •  AB-9 TO AB-12');
  addRoadSign(scene, pxToWorld(640, 72), 0.7, 'WINGS PATH', 'BOYS WINGS  •  WING\'S MESS');
  addRoadSign(scene, pxToWorld(215, 250), 0.8, 'BUS PARKING', 'BK HOSTEL  •  GLA UNIVERSITY');

  addStreetLights(campus);
  const treeCount = buildCampusTrees(campus, buildingInfo);
  return { buildings: buildingInfo.length, trees: treeCount, landmarks: (CAMPUS_MAP.labels || []).length };
}
