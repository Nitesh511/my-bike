// A photographer's studio to reflect in the paint and metal: big soft boxes, graduated walls, dark floor.
import * as THREE from 'three';

export function studio() {
  const s = new THREE.Scene(), c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 256);
  for (const [t, v] of [[0, '#c9ccd2'], [.3, '#8e9299'], [.48, '#74757a'], [.52, '#6f6658'], [1, '#8d7f69']]) k.addColorStop(t, v); g.fillStyle = k; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  // soft box: bright in the middle, fading to its edges
  const e = document.createElement('canvas'); e.width = e.height = 128; const h = e.getContext('2d'), d = h.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const f = v => { const q = Math.min(1, (1 - Math.abs(v / 63.5 - 1)) / .3); return q * q * (3 - 2 * q); }, i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * f(x) * f(y); } h.putImageData(d, 0, 0); const soft = new THREE.CanvasTexture(e);
  const box = (w, l, p, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: soft, transparent: true, side: THREE.DoubleSide, color: new THREE.Color(v, v, v) })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  box(15, 7, [0, 11, 1], 5.5); box(14, 4, [2, 5, 13], 4); box(14, 4, [-2, 5, -13], 3.2); box(4, 9, [14, 5, 2], 3); box(4, 9, [-14, 6, -1], 2.6);
  return s;
}
