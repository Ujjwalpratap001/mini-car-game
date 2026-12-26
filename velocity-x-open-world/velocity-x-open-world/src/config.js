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

// Grounded stunt ramp inside Velocity City (between tower rows),
// launching east toward City Link. drivingHeight() adds this wedge so
// the car really climbs it; the prism in expansion.js uses the same
// numbers. (South of the parking lot was rejected: Highway Ring
// crosses there on an embankment.)
export const CITY_RAMP = Object.freeze({
  z: 438, halfWidth: 3.2, xBase: -578, xTop: -558, height: 3.1
});

// ---------- Lighting ----------
export const SUN_DIR = new THREE.Vector3(-0.5, 0.78, -0.36).normalize();

// ---------- Cars: exactly six premium free-roam vehicles ----------
// Original fictional models. Physics/sound/stats differ per car; no racing
// classes, positions or competition framing anywhere in the game.
export const CARS = [
  {
    id: 'aurelion-gts', name: 'AURELION GT-S', type: 'sports', klass: 'Premium Sports',
    color: 0x1479ed, accent: 0x9fd4ff, engineLabel: '4.0L Twin-Turbo V8',
    desc: 'A balanced grand-touring coupe for Delhi Road dawn runs and mountain switchbacks.',
    stats: { speed: 86, accel: 84, handling: 88, braking: 86, offroad: 34 },
    physics: { engine: 11.5, brake: 21, topSpeed: 78, wheelbase: 2.72, grip: 7.6, steer: 1.05, drift: 1.0, offroadDrag: 3.4, radius: 1.28, redline: 7200 },
    sound: { base: 52, wave: 'sawtooth', growl: 0.55 }
  },
  {
    id: 'zephyr-s9', name: 'ZEPHYR S9', type: 'supercar', klass: 'Luxury Supercar',
    color: 0xf2f4f7, accent: 0xe03a4d, engineLabel: '5.2L V10 · Butterfly Doors',
    desc: 'A low, wide flagship supercar. Arrive at the GLA gate like it is a premiere.',
    stats: { speed: 98, accel: 97, handling: 92, braking: 94, offroad: 18 },
    physics: { engine: 15.5, brake: 24, topSpeed: 92, wheelbase: 2.68, grip: 8.6, steer: 1.12, drift: 0.9, offroadDrag: 4.6, radius: 1.32, redline: 8500 },
    sound: { base: 68, wave: 'sawtooth', growl: 0.8 }
  },
  {
    id: 'roadhawk-440', name: 'ROADHAWK 440', type: 'muscle', klass: 'Muscle Car',
    color: 0xb3202e, accent: 0x1a1c20, engineLabel: '6.4L Supercharged V8',
    desc: 'Long hood, deep rumble and easy, lazy drifts on empty evening streets.',
    stats: { speed: 84, accel: 88, handling: 68, braking: 72, offroad: 42 },
    physics: { engine: 13.5, brake: 17.5, topSpeed: 74, wheelbase: 2.95, grip: 5.6, steer: 0.88, drift: 1.45, offroadDrag: 3.0, radius: 1.38, redline: 6200 },
    sound: { base: 38, wave: 'square', growl: 1.0 }
  },
  {
    id: 'meridian-grand', name: 'MERIDIAN GRAND', type: 'suv', klass: 'Modern SUV',
    color: 0x24586b, accent: 0xd8e0ea, engineLabel: '3.0L Turbo I6 · AWD',
    desc: 'A calm, tall family SUV for the city, the village road and everything between.',
    stats: { speed: 72, accel: 70, handling: 72, braking: 78, offroad: 66 },
    physics: { engine: 9.5, brake: 19, topSpeed: 64, wheelbase: 2.92, grip: 6.8, steer: 0.92, drift: 0.75, offroadDrag: 2.2, radius: 1.42, redline: 6500 },
    sound: { base: 46, wave: 'triangle', growl: 0.4 }
  },
  {
    id: 'sovereign-l', name: 'SOVEREIGN L', type: 'sedan', klass: 'Premium Sedan',
    color: 0x2a2e38, accent: 0xc9a24d, engineLabel: '3.0L Turbo V6',
    desc: 'Quiet, long and composed. Built for sunset highways and slow city evenings.',
    stats: { speed: 80, accel: 76, handling: 78, braking: 84, offroad: 30 },
    physics: { engine: 10.5, brake: 20, topSpeed: 72, wheelbase: 3.05, grip: 7.2, steer: 0.95, drift: 0.8, offroadDrag: 3.2, radius: 1.4, redline: 6800 },
    sound: { base: 44, wave: 'triangle', growl: 0.32 }
  },
  {
    id: 'trailmaster-110', name: 'TRAILMASTER 110', type: 'defender', klass: 'Off-Road SUV',
    color: 0x777b7e, accent: 0x2b2f36, engineLabel: '3.0L Diesel · 4x4',
    desc: 'The campus-to-countryside explorer. Fields, forest trails and lake shores included.',
    stats: { speed: 64, accel: 62, handling: 64, braking: 70, offroad: 96 },
    physics: { engine: 8.8, brake: 18, topSpeed: 56, wheelbase: 2.79, grip: 6.2, steer: 0.9, drift: 0.7, offroadDrag: 1.1, radius: 1.42, redline: 5200 },
    sound: { base: 34, wave: 'square', growl: 0.65 }
  }
];
// Backwards-compatible alias for older imports.
export const CAR_COLORS = CARS;

// Discoverable places shown on the full map / minimap waypoints.
export const PLACES = [
  { id: 'gla', name: 'GLA University', x: 920, z: 30, icon: '🎓' },
  { id: 'city', name: 'Velocity City', x: -560, z: 415, icon: '🌴' },
  { id: 'bridge', name: 'Lakeside Bridge', x: 320, z: -332, icon: '🌉' },
  { id: 'village', name: 'Braj Village', x: -575, z: 185, icon: '🏡' },
  { id: 'lake', name: 'Mirror Lake', x: -350, z: 250, icon: '🏞️' },
  { id: 'mountain', name: 'Summit Viewpoint', x: 618, z: 662, icon: '⛰️' },
  { id: 'forest', name: 'Forest Trail', x: -230, z: -545, icon: '🌲' },
  { id: 'fuel', name: 'Highway Fuel & Café', x: 505, z: 62, icon: '⛽' }
];
