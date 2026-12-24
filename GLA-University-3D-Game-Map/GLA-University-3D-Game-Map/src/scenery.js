// Collision grid for buildings and trees (same API as the VELOCITY X version)
const CELL = 30;
const grid = new Map();

const key = (cx, cz) => (cx + 500) * 2000 + (cz + 500);

export function addCollider(x, z, r) {
  const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push({ x, z, r });
}

export function nearbyColliders(x, z, radius) {
  const out = [];
  for (let cx = Math.floor((x - radius) / CELL); cx <= Math.floor((x + radius) / CELL); cx++) {
    for (let cz = Math.floor((z - radius) / CELL); cz <= Math.floor((z + radius) / CELL); cz++) {
      const list = grid.get(key(cx, cz));
      if (list) out.push(...list);
    }
  }
  return out;
}
