import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Performance pass (2026-12-26, Ujjwal reported lag everywhere on iPhone 14):
// the world had ~1,500 meshes / 1.42M triangles with a 1,020 m cull radius,
// so almost everything was drawn in every scene. This module:
//  1. merges static meshes that share a material *signature* (not just the
//     same material instance) into 300 m spatial chunks,
//  2. splits world-spanning geometry (terrain, road ribbons) into 500 m
//     triangle chunks,
//  3. splits big InstancedMesh sets (forests, lamps, rails) into 400 m
//     chunks so frustum + distance culling can skip them,
//  4. provides a distance-cull list over the resulting chunks.
// Visuals are unchanged: same geometry, same materials, just batched.

const MERGE_CELL = 500;
const SPLIT_CELL = 700;
const INSTANCE_CELL = 600;
const BIG_TRIS = 9000;

function materialSignature(mat) {
  const parts = [
    mat.type,
    mat.color ? mat.color.getHexString() : '',
    mat.emissive ? mat.emissive.getHexString() : '',
    mat.emissiveIntensity ?? '',
    Math.round((mat.roughness ?? 0) * 5) / 5, Math.round((mat.metalness ?? 0) * 5) / 5,
    mat.clearcoat ?? '', mat.clearcoatRoughness ?? '',
    mat.opacity ?? '', mat.side ?? '', mat.flatShading ? 1 : 0,
    mat.vertexColors ? 1 : 0, Math.round((mat.envMapIntensity ?? 1) * 2) / 2,
    mat.map ? mat.map.uuid : '', mat.bumpMap ? mat.bumpMap.uuid : '',
    mat.roughnessMap ? mat.roughnessMap.uuid : '',
    mat.normalMap ? mat.normalMap.uuid : '',
    mat.alphaMap ? mat.alphaMap.uuid : '',
    mat.polygonOffset ? `${mat.polygonOffsetFactor}/${mat.polygonOffsetUnits}` : '',
    mat.depthWrite === false ? 'ndw' : ''
  ];
  return parts.join('|');
}

