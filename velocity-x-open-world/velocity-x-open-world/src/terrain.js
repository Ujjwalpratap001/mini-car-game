import { makeNoise } from './noise.js';
import { GLA_CAMPUS_ORIGIN } from './config.js';

// Raw terrain (before roads are carved in). Pure math, no Three.js objects.
const noise = makeNoise(2024);

export const LAKES = [
  { x: -350, z: 250, r: 170, depth: 9 },
  { x: 420, z: -330, r: 200, depth: 10 },
  { x: -120, z: -520, r: 110, depth: 7 },
  { x: 120, z: 260, r: 80, depth: 6 }
];

export const MOUNTAINS = [
  { x: 650, z: 560, h: 150, r: 380 },
  { x: -700, z: -620, h: 120, r: 340 },
  { x: -760, z: 580, h: 80, r: 280 },
  { x: 40, z: -760, h: 90, r: 300 }
];

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// True only inside an actual lake basin. Dry rolling hills can dip below
// y=0; treating every sub-zero sample as water (the old bridge test) put
// fake "bridge decks" at a fixed height across dry land, creating steep
// road dives, floating decks and disconnected guardrails.
export function isWater(x, z) {
  return LAKES.some((l) => Math.hypot(x - l.x, z - l.z) < l.r * 0.98);
}

// Broad, gently blended building plateaus. Velocity City towers and Braj
// Village houses were previously planted at the terrain height of their
// centre point on steep slopes, so corners floated or buried and the
// City Loop climbed ~45 m around its west side.
function plateau(h, x, z, cx, cz, rx, rz, target) {
  const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
  const blend = smoothstep(1.0, 1.45, d);
  return target + (h - target) * blend;
}

export function rawHeight(x, z) {
  // Rolling hills
  let h = 6 + (noise.fbm(x * 0.0026, z * 0.0026, 5) - 0.4) * 55;
  h += (noise.value(x * 0.03, z * 0.03) - 0.5) * 2.2;

  // Mountains with a little ridge detail
  for (const m of MOUNTAINS) {
    const d = Math.hypot(x - m.x, z - m.z) / m.r;
    if (d < 1) {
      const t = 1 - d;
      h += m.h * smoothstep(0, 1, t) * (0.7 + 0.3 * noise.fbm(x * 0.008, z * 0.008, 3));
    }
  }

  // Lake basins: flat bottom that rises smoothly to the shore
  for (const l of LAKES) {
    const d = Math.hypot(x - l.x, z - l.z) / l.r;
    const f = smoothstep(1.0, 0.55, d);
    h = h * (1 - f) - l.depth * f;
  }
  // Velocity City + Palm Avenue plateau and Braj Village plateau.
  h = plateau(h, x, z, -560, 445, 235, 200, 17);
  h = plateau(h, x, z, -575, 190, 155, 115, 5.6);
  // Give the campus a broad, gently blended plateau.
  const campusDx = (x - (GLA_CAMPUS_ORIGIN.x + 430)) / 680;
  const campusDz = (z - GLA_CAMPUS_ORIGIN.z) / 520;
  const campusDistance = Math.hypot(campusDx, campusDz);
  const campusBlend = smoothstep(1.0, 1.32, campusDistance);
  h = 8 + (h - 8) * campusBlend;
  return h;
}
