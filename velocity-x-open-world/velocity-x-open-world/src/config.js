import * as THREE from 'three';

// ---------- World ----------
export const WORLD_SIZE = 4000;          // metres, square map with the GLA campus extension
export const HALF_WORLD = WORLD_SIZE / 2;

// The campus pin is the map origin. GLA is placed east of the original open-world area.
// World position of the GLA Main Gate. Campus data is in local metres east/south of the gate,
// so the campus extends east from here (north = -z). See data/gla-campus.json for sources.
export const GLA_CAMPUS_ORIGIN = Object.freeze({ x: 920, z: 30 });
export const GLA_CAMPUS_BOUNDS = Object.freeze({
  minX: GLA_CAMPUS_ORIGIN.x - 190,
  maxX: GLA_CAMPUS_ORIGIN.x + 980,
  minZ: GLA_CAMPUS_ORIGIN.z - 430,
  maxZ: GLA_CAMPUS_ORIGIN.z + 480
});

// ---------- Roads ----------
export const ROAD_HALF = 5.5;            // half of the asphalt width (11 m road)
export const SHOULDER = 4.5;             // terrain blends into the road over this distance
export const DECK_Y = 5.4;               // bridge deck height above the water
export const SAMPLE_SPACING = 2;         // metres between road samples

// ---------- Lighting ----------
export const SUN_DIR = new THREE.Vector3(-0.5, 0.78, -0.36).normalize();

// ---------- Cars ----------
export const CAR_COLORS = [
  { name: 'AZURE GT', color: 0x1479ed },
  { name: 'CRIMSON R', color: 0xe03a4d },
  { name: 'SOLAR YELLOW', color: 0xffb830 },
  { name: 'ARCTIC WHITE', color: 0xf2f4f7 },
  { name: 'DEFENDER 110', color: 0x777b7e, type: 'defender' }
];
