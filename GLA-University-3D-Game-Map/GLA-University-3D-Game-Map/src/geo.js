import * as THREE from 'three';
import MAP from '../data/gla-campus.json';

// Converts image pixel coordinates from the editable JSON into metres.
// World: +x east, +z south, origin at the GLA University pin.
const { origin_px, metres_per_px } = MAP.frame;

export function pxToWorld(px, py) {
  return { x: (px - origin_px[0]) * metres_per_px, z: (py - origin_px[1]) * metres_per_px };
}

export function pxPointToVec(p) {
  const w = pxToWorld(p[0], p[1]);
  return new THREE.Vector3(w.x, 0, w.z);
}

export { MAP };