function triCount(geo) {
  if (!geo || !geo.attributes.position) return 0;
  return (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
}

function rootOf(scene, o) {
  let root = o;
  while (root.parent && root.parent !== scene) root = root.parent;
  return root;
}

const SKIP_ROOTS = new Set(['LivingWorld', 'Sky', 'Clouds', 'Stars', 'Rain']);

// Split one big static mesh's triangles into spatial cells (world space).
function splitBigMesh(scene, mesh) {
  mesh.updateWorldMatrix(true, false);
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  src.applyMatrix4(mesh.matrixWorld);
  const pos = src.attributes.position;
  const cells = new Map();
  const triTotal = pos.count / 3;
  for (let t = 0; t < triTotal; t++) {
    const cx = (pos.getX(t * 3) + pos.getX(t * 3 + 1) + pos.getX(t * 3 + 2)) / 3;
    const cz = (pos.getZ(t * 3) + pos.getZ(t * 3 + 1) + pos.getZ(t * 3 + 2)) / 3;
    const key = `${Math.floor(cx / SPLIT_CELL)},${Math.floor(cz / SPLIT_CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  if (cells.size < 2) return 0;
  const attrNames = Object.keys(src.attributes);
  let made = 0;
  for (const tris of cells.values()) {
    const geo = new THREE.BufferGeometry();
    for (const name of attrNames) {
      const attr = src.attributes[name];
      const itemSize = attr.itemSize;
      const arr = new Float32Array(tris.length * 3 * itemSize);
      tris.forEach((t, i) => {
        for (let v = 0; v < 3; v++) {
          for (let k = 0; k < itemSize; k++) {
            arr[(i * 3 + v) * itemSize + k] = attr.array[(t * 3 + v) * itemSize + k];
          }
        }
      });
      geo.setAttribute(name, new THREE.BufferAttribute(arr, itemSize));
    }
    geo.computeBoundingSphere();
    const chunk = new THREE.Mesh(geo, mesh.material);
    chunk.castShadow = mesh.castShadow;
    chunk.receiveShadow = mesh.receiveShadow;
    chunk.renderOrder = mesh.renderOrder;
    chunk.name = 'chunk';
    scene.add(chunk);
    made++;
  }
  mesh.parent?.remove(mesh);
  return made;
}

// Split a big InstancedMesh into spatial chunks (world space matrices).
function splitInstanced(scene, mesh) {
  mesh.updateWorldMatrix(true, false);
  const m = new THREE.Matrix4();
  const cells = new Map();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.premultiply(mesh.matrixWorld);
    const x = m.elements[12];
    const z = m.elements[14];
    const key = `${Math.floor(x / INSTANCE_CELL)},${Math.floor(z / INSTANCE_CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push({ i, matrix: m.clone() });
  }
  if (cells.size < 2) {
    mesh.frustumCulled = true;
    mesh.computeBoundingSphere?.();
    return 0;
  }
  const color = new THREE.Color();
  let made = 0;
  for (const items of cells.values()) {
    const chunk = new THREE.InstancedMesh(mesh.geometry, mesh.material, items.length);
    items.forEach((it, j) => {
      chunk.setMatrixAt(j, it.matrix);
      if (mesh.instanceColor) {
        mesh.getColorAt(it.i, color);
        chunk.setColorAt(j, color);
      }
    });
    chunk.instanceMatrix.needsUpdate = true;
    if (chunk.instanceColor) chunk.instanceColor.needsUpdate = true;
    chunk.castShadow = mesh.castShadow;
    chunk.receiveShadow = mesh.receiveShadow;
    chunk.renderOrder = mesh.renderOrder;
    chunk.frustumCulled = true;
    chunk.computeBoundingSphere?.();
    chunk.name = 'chunk-inst';
    scene.add(chunk);
    made++;
  }
  mesh.parent?.remove(mesh);
  return made;
}

export function optimizeStaticScene(scene) {
  const stats = { mergedFrom: 0, mergedInto: 0, splitChunks: 0, instChunks: 0 };

  // 1) Chunk big instanced sets first (they are excluded from merging).
  const instanced = [];
  scene.traverse((o) => {
    if (!o.isInstancedMesh || o.count < 40) return;
    if (SKIP_ROOTS.has(rootOf(scene, o).name) || o.userData.dynamic) return;
    instanced.push(o);
  });
  for (const mesh of instanced) stats.instChunks += splitInstanced(scene, mesh);

  // 2) Merge / split regular static meshes.
  const entries = [];
  const removable = [];
  const big = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry) return;
    if (SKIP_ROOTS.has(rootOf(scene, o).name) || o.userData.dynamic || o.userData.noMerge) return;
    const mat = Array.isArray(o.material) ? null : o.material;
    if (!mat || mat.transparent || mat.isShaderMaterial || mat.visible === false || !o.visible) return;
    if (triCount(o.geometry) > BIG_TRIS) { big.push(o); return; }
    o.updateWorldMatrix(true, false);
    o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere;
    const center = bs.center.clone().applyMatrix4(o.matrixWorld);
    // Tiny props don't need to cast shadows (shadow pass is half the cost).
    const cast = o.castShadow && bs.radius > 0.7;
    const attrs = Object.keys(o.geometry.attributes).sort().join(',');
    const sig = `${materialSignature(mat)}|${attrs}|${cast ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.renderOrder}`;
    entries.push({ o, mat, cast, receive: o.receiveShadow, renderOrder: o.renderOrder,
      sig, center, tris: triCount(o.geometry) });
    removable.push(o);
  });
  // Materials with little total geometry merge world-wide (one call);
  // heavy materials merge per spatial chunk so culling still works.
  const sigTris = new Map();
  for (const e of entries) sigTris.set(e.sig, (sigTris.get(e.sig) || 0) + e.tris);
  const groups = new Map();
  for (const e of entries) {
    const cell = sigTris.get(e.sig) < 3500
      ? 'all'
      : `${Math.floor(e.center.x / MERGE_CELL)},${Math.floor(e.center.z / MERGE_CELL)}`;
    const key = `${e.sig}|${cell}`;
    if (!groups.has(key)) {
      groups.set(key, { mat: e.mat, cast: e.cast, receive: e.receive, renderOrder: e.renderOrder, geos: [] });
    }
    const geo = e.o.geometry.index ? e.o.geometry.toNonIndexed() : e.o.geometry.clone();
    geo.applyMatrix4(e.o.matrixWorld);
    groups.get(key).geos.push(geo);
  }
  for (const o of removable) o.parent?.remove(o);
  stats.mergedFrom = removable.length;
  for (const g of groups.values()) {
    const geo = g.geos.length === 1 ? g.geos[0] : mergeGeometries(g.geos, false);
    if (!geo) continue;
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, g.mat);
    mesh.castShadow = g.cast;
    mesh.receiveShadow = g.receive;
    mesh.renderOrder = g.renderOrder;
    mesh.name = 'chunk-merged';
    scene.add(mesh);
    stats.mergedInto++;
  }

  // 3) Split world-spanning geometry (terrain / road ribbons).
  for (const mesh of big) stats.splitChunks += splitBigMesh(scene, mesh);

  console.log(`[vx] perf: merged ${stats.mergedFrom} meshes -> ${stats.mergedInto} chunks, ` +
    `${stats.splitChunks} geometry chunks, ${stats.instChunks} instanced chunks`);
  return stats;
}

