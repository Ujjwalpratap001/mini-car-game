// Checks the editable map data (no browser needed).
// Run with: npm test
import { readFileSync } from 'node:fs';
const MAP = JSON.parse(readFileSync(new URL('../data/gla-campus.json', import.meta.url), 'utf8'));

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
  if (!ok) failures++;
};

const W = 1441, H = 732; // close-up screenshot size, pixels
const inside = (p) => p[0] >= -50 && p[0] <= W + 50 && p[1] >= -50 && p[1] <= H + 50;

check('frame scale is declared', MAP.frame.metres_per_px > 0, `${MAP.frame.metres_per_px} m/px (estimate)`);
check('at least 8 roads defined', MAP.roads.length >= 8, `${MAP.roads.length} roads`);
check('every road has 2+ points', MAP.roads.every((r) => r.points.length >= 2));
check('every road point is inside the screenshot area', MAP.roads.every((r) => r.points.every(inside)));
check('at least 10 buildings defined', MAP.buildings.length >= 10, `${MAP.buildings.length} buildings`);
check('every building has a confidence note', MAP.buildings.every((b) => typeof b.confidence === 'string' && b.confidence.length > 0));
check('building heights are plausible (3-30 m)', MAP.buildings.every((b) => b.height_m >= 3 && b.height_m <= 30));
check('every road has a confidence note', MAP.roads.every((r) => typeof r.confidence === 'string'));

// Spawn should sit on a road
const [sx, sy] = MAP.spawn.point_px;
const segDist = (p, a, b) => {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(a[0] + vx * t - p[0], a[1] + vy * t - p[1]);
};
let minD = Infinity;
for (const r of MAP.roads) for (let i = 0; i < r.points.length - 1; i++) minD = Math.min(minD, segDist(MAP.spawn.point_px, r.points[i], r.points[i + 1]));
check('spawn point lies on a road', minD < 2, `${minD.toFixed(1)} px from nearest road`);

console.log(failures === 0 ? '\nAll data checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures ? 1 : 0);
