import * as THREE from 'three';

// Simple window grid texture, shared by all buildings (cloned per building for its repeat)
export function makeWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#e8dfcf';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#5d7689';
  g.fillRect(8, 10, 40, 30);
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fillRect(8, 10, 40, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