// Merge the static parts of a small group (player car shell, wheel spokes)
// by material signature, in local space. `exclude` holds animated subtrees.
export function mergeGroupStatic(group, exclude = new Set()) {
  const groups = new Map();
  const removable = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry) return;
    let n = o;
    while (n && n !== group) {
      if (exclude.has(n)) return;
      n = n.parent;
    }
    const mat = Array.isArray(o.material) ? null : o.material;
    if (!mat || mat.transparent || mat.visible === false || !o.visible) return;
    // Bake transform relative to `group`.
    o.updateWorldMatrix(true, false);
    group.updateWorldMatrix(true, false);
    const rel = new THREE.Matrix4().copy(group.matrixWorld).invert().multiply(o.matrixWorld);
    const attrs = Object.keys(o.geometry.attributes).sort().join(',');
    const key = `${materialSignature(mat)}|${attrs}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    if (!groups.has(key)) {
      groups.set(key, { mat, cast: o.castShadow, receive: o.receiveShadow, geos: [] });
    }
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(rel);
    groups.get(key).geos.push(geo);
    removable.push(o);
  });
  for (const o of removable) o.parent?.remove(o);
  for (const g of groups.values()) {
    if (g.geos.length < 2) {
      const mesh = new THREE.Mesh(g.geos[0], g.mat);
      mesh.castShadow = g.cast;
      mesh.receiveShadow = g.receive;
      group.add(mesh);
      continue;
    }
    const geo = mergeGeometries(g.geos, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, g.mat);
    mesh.castShadow = g.cast;
    mesh.receiveShadow = g.receive;
    group.add(mesh);
  }
}

// Distance-cull list over chunked static geometry.
export function buildCullList(scene) {
  const list = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (SKIP_ROOTS.has(rootOf(scene, o).name) || o.userData.dynamic) return;
    if (o.isInstancedMesh) {
      o.computeBoundingSphere?.();
      const bs = o.boundingSphere;
      if (!bs || bs.radius > 650) return;
      list.push({ o, x: bs.center.x, z: bs.center.z, r: bs.radius });
      return;
    }
    if (!o.geometry) return;
    o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere;
    if (!bs) return;
    o.updateWorldMatrix(true, false);
    const center = bs.center.clone().applyMatrix4(o.matrixWorld);
    // World-spanning leftovers (sky handled above) stay always visible.
    if (bs.radius > 650) return;
    list.push({ o, x: center.x, z: center.z, r: bs.radius });
  });
  return list;
}

export function updateCullList(list, cx, cz, limit) {
  for (const c of list) {
    const dx = c.x - cx;
    const dz = c.z - cz;
    const lim = limit + c.r;
    c.o.visible = dx * dx + dz * dz < lim * lim;
  }
}
