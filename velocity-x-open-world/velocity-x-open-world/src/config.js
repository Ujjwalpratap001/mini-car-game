import * as THREE from 'three';

// ---------- World ----------
export const WORLD_SIZE = 2000;          // metres, square map
export const HALF_WORLD = WORLD_SIZE / 2;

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
